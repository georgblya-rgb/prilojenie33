import * as THREE from 'three';
import { WEAPONS } from '../data/config.js';

// Оружие: вид-модель у камеры, выстрел рейкастом, расход патронов.
export class Weapon {
  constructor(camera, scene, manager, econ, hud, textures) {
    this.camera = camera;
    this.scene = scene;
    this.manager = manager;
    this.econ = econ;
    this.hud = hud;
    this.textures = textures;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.camera = camera; // нужно для попаданий по спрайтам
    this.cooldown = 0;
    this.recoil = 0;
    this.sound = null; // назначает Game
    this._buildViewModel();
    this.setWeapon(econ.currentWeapon);
  }

  _buildViewModel() {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, depthTest: false, side: THREE.DoubleSide });
    this.viewModel = new THREE.Mesh(geo, mat);
    this.viewModel.renderOrder = 999;
    this.viewModel.position.set(0.55, -0.42, -1.1);
    this.camera.add(this.viewModel);
    this._basePos = this.viewModel.position.clone();
  }

  setWeapon(key) {
    const w = WEAPONS[key];
    const tex = this.textures[key];
    const aspect = tex.image.width / tex.image.height;
    const h = 0.62;
    this.viewModel.scale.set(h * aspect, h, 1);
    this.viewModel.material.map = tex;
    this.viewModel.material.needsUpdate = true;
  }

  tryFire() {
    if (this.cooldown > 0) return false;
    const w = WEAPONS[this.econ.currentWeapon];
    if (this.econ.ammo[this.econ.currentWeapon] <= 0) {
      this.hud.toast('Нет патронов — купите в магазине (B)');
      return false;
    }
    this.econ.ammo[this.econ.currentWeapon]--;
    this.econ.save();
    this.cooldown = w.fireRate;
    this.recoil = 0.12;
    this.sound?.shot(this.econ.currentWeapon);

    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const meshes = this.manager.getMeshes();
    let hit = false;
    for (let i = 0; i < w.pellets; i++) {
      const d = dir.clone();
      if (w.spread > 0) {
        d.x += (Math.random() - 0.5) * w.spread;
        d.y += (Math.random() - 0.5) * w.spread;
        d.z += (Math.random() - 0.5) * w.spread;
        d.normalize();
      }
      this.raycaster.set(this.camera.position, d);
      this.raycaster.far = w.range;
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length) { hit = this.manager.damageAt(hits[0].object, w.damage) || hit; }
    }
    if (hit) this.hud.hitMarker();
    return true;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.recoil > 0) { this.recoil -= dt * 0.6; if (this.recoil < 0) this.recoil = 0; }
    this.viewModel.position.z = this._basePos.z + this.recoil;
  }
}
