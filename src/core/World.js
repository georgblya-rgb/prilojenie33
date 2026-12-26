import * as THREE from 'three';
import { WORLD, SHOP_POS } from '../data/config.js';
import { rand } from './util.js';

// Строит ландшафт: земля, небо, свет, деревья (биллборды), магазин.
export class World {
  constructor(scene, textures, treeCount = WORLD.treeCount) {
    this.scene = scene;
    this.treeCount = treeCount;
    this.textures = textures;
    this.shopPos = new THREE.Vector3(SHOP_POS.x, 0, SHOP_POS.z);
    this.obstacles = []; // круги {x, z, r} — стволы деревьев и избушка
    this._build();
  }

  _build() {
    const s = this.scene;
    s.background = new THREE.Color(WORLD.sky);
    s.fog = new THREE.Fog(WORLD.sky, WORLD.fogNear, WORLD.fogFar);

    s.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a6b3a, 0.95));
    const sun = new THREE.DirectionalLight(0xfff1d0, 0.85);
    sun.position.set(60, 90, 40);
    s.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD.half * 2, WORLD.half * 2),
      new THREE.MeshStandardMaterial({ color: WORLD.ground, roughness: 1, metalness: 0 })
    );
    ground.rotation.x = -Math.PI / 2;
    s.add(ground);

    // Деревья — биллборды (спрайты), всегда повёрнутые к камере.
    const treeTex = this.textures.tree;
    const aspect = treeTex.image.width / treeTex.image.height;
    const treeMat = new THREE.SpriteMaterial({ map: treeTex, transparent: true, alphaTest: 0.5 });
    for (let i = 0; i < this.treeCount; i++) {
      const sc = rand(4, 9);
      const sp = new THREE.Sprite(treeMat);
      sp.scale.set(sc * aspect, sc, 1);
      let x, z;
      do {
        x = rand(-WORLD.half + 5, WORLD.half - 5);
        z = rand(-WORLD.half + 5, WORLD.half - 5);
      } while (Math.hypot(x, z) < 18 || Math.hypot(x - this.shopPos.x, z - this.shopPos.z) < 14);
      sp.position.set(x, sc * 0.46, z);
      s.add(sp);
      this.obstacles.push({ x, z, r: 0.7 });
    }

    // Магазин-избушка
    const cabinTex = this.textures.cabin;
    const ca = cabinTex.image.width / cabinTex.image.height;
    const cabinH = 8;
    const cabin = new THREE.Sprite(new THREE.SpriteMaterial({ map: cabinTex, transparent: true, alphaTest: 0.5 }));
    cabin.scale.set(cabinH * ca, cabinH, 1);
    cabin.position.set(this.shopPos.x, cabinH * 0.5, this.shopPos.z);
    s.add(cabin);
    this.obstacles.push({ x: this.shopPos.x, z: this.shopPos.z, r: 2.6 });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3, 3.8, 40),
      new THREE.MeshBasicMaterial({ color: 0x8bd450, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.shopPos.x, 0.06, this.shopPos.z);
    s.add(ring);

    const label = this._label('МАГАЗИН');
    label.position.set(this.shopPos.x, cabinH + 2.2, this.shopPos.z);
    s.add(label);
  }

  _label(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(text, 128, 32);
    ctx.fillStyle = '#8bd450'; ctx.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(8, 2, 1);
    return sp;
  }

  // Выталкивает точку (игрок/машина) из препятствий. Модифицирует pos.x/pos.z.
  collideCircle(pos, radius) {
    for (const o of this.obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z;
      const min = o.r + radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const k = (min - d) / d;
        pos.x += dx * k;
        pos.z += dz * k;
      }
    }
  }
}
