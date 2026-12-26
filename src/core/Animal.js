import * as THREE from 'three';
import { ANIMALS } from '../data/config.js';
import { rand, clamp } from './util.js';

const _away = new THREE.Vector3(); // переиспользуем, чтобы не плодить мусор для сборщика

// Одно животное: спрайт-биллборд с простым ИИ (блуждание / убегание).
export class Animal {
  constructor(type, texture, world) {
    this.type = type;
    this.def = ANIMALS[type];
    this.world = world;
    this.health = this.def.health;
    this.dead = false;

    const aspect = texture.image.width / texture.image.height;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, alphaTest: 0.5, depthWrite: true });
    this.sprite = new THREE.Sprite(mat);
    this.sprite.scale.set(this.def.scale * aspect, this.def.scale, 1);
    this.sprite.position.set(
      rand(-world.half + 10, world.half - 10),
      this.def.scale * 0.5,
      rand(-world.half + 10, world.half - 10)
    );
    this.vel = new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(this.def.speed * 0.3);
    this.wander = rand(1, 3);
    this.sprite.userData.animal = this;
  }

  update(dt, playerPos) {
    const d = this.sprite.position.distanceTo(playerPos);
    const fleeR = this.def.flee + (this.def.aggressive ? 0 : 6);

    if (d < fleeR) {
      // убегаем от игрока
      _away.subVectors(this.sprite.position, playerPos).setY(0).normalize().multiplyScalar(
        this.def.aggressive ? this.def.speed * 0.7 : this.def.speed);
      this.vel.lerp(_away, 0.12);
    } else {
      // спокойное блуждание
      this.wander -= dt;
      if (this.wander <= 0) {
        this.wander = rand(1.5, 4);
        this.vel.set(rand(-1, 1), 0, rand(-1, 1)).normalize().multiplyScalar(this.def.speed * rand(0.15, 0.4));
      }
    }

    this.sprite.position.addScaledVector(this.vel, dt);

    const h = this.world.half - 3;
    if (Math.abs(this.sprite.position.x) > h) { this.sprite.position.x = clamp(this.sprite.position.x, -h, h); this.vel.x *= -1; }
    if (Math.abs(this.sprite.position.z) > h) { this.sprite.position.z = clamp(this.sprite.position.z, -h, h); this.vel.z *= -1; }
    this.sprite.position.y = this.def.scale * 0.5;
  }
}
