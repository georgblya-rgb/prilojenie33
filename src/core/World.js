import * as THREE from 'three';
import { WORLD, SHOP_POS, HOUSES, WORKSHOP } from '../data/config.js';
import { rand } from './util.js';

// Строит ландшафт: земля, небо, свет, деревья (биллборды), магазин.
export class World {
  constructor(scene, textures, treeCount = WORLD.treeCount, plots = []) {
    this.scene = scene;
    this.half = WORLD.half; // половина размера карты: нужна игроку, зверям, машине и миникарте
    this.treeCount = treeCount;
    this.plots = plots;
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
      } while (Math.hypot(x, z) < 18 || Math.hypot(x - this.shopPos.x, z - this.shopPos.z) < 14
        || this.plots.some((p) => Math.hypot(x - p.x, z - p.z) < 8)
        || Math.hypot(x - WORKSHOP.pos.x, z - WORKSHOP.pos.z) < 12);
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

    // участки деревни: кольцо на земле (жёлтое — пусто, зелёное — построено)
    this.plotObjs = {};
    for (const p of this.plots) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(5.2, 5.8, 48),
        new THREE.MeshBasicMaterial({ color: 0xe0c15a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, 0.05, p.z);
      s.add(ring);
      this.plotObjs[p.id] = { x: p.x, z: p.z, ring, house: null, obstacle: null };
    }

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

  // Здание завода (появляется после покупки).
  setWorkshop(on) {
    if (this.workshopMesh) {
      this.scene.remove(this.workshopMesh);
      this.obstacles = this.obstacles.filter((o) => o !== this.workshopObstacle);
      this.workshopMesh = null;
    }
    if (!on) return;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 6), new THREE.MeshStandardMaterial({ color: 0x7c8590, roughness: 0.85 }));
    body.position.y = 2.25; g.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.6, 6.6), new THREE.MeshStandardMaterial({ color: 0x4a3426 }));
    roof.position.y = 4.8; g.add(roof);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3, 0.9), new THREE.MeshStandardMaterial({ color: 0x5a5f66 }));
    chimney.position.set(2.4, 6.3, -1.5); g.add(chimney);
    const label = this._label('ЗАВОД');
    label.position.set(0, 6.8, 0); g.add(label);
    g.position.set(WORKSHOP.pos.x, 0, WORKSHOP.pos.z);
    this.scene.add(g);
    this.workshopMesh = g;
    this.workshopObstacle = { x: WORKSHOP.pos.x, z: WORKSHOP.pos.z, r: 5 };
    this.obstacles.push(this.workshopObstacle);
  }

  // Ставит дом уровня level на участок id (0 — убрать дом).
  setPlotLevel(id, level) {
    const pl = this.plotObjs[id];
    if (!pl) return;
    if (pl.house) {
      this.scene.remove(pl.house);
      pl.house.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
      this.obstacles = this.obstacles.filter((o) => o !== pl.obstacle);
      pl.house = null; pl.obstacle = null;
    }
    pl.ring.material.color.set(level ? 0x8bd450 : 0xe0c15a);
    if (!level) return;
    const g = this._house(level);
    g.position.set(pl.x, 0, pl.z);
    this.scene.add(g);
    pl.house = g;
    pl.obstacle = { x: pl.x, z: pl.z, r: 2.4 + level * 0.5 };
    this.obstacles.push(pl.obstacle);
  }

  // Простая 3D-модель дома: стены, крыша, дверь, подпись.
  _house(level) {
    const h = HOUSES[level];
    const g = new THREE.Group();
    const w = 3.4 + level * 0.8, d = 3.4 + level * 0.8, wh = 2.2 + level * 0.5;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wh, d), new THREE.MeshStandardMaterial({ color: h.color, roughness: 0.9 }));
    wall.position.y = wh / 2; g.add(wall);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.9, 4), new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.8 }));
    roof.rotation.y = Math.PI / 4; roof.position.y = wh + 0.95; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, 0.1), new THREE.MeshStandardMaterial({ color: 0x3a2616 }));
    door.position.set(0, 0.65, d / 2 + 0.05); g.add(door);
    const label = this._label(h.name);
    label.position.set(0, wh + 2.9, 0);
    g.add(label);
    return g;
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
