import * as THREE from 'three';
import { CAR, PLAYER } from '../data/config.js';
import { clamp } from './util.js';

// Машина: простая 3D-модель (кузов + кабина + колёса) и вождение.
export class Car {
  constructor(scene, textures, econ, player) {
    this.scene = scene;
    this.textures = textures;
    this.econ = econ;
    this.player = player;
    this.group = new THREE.Group();
    this.heading = 0;
    this.speed = 0;
    this.driving = false;
    this._build();
    this.group.visible = false;
    scene.add(this.group);
  }

  _build() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 0.6, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x222a22, roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x88bbff, roughness: 0.2, metalness: 0.4 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 4.2), bodyMat);
    body.position.y = 0.9; this.group.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 2.0), glassMat);
    cabin.position.set(0, 1.55, -0.2); this.group.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 16);
    const positions = [[-1.05, 0.55, 1.4], [1.05, 0.55, 1.4], [-1.05, 0.55, -1.4], [1.05, 0.55, -1.4]];
    for (const [x, y, z] of positions) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, y, z);
      this.group.add(w);
    }
    const hlGeo = new THREE.BoxGeometry(0.4, 0.3, 0.1);
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffcc });
    const hl1 = new THREE.Mesh(hlGeo, hlMat); hl1.position.set(-0.6, 0.9, 2.15); this.group.add(hl1);
    const hl2 = new THREE.Mesh(hlGeo, hlMat); hl2.position.set(0.6, 0.9, 2.15); this.group.add(hl2);
  }

  parkNear(pos) {
    this.group.position.set(pos.x, 0, pos.z + 4);
    this.group.rotation.y = 0;
    this.group.visible = true;
    this.econ.hasCar = true;
    this.econ.save();
  }

  enter() {
    this.player.frozen = true;
    const p = this.player.position;
    this.group.position.set(p.x, 0, p.z + 4);
    const d = new THREE.Vector3();
    this.player.camera.getWorldDirection(d);
    this.heading = Math.atan2(d.x, d.z);
    this.speed = 0;
    this.driving = true;
    this.group.visible = true;
  }

  exit() {
    this.driving = false;
    const p = this.group.position;
    this.player.camera.position.set(p.x, PLAYER.eye, p.z + 5);
    // камера смотрит в ту же сторону, куда смотрела машина
    this.player.yaw = this.heading + Math.PI;
    this.player.pitch = 0;
    this.player.applyRot();
    this.player.frozen = false;
  }

  update(dt, input, world) {
    if (!this.driving) return;
    const turn = clamp((input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0) -
                 (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - input.axis.x, -1, 1);
    const throttle = clamp((input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) -
                     (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0) + input.axis.y, -1, 1);

    this.heading += turn * CAR.turn * dt * (0.4 + Math.min(1, Math.abs(this.speed) / 8));
    this.speed += throttle * CAR.accel * dt;
    this.speed *= 0.94;
    this.speed = clamp(this.speed, -CAR.maxRev, CAR.maxFwd);

    const fwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.group.position.addScaledVector(fwd, this.speed * dt);
    const h = world.half - 3;
    this.group.position.x = clamp(this.group.position.x, -h, h);
    this.group.position.z = clamp(this.group.position.z, -h, h);
    this.world.collideCircle(this.group.position, 1.4);
    this.group.rotation.y = this.heading;

    const cam = this.player.camera;
    cam.position.set(this.group.position.x - fwd.x * 7, 3.2, this.group.position.z - fwd.z * 7);
    cam.lookAt(this.group.position.x, 1.2, this.group.position.z);
  }
}
