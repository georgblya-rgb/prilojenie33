import { PLAYER, WEAPONS } from '../data/config.js';

// ХУД: здоровье, деньги, патроны, крестик, подсказки и миникарта.
export class Hud {
  constructor(game) {
    this.game = game;
    this._cache = {};
    this.root = document.createElement('div');
    this.root.id = 'hud';
    this.root.innerHTML = `
      <div id="crosshair"></div>
      <div id="vignette"></div>
      <div class="hud-topleft">
        <div class="hud-pill">❤ <div class="bar"><i id="hp"></i></div></div>
        <div class="hud-pill">💰 <span class="money" id="money">0</span> $</div>
        <div class="hud-pill">🎒 Склад <span id="carcasses">0</span>/<span id="cap">20</span></div>
      </div>
      <div class="hud-bottom">
        <div class="weapon-box"><div class="wname" id="wname">Винтовка</div><div class="ammo" id="ammo">0</div></div>
      </div>
      <canvas id="minimap" width="160" height="160"></canvas>
      <div id="hint"></div>
      <div id="toast"></div>
      <div id="danger" class="danger hidden">Опасность!</div>
      <div id="speedo" class="speedo hidden"><span id="kmh">0</span> км/ч</div>
      <div id="lockhint" class="lockhint hidden">Кликните по экрану, чтобы продолжить</div>
      <div id="helpbox" class="helpbox hidden">
        <b>Управление</b><br>
        WASD — ходьба, Shift — бег, мышь — обзор<br>
        ЛКМ (зажать) — стрельба, 1/2/3 — оружие<br>
        B — магазин, F — машина, H — эта справка, Esc — пауза
      </div>
    `;
    document.body.appendChild(this.root);
    this.el = {
      hp: this.root.querySelector('#hp'),
      money: this.root.querySelector('#money'),
      carcasses: this.root.querySelector('#carcasses'),
      cap: this.root.querySelector('#cap'),
      wname: this.root.querySelector('#wname'),
      ammo: this.root.querySelector('#ammo'),
      hint: this.root.querySelector('#hint'),
      toast: this.root.querySelector('#toast'),
    };
    this.lockhint = this.root.querySelector('#lockhint');
    this.dangerEl = this.root.querySelector('#danger');
    this.speedoEl = this.root.querySelector('#speedo');
    this.kmhEl = this.root.querySelector('#kmh');
    this.vig = this.root.querySelector('#vignette');
    this.crosshair = this.root.querySelector('#crosshair');
    this.helpbox = this.root.querySelector('#helpbox');
    this.mini = this.root.querySelector('#minimap');
    this.mctx = this.mini.getContext('2d');
  }

  // Хитмаркер: короткая вспышка прицела при попадании.
  hitMarker() {
    this.crosshair.classList.remove('hit'); void this.crosshair.offsetWidth;
    this.crosshair.classList.add('hit');
  }

  // Красная рамка при уроне (включается на время удара).
  vignette(on) { this.vig.classList.toggle('on', on); }

  setLockHint(show) { this.lockhint.classList.toggle('hidden', !show); }
  toggleHelp() { this.helpbox.classList.toggle('hidden'); }

  toast(msg, ms = 2500) {
    const t = document.createElement('div');
    t.className = 'toast-item';
    t.textContent = msg;
    this.el.toast.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  // Записываем в DOM только при изменении — меньше работы браузера каждый кадр.
  _set(key, el, value, prop = 'textContent') {
    if (this._cache[key] === value) return;
    this._cache[key] = value;
    if (prop === 'width') el.style.width = value; else el.textContent = value;
  }

  update(game) {
    const e = game.econ, p = game.player;
    this._set('hp', this.el.hp, (p.health / PLAYER.maxHealth * 100).toFixed(1) + '%', 'width');
    this._set('money', this.el.money, Math.floor(e.money));
    this._set('used', this.el.carcasses, e.used());
    this._set('cap', this.el.cap, e.capacity());
    this._set('wname', this.el.wname, WEAPONS[e.currentWeapon].name);
    this._set('ammo', this.el.ammo, e.ammo[e.currentWeapon]);

    let hint = '';
    const T = game.touchMode;
    if (game.car.driving) hint = T ? 'Джойстик — ехать • «Машина» — выйти' : 'F — выйти • WASD — ехать';
    else if (e.hasCar && p.position.distanceTo(game.car.group.position) < 5) hint = T ? 'Нажмите «Машина», чтобы сесть' : 'F — сесть в машину';
    else if (p.position.distanceTo(game.world.shopPos) < 7) hint = T ? 'Нажмите «Магазин»' : 'B — открыть магазин';
    if (hint) { this.el.hint.textContent = hint; this.el.hint.classList.add('show'); }
    else this.el.hint.classList.remove('show');

    this.setLockHint(game.state === 'playing' && !p.isLocked);
    const dn = game.animals.danger;
    this._set('danger', this.dangerEl, dn ? `Опасность: ${dn}!` : '');
    // спидометр только в машине (скорость м/с → км/ч)
    const drv = game.car.driving;
    this.speedoEl.classList.toggle('hidden', !drv);
    if (drv) this._set('kmh', this.kmhEl, Math.round(Math.abs(game.car.speed) * 3.6));
    this.dangerEl.classList.toggle('hidden', !dn);
    this._minimap(game);
  }

  _minimap(game) {
    const ctx = this.mctx, S = 160, half = game.world.half;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(30,50,30,0.6)';
    ctx.fillRect(0, 0, S, S);
    const toXY = (x, z) => [ (x + half) / (2 * half) * S, (z + half) / (2 * half) * S ];

    const [sx, sy] = toXY(game.world.shopPos.x, game.world.shopPos.z);
    ctx.fillStyle = '#e0a44b';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);

    for (const a of game.animals.list) {
      const [x, y] = toXY(a.sprite.position.x, a.sprite.position.z);
      ctx.fillStyle = a.def.aggressive ? '#e0563f' : '#cfe6b0';
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    }

    if (game.econ.hasCar) {
      const [cx, cy] = toXY(game.car.group.position.x, game.car.group.position.z);
      ctx.fillStyle = '#6cf';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }

    const [px, py] = toXY(game.player.position.x, game.player.position.z);
    ctx.fillStyle = '#8bd450';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, 7);
    ctx.fill();
  }
}
