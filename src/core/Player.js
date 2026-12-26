import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { PLAYER } from '../data/config.js';
import { clamp } from './util.js';

// Игрок от первого лица: движение по земле + здоровье.
export class Player {
  constructor(camera, dom, world) {
    this.camera = camera;
    this.world = world;
    this.controls = new PointerLockControls(camera, dom);
    this.health = PLAYER.maxHealth;
    this.lastDamage = -999;
    camera.position.set(PLAYER.spawn.x, PLAYER.eye, PLAYER.spawn.z);
  }

  get position() { return this.camera.position; }

  lock() { this.controls.lock(); }
  unlock() { this.controls.unlock(); }

  update(dt, input, world) {
    const running = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const sp = PLAYER.speed * (running ? PLAYER.run : 1);
    let f = 0, r = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) f += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) f -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) r += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) r -= 1;
    if (f || r) {
      const l = Math.hypot(f, r); f /= l; r /= l;
      this.controls.moveForward(f * sp * dt);
      this.controls.moveRight(r * sp * dt);
    }
    const p = this.camera.position;
    p.x = clamp(p.x, -world.half + 2, world.half - 2);
    p.z = clamp(p.z, -world.half + 2, world.half - 2);
    p.y = PLAYER.eye;
  }

  takeDamage(n) {
    this.health = clamp(this.health - n, 0, PLAYER.maxHealth);
    this.lastDamage = performance.now() / 1000;
  }

  regen(dt) {
    const t = performance.now() / 1000;
    if (t - this.lastDamage > PLAYER.regenDelay) {
      this.health = clamp(this.health + PLAYER.regen * dt, 0, PLAYER.maxHealth);
    }
  }
}
