// Сенсорное управление для телефонов и планшетов:
// • левый нижний угол — виртуальный джойстик (ходьба/вождение);
// • свайп по остальной части экрана — обзор;
// • кнопки справа: огонь (зажать), оружие, магазин, машина, пауза.
// Работает через touch-события с identifier, поэтому можно держать огонь и двигаться одновременно.

const JOY_RADIUS = 56;   // px, максимальный отход ручки джойстика
const LOOK_SENS = 0.0042; // радиан на px свайпа

export function isTouchDevice() {
  return (window.matchMedia && matchMedia('(pointer: coarse)').matches) || navigator.maxTouchPoints > 0;
}

export class TouchUI {
  constructor(game) {
    this.game = game;
    this.input = game.input;
    this.tracks = new Map(); // touch.identifier -> { zone, x0, y0 }

    this.root = document.createElement('div');
    this.root.id = 'touch';
    this.root.className = 'hidden';
    this.root.innerHTML = `
      <div id="joy"><div id="knob"></div></div>
      <div class="tbtn" id="tbFire">Огонь</div>
      <div class="tbtn sm" id="tbWeapon">Оружие</div>
      <div class="tbtn sm" id="tbShop">Магазин</div>
      <div class="tbtn sm" id="tbCar">Машина</div>
      <div class="tbtn sm" id="tbPause">❚❚</div>
      <div class="tbtn sm" id="tbVillage">Дом</div>
      <div id="rotateHint">Для удобства поверните телефон</div>
    `;
    document.body.appendChild(this.root);
    this.joy = this.root.querySelector('#joy');
    this.knob = this.root.querySelector('#knob');

    const tap = (id, fn) => {
      const el = this.root.querySelector(id);
      el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }, { passive: false });
    };
    tap('#tbWeapon', () => game.cycleWeapon());
    tap('#tbShop', () => game.openShop());
    tap('#tbCar', () => game.toggleCar());
    tap('#tbPause', () => game.pauseGame());
    tap('#tbVillage', () => game.openVillage());

    const fire = this.root.querySelector('#tbFire');
    fire.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); this.input.fireBtn = true; }, { passive: false });
    const fireEnd = (e) => { e.preventDefault(); this.input.fireBtn = false; };
    fire.addEventListener('touchend', fireEnd, { passive: false });
    fire.addEventListener('touchcancel', fireEnd, { passive: false });

    // Жесты на всём окне (без preventDefault нельзя отключить скролл/зум)
    window.addEventListener('touchstart', (e) => this._start(e), { passive: false });
    window.addEventListener('touchmove', (e) => this._move(e), { passive: false });
    window.addEventListener('touchend', (e) => this._end(e), { passive: false });
    window.addEventListener('touchcancel', (e) => this._end(e), { passive: false });
  }

  setActive(on) { this.root.classList.toggle('hidden', !on); }

  _zoneAt(x, y) {
    const w = innerWidth, h = innerHeight;
    if (x < w * 0.45 && y > h * 0.35) return 'joy';
    return 'look';
  }

  _isButton(target) { return !!target.closest && !!target.closest('.tbtn'); }

  _start(e) {
    if (!this.game.touchMode) return;
    if (this.game.state !== 'playing') return;
    for (const t of e.changedTouches) {
      if (this._isButton(t.target)) continue;
      const zone = this._zoneAt(t.clientX, t.clientY);
      this.tracks.set(t.identifier, { zone, x0: t.clientX, y0: t.clientY, lx: t.clientX, ly: t.clientY });
      if (zone === 'joy') {
        this.joyCenter = { x: t.clientX, y: t.clientY };
        this._setKnob(0, 0);
      }
    }
    e.preventDefault();
  }

  _move(e) {
    for (const t of e.changedTouches) {
      const tr = this.tracks.get(t.identifier);
      if (!tr) continue;
      if (tr.zone === 'joy') {
        const dx = t.clientX - tr.x0, dy = t.clientY - tr.y0;
        const len = Math.hypot(dx, dy);
        const k = len > JOY_RADIUS ? JOY_RADIUS / len : 1;
        const kx = dx * k, ky = dy * k;
        this._setKnob(kx, ky);
        // вверх на экране = вперёд (axis.y > 0)
        this.input.axis.x = kx / JOY_RADIUS;
        this.input.axis.y = -ky / JOY_RADIUS;
      } else {
        const dx = t.clientX - tr.lx, dy = t.clientY - tr.ly;
        this.game.player.look(dx * LOOK_SENS, dy * LOOK_SENS);
      }
      tr.lx = t.clientX; tr.ly = t.clientY;
    }
    e.preventDefault();
  }

  _end(e) {
    for (const t of e.changedTouches) {
      const tr = this.tracks.get(t.identifier);
      if (!tr) continue;
      if (tr.zone === 'joy') {
        this._setKnob(0, 0);
        this.input.axis.x = 0; this.input.axis.y = 0;
      }
      this.tracks.delete(t.identifier);
    }
  }

  _setKnob(x, y) {
    this.knob.style.transform = `translate(${x}px, ${y}px)`;
  }
}
