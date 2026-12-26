import * as THREE from 'three';
import { ANIMALS, WORLD } from '../data/config.js';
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
    this.scene.remove(a.sprite);
    const i = this.list.indexOf(a);
    if (i >= 0) this.list.splice(i, 1);
    this.econ.carcasses[a.type] = (this.econ.carcasses[a.type] || 0) + 1;
    this.econ.save();
    this.sound?.kill();
    this.hud.toast(`Добыто: ${a.def.name}`);
    this.spawn(); // поддерживаем численность
  }

  update(dt, playerPos, player) {
    let damaged = false;
    for (const a of this.list) {
      a.update(dt, playerPos);
      if (a.def.aggressive) {
        const d = a.sprite.position.distanceTo(playerPos);
        if (d < 3) { player.takeDamage(a.def.contact * dt); damaged = true; }
      }
    }
    if (!damaged) player.regen(dt);
  }
}
