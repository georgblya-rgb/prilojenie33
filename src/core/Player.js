import { PLAYER } from '../data/config.js';
import { clamp } from './util.js';

// Игрок от первого лица: собственный обзор мышью + движение по земле + здоровье.
// Свой обзор вместо PointerLockControls: ограничиваем сдвиг мыши и тангаж,
// поэтому камера не «улетает» при захвате курсора.
const SENS = 0.0022;
const MAX_STEP = 100;     // сдвиг мыши за одно событие больше этого — скачок, px
const LOCK_GRACE = 0.15;  // секунд игнора мыши сразу после захвата
const PITCH_MAX = 1.4;    // радиан (~80°)

export class Player {
  constructor(camera, dom, world, touch = false) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;
    this.touch = touch; // сенсорный режим: без pointer lock
    this.yaw = 0;
    this.pitch = 0;
    this.frozen = false;      // true, когда игрок в машине (обзор управляет машина)
    this.health = PLAYER.maxHealth;
    this.lastDamage = -999;
    this.lockedAt = -999;
    this.onLockChange = null;
    camera.rotation.order = 'YXZ';
    camera.position.set(PLAYER.spawn.x, PLAYER.eye, PLAYER.spawn.z);
    this.applyRot();

    const doc = dom.ownerDocument;
    if (!touch) {
      doc.addEventListener('mousemove', (e) => this._onMove(e));
      doc.addEventListener('pointerlockchange', () => {
        if (this.isLocked) this.lockedAt = performance.now() / 1000;
        if (this.onLockChange) this.onLockChange(this.isLocked);
      });
    }
  }

  get position() { return this.camera.position; }
  // На телефоне считаем, что «захвачено» всегда: курсора нет, управление касанием.
  get isLocked() { return this.touch || this.dom.ownerDocument.pointerLockElement === this.dom; }

  lock() {
    if (this.touch) return;
    try {
      const p = this.dom.requestPointerLock();
      if (p && p.catch) p.catch(() => { /* браузер отказал — игрок кликнет сам */ });
    } catch (e) { /* старые браузеры */ }
  }

  unlock() { if (!this.touch) this.dom.ownerDocument.exitPointerLock(); }

  applyRot() { this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }

  // Поворот камеры в радианах (мышь, свайп). Используется и тач-интерфейсом.
  look(dyaw, dpitch) {
    if (this.frozen) return;
    this.yaw -= dyaw;
    this.pitch = clamp(this.pitch - dpitch, -PITCH_MAX, PITCH_MAX);
    this.applyRot();
  }

  _onMove(e) {
    if (this.frozen || this.touch) return;
    if (this.dom.ownerDocument.pointerLockElement !== this.dom) return;
    if (performance.now() / 1000 - this.lockedAt < LOCK_GRACE) return;
    const mx = e.movementX || 0;
    const my = e.movementY || 0;
    // скачок (сдвиг курсора при захвате/пересечении окна) — игнорируем, а не крутим камеру
    if (Math.abs(mx) > MAX_STEP || Math.abs(my) > MAX_STEP) return;
    this.yaw -= mx * SENS;
    this.pitch = clamp(this.pitch - my * SENS, -PITCH_MAX, PITCH_MAX);
    this.applyRot();
  }

  update(dt, input, world) {
    const running = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    const sp = PLAYER.speed * (running ? PLAYER.run : 1);
    let f = 0, r = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) f += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) f -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) r += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) r -= 1;
    f += input.axis.y; r += input.axis.x; // джойстик
    f = clamp(f, -1, 1); r = clamp(r, -1, 1);
    if (f || r) {
      const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      // вперёд = (-sin, -cos), вправо = (cos, -sin) в плоскости XZ
      const dx = (-s * f + c * r) * sp * dt;
      const dz = (-c * f - s * r) * sp * dt;
      this.camera.position.x += dx;
      this.camera.position.z += dz;
    }
    const p = this.camera.position;
    p.x = clamp(p.x, -world.half + 2, world.half - 2);
    p.z = clamp(p.z, -world.half + 2, world.half - 2);
    p.y = PLAYER.eye;
    this.world.collideCircle(p, 0.6);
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
