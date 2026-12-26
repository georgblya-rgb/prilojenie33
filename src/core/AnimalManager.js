import * as THREE from 'three';
import { ANIMALS, WORLD, MEAT_YIELD } from '../data/config.js';
import { Animal } from './Animal.js';
import { pickWeighted, rand } from './util.js';

// Спавн, обновление и попадания животных.
export class AnimalManager {
  constructor(scene, textures, world, econ, hud) {
    this.scene = scene;
    this.textures = textures;
    this.world = world;
    this.econ = econ;
    this.hud = hud;
    this.list = [];
    this.dying = [];   // убитые, которые плавно исчезают
    this.danger = null; // имя ближайшего агрессивного зверя (если близко)
    this.sound = null; // назначает Game
  }

  spawnInitial() {
    while (this.list.length < WORLD.animalMax) this.spawn();
  }

  spawn(avoidPos) {
    const type = pickWeighted(ANIMALS);
    let pos = null;
    for (let i = 0; i < 12; i++) {
      const x = rand(-this.world.half + 10, this.world.half - 10);
      const z = rand(-this.world.half + 10, this.world.half - 10);
      if (!avoidPos || Math.hypot(x - avoidPos.x, z - avoidPos.z) > 25) { pos = new THREE.Vector3(x, 0, z); break; }
    }
    if (!pos) pos = new THREE.Vector3(rand(-50, 50), 0, rand(-50, 50));
    const a = new Animal(type, this.textures[type], this.world);
    a.sprite.position.copy(pos);
    this.scene.add(a.sprite);
    this.list.push(a);
  }

  getMeshes() { return this.list.map((a) => a.sprite); }

  damageAt(sprite, dmg) {
    const a = sprite.userData.animal;
    if (!a || a.dead) return false;
    a.health -= dmg;
    if (a.health <= 0) this.kill(a);
    else this.sound?.hit();
    return true;
  }

  kill(a) {
    a.dead = true;
    this.dying.push({ sprite: a.sprite, t: 0 });
    const i = this.list.indexOf(a);
    if (i >= 0) this.list.splice(i, 1);
    this.sound?.kill();
    const want = MEAT_YIELD[a.type] || 1;
    const got = this.econ.add('meat', want);
    this.hud.toast(got > 0 ? `Добыто: ${a.def.name}, мяса +${got}` : 'Склад полон — мясо не сохранено');
    this.spawn(); // поддерживаем численность
  }

  update(dt, playerPos, player) {
    let damaged = false;
    let near = Infinity, nearName = null;
    for (const a of this.list) {
      a.update(dt, playerPos);
      if (a.def.aggressive) {
        const d = a.sprite.position.distanceTo(playerPos);
        if (d < 3) { player.takeDamage(a.def.contact * dt); damaged = true; }
        if (d < near) { near = d; nearName = a.def.name; }
      }
    }
    this.danger = near < 12 ? nearName : null;
    // затухание мёртвых животных (0.6 с)
    for (const d of this.dying) {
      d.t += dt;
      d.sprite.material.opacity = Math.max(0, 1 - d.t / 0.6);
      d.sprite.position.y -= dt * 0.8;
    }
    this.dying = this.dying.filter((d) => {
      if (d.t >= 0.6) { this.scene.remove(d.sprite); return false; }
      return true;
    });
    if (!damaged) player.regen(dt);
  }
}
