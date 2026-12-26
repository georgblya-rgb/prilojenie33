import { QUALITY, QUALITY_AUTO_FPS, QUALITY_AUTO_SECONDS } from '../data/config.js';

// Настройка качества графики.
// Режимы: 'auto' (по умолчанию) — стартует с разумного уровня и снижает его, если FPS проседает;
// 'low' / 'medium' / 'high' — фиксированные. Выбор хранится в localStorage.
const KEY = 'hunt3d_quality';
const ORDER = ['low', 'medium', 'high'];
export const MODES = ['auto', 'low', 'medium', 'high'];

export class Quality {
  constructor(game) {
    this.game = game;
    const saved = localStorage.getItem(KEY);
    this.mode = MODES.includes(saved) ? saved : 'auto';
    // в авто-режиме стартуем с «среднего» на телефоне и с «высокого» на ПК
    this.level = this.mode === 'auto' ? (game.touchMode ? 'medium' : 'high') : this.mode;
    this.fps = 0;
    this._frames = 0;
    this._acc = 0;
    this._slow = 0;
    this._t0 = performance.now();
    this.apply();
  }

  label() {
    const name = QUALITY[this.level].label;
    return this.mode === 'auto' ? `Авто (${name})` : name;
  }

  // переключить по кругу: авто → низкое → среднее → высокое → авто
  cycle() {
    const i = MODES.indexOf(this.mode);
    this.mode = MODES[(i + 1) % MODES.length];
    localStorage.setItem(KEY, this.mode);
    if (this.mode !== 'auto') this.level = this.mode;
    else this.level = this.game.touchMode ? 'medium' : 'high';
    this._slow = 0;
    this.apply();
    return this.label();
  }

  apply() {
    const g = this.game;
    if (!g.renderer || !g.camera) return;
    const q = QUALITY[this.level];
    g.renderer.setPixelRatio(Math.min(devicePixelRatio, q.pixelRatio));
    g.renderer.setSize(innerWidth, innerHeight);
    g.camera.far = q.farPlane;
    g.camera.updateProjectionMatrix();
  }

  // вызывается каждый кадр; считает FPS раз в секунду и в авто-режиме снижает качество
  tick() {
    // реальное время кадра (dt игры ограничен 0.05 с и исказил бы FPS)
    const now = performance.now();
    const dt = (now - (this._last ?? now)) / 1000;
    this._last = now;
    this._frames++;
    this._acc += dt;
    if (this._acc < 1) return;
    this.fps = Math.round(this._frames / this._acc);
    this._frames = 0;
    this._acc = 0;
    if (this.mode !== 'auto' || this.game.state !== 'playing') return;
    if (performance.now() - this._t0 < 5000) return; // первые секунды — прогрузка
    if (this.fps < QUALITY_AUTO_FPS) this._slow++; else this._slow = 0;
    const i = ORDER.indexOf(this.level);
    if (this._slow >= QUALITY_AUTO_SECONDS && i > 0) {
      this.level = ORDER[i - 1];
      this._slow = 0;
      this.apply();
    }
  }
}
