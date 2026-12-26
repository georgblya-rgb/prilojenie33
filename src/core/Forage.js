import * as THREE from 'three';
import { FORAGE, FORAGE_COUNT, FORAGE_PICK_RADIUS, WORLD } from '../data/config.js';
import { rand, pickWeighted } from './util.js';

// Лесная добыча (соль, ягоды, грибы, мёд): объекты на земле, подбираются при проходе рядом.
export class ForageManager {
  constructor(scene, econ, world) {
    this.scene = scene;
    this.econ = econ;
    this.world = world;
    this.items = [];
    this.textures = {};
    this.warnCd = 0;
    this.sound = null;
  }

  spawnInitial() {
    while (this.items.length < FORAGE_COUNT) this.spawn();
  }

  _texture(key) {
    if (!this.textures[key]) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d');
      ctx.beginPath();
      ctx.arc(32, 32, 22, 0, Math.PI * 2);
      ctx.fillStyle = FORAGE[key].color;
      ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.textures[key] = t;
    }
    return this.textures[key];
  }

  spawn() {
    const key = pickWeighted(FORAGE);
    let x = 0, z = 0;
    for (let i = 0; i < 12; i++) {
      x = rand(-WORLD.half + 8, WORLD.half - 8);
      z = rand(-WORLD.half + 8, WORLD.half - 8);
      const blocked = this.world.obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 2);
      if (!blocked) break;
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._texture(key), transparent: true, depthWrite: false }));
    sp.scale.set(1.3, 1.3, 1);
    sp.position.set(x, 0.65, z);
    this.scene.add(sp);
    this.items.push({ key, sprite: sp });
  }

  // Возвращает список подобранного: [{ name, amount }]; full=true если склад полон.
  update(dt, playerPos) {
    const got = [];
    let full = false;
    this.warnCd = Math.max(0, this.warnCd - dt);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const d = Math.hypot(it.sprite.position.x - playerPos.x, it.sprite.position.z - playerPos.z);
      if (d > FORAGE_PICK_RADIUS) continue;
      const def = FORAGE[it.key];
      const added = this.econ.add(it.key, def.amount);
      if (added <= 0) { full = true; continue; }
      got.push({ name: def.name, amount: added });
      this.scene.remove(it.sprite);
      it.sprite.material.dispose();
      this.items.splice(i, 1);
      this.spawn();
    }
    return { got, full };
  }
}
