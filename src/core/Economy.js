import { WEAPONS, ANIMALS, HOUSES, PLOTS, MAX_HOUSE_LEVEL } from '../data/config.js';

const SAVE_KEY = 'hunt3d_save_v1';

// Единственный источник правды о деньгах, оружии, патронах, тушках и машине.
export class Economy {
  constructor() {
    this.money = 0;
    this.ownedWeapons = ['rifle'];
    this.currentWeapon = 'rifle';
    this.ammo = { rifle: WEAPONS.rifle.startAmmo, shotgun: 0, sniper: 0 };
    this.carcasses = { rabbit: 0, deer: 0, boar: 0, bear: 0 };
    this.hasCar = false;
    this.village = {}; // id участка -> уровень дома (1..3); пусто = нет дома
    this.load();
  }

  // Загрузка с проверкой: повреждённое или старое сохранение не должно ломать игру.
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') return;
    const num = (v, def) => (Number.isFinite(v) && v >= 0 ? v : def);
    this.money = num(s.money, 0);
    const owned = Array.isArray(s.ownedWeapons) ? s.ownedWeapons.filter((k) => k in WEAPONS) : [];
    this.ownedWeapons = owned.length ? owned : ['rifle'];
    if (!this.ownedWeapons.includes('rifle')) this.ownedWeapons.unshift('rifle');
    this.currentWeapon = this.ownedWeapons.includes(s.currentWeapon) ? s.currentWeapon : 'rifle';
    for (const k in WEAPONS) this.ammo[k] = num(s.ammo?.[k], this.ammo[k]);
    for (const k in ANIMALS) this.carcasses[k] = Math.floor(num(s.carcasses?.[k], 0));
    this.hasCar = s.hasCar === true;
    // деревня: берём только известные участки и допустимые уровни
    const v = {};
    if (s.village && typeof s.village === 'object') {
      for (const p of PLOTS) {
        const l = s.village[p.id];
        if (Number.isInteger(l) && l >= 1 && l <= MAX_HOUSE_LEVEL) v[p.id] = l;
      }
    }
    this.village = v;
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        money: this.money, ownedWeapons: this.ownedWeapons,
        currentWeapon: this.currentWeapon, ammo: this.ammo,
        carcasses: this.carcasses, hasCar: this.hasCar,
        village: this.village, v: 2,
      }));
    } catch (e) { /* приватный режим — игнорируем */ }
  }

  // Построить дом (уровень 1) или улучшить существующий. Возвращает {ok, level|reason}.
  buildOrUpgrade(plotId) {
    if (!PLOTS.some((p) => p.id === plotId)) return { ok: false, reason: 'plot' };
    const cur = this.village[plotId] || 0;
    if (cur >= MAX_HOUSE_LEVEL) return { ok: false, reason: 'max' };
    if (!this.spend(HOUSES[cur + 1].price)) return { ok: false, reason: 'money' };
    this.village[plotId] = cur + 1;
    this.save();
    return { ok: true, level: cur + 1 };
  }

  // Сколько мест для рабочих дают все дома.
  workerSlots() {
    let s = 0;
    for (const id in this.village) s += HOUSES[this.village[id]]?.slots || 0;
    return s;
  }

  addMoney(n) { this.money += n; this.save(); }
  spend(n) { if (this.money >= n) { this.money -= n; this.save(); return true; } return false; }

  carcassList() {
    return Object.keys(this.carcasses).map((k) => ({
      key: k, name: ANIMALS[k].name, count: this.carcasses[k], value: ANIMALS[k].value,
    }));
  }

  // Продать все тушки одного вида; возвращает сумму.
  sellCarcasses(k) {
    const n = this.carcasses[k] || 0;
    const total = n * ANIMALS[k].value;
    if (total > 0) { this.carcasses[k] = 0; this.addMoney(total); }
    return total;
  }

  sellAllCarcasses() {
    let total = 0;
    for (const k in this.carcasses) {
      total += this.carcasses[k] * ANIMALS[k].value;
      this.carcasses[k] = 0;
    }
    if (total > 0) this.addMoney(total);
    return total;
  }
}
