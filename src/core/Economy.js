import { WEAPONS, HOUSES, PLOTS, MAX_HOUSE_LEVEL, ITEMS, WAREHOUSE, MEAT_YIELD, RECIPES, WORKSHOP, WORKERS } from '../data/config.js';

const SAVE_KEY = 'hunt3d_save_v1';
const VERSION = 3;

// Единственный источник правды: деньги, оружие, патроны, склад, завод, деревня, машина.
// Формат сохранения: v=3. Старые сохранения (v=2 и без версии) переносятся в load().
export class Economy {
  constructor() {
    this.money = 0;
    this.ownedWeapons = ['rifle'];
    this.currentWeapon = 'rifle';
    this.ammo = { rifle: WEAPONS.rifle.startAmmo, shotgun: 0, sniper: 0 };
    this.stock = Object.fromEntries(Object.keys(ITEMS).map((k) => [k, 0]));
    this.carcasses = { rabbit: 0, deer: 0, boar: 0, bear: 0 }; // только для переноса старых сохранений
    this.hasCar = false;
    this.village = {};       // id участка -> уровень дома (1..3)
    this.warehouseLevel = 0; // улучшения склада
    this.workshop = false;   // завод построен
    this.job = null;         // текущий рецепт на заводе: {key, left}
    this.workers = { hunter: 0, butcher: 0, seller: 0 };
    this.autoRecipe = 'sausage'; // что мясник готовит сам
    this.dayClock = 0;       // секунд прошло в текущем игровом дне
    this.day = 1;            // номер игрового дня
    this.savedAt = Date.now();
    this.load();
  }

  // --- сохранение ---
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
    this.hasCar = s.hasCar === true;

    // деревня
    const v = {};
    if (s.village && typeof s.village === 'object') {
      for (const p of PLOTS) {
        const l = s.village[p.id];
        if (Number.isInteger(l) && l >= 1 && l <= MAX_HOUSE_LEVEL) v[p.id] = l;
      }
    }
    this.village = v;

    // склад, завод
    for (const k in ITEMS) this.stock[k] = Math.floor(num(s.stock?.[k], 0));
    this.warehouseLevel = Number.isInteger(s.warehouseLevel) ? Math.min(Math.max(s.warehouseLevel, 0), WAREHOUSE.maxLevel) : 0;
    this.workshop = s.workshop === true;
    const j = s.job;
    this.job = j && RECIPES[j.key] && Number.isFinite(j.left) ? { key: j.key, left: Math.max(0, j.left) } : null;
    // рабочие
    for (const k in WORKERS) this.workers[k] = Math.floor(num(s.workers?.[k], 0));
    this.autoRecipe = RECIPES[s.autoRecipe] ? s.autoRecipe : 'sausage';
    this.dayClock = num(s.dayClock, 0);
    this.day = Math.max(1, Math.floor(num(s.day, 1)));
    this.savedAt = Number.isFinite(s.savedAt) ? s.savedAt : Date.now();

    // миграция v2 → v3: тушки становятся мясом на складе
    if ((s.v || 2) < 3) {
      for (const k in MEAT_YIELD) {
        this.stock.meat += Math.floor(num(s.carcasses?.[k], 0)) * MEAT_YIELD[k];
      }
      this.carcasses = { rabbit: 0, deer: 0, boar: 0, bear: 0 };
      this.save();
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        v: VERSION,
        money: this.money, ownedWeapons: this.ownedWeapons,
        currentWeapon: this.currentWeapon, ammo: this.ammo,
        hasCar: this.hasCar, village: this.village,
        stock: this.stock, warehouseLevel: this.warehouseLevel,
        workshop: this.workshop, job: this.job,
        workers: this.workers, autoRecipe: this.autoRecipe,
        dayClock: this.dayClock, day: this.day, savedAt: Date.now(),
      }));
    } catch (e) { /* приватный режим — игнорируем */ }
  }

  // --- деньги ---
  addMoney(n) { this.money += n; this.save(); }
  spend(n) { if (this.money >= n) { this.money -= n; this.save(); return true; } return false; }

  // --- склад ---
  capacity() { return WAREHOUSE.base + WAREHOUSE.add * this.warehouseLevel; }
  used() { let u = 0; for (const k in this.stock) u += this.stock[k]; return u; }
  free() { return Math.max(0, this.capacity() - this.used()); }

  // Добавляет до n единиц, сколько поместилось — возвращает.
  add(item, n) {
    const k = Math.min(n, this.free());
    if (k > 0) { this.stock[item] += k; this.save(); }
    return k;
  }

  has(inputs) {
    for (const k in inputs) if (this.stock[k] < inputs[k]) return false;
    return true;
  }

  take(inputs) {
    for (const k in inputs) this.stock[k] -= inputs[k];
    this.save();
  }

  // Продажа n единиц продукта; возвращает сумму.
  sell(item, n) {
    const k = Math.min(n, this.stock[item]);
    if (k <= 0) return 0;
    this.stock[item] -= k;
    const total = k * ITEMS[item].price;
    this.money += total;
    this.save();
    return total;
  }

  sellAll() {
    let total = 0;
    for (const k in this.stock) if (this.stock[k] > 0) total += this.sell(k, this.stock[k]);
    return total;
  }

  upgradeWarehouse() {
    if (this.warehouseLevel >= WAREHOUSE.maxLevel) return { ok: false, reason: 'max' };
    if (!this.spend(WAREHOUSE.costs[this.warehouseLevel])) return { ok: false, reason: 'money' };
    this.warehouseLevel++;
    this.save();
    return { ok: true, level: this.warehouseLevel };
  }

  buildWorkshop() {
    if (this.workshop) return { ok: false, reason: 'built' };
    if (!this.spend(WORKSHOP.price)) return { ok: false, reason: 'money' };
    this.workshop = true;
    this.save();
    return { ok: true };
  }

  // --- деревня ---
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

  // --- рабочие ---
  hiredCount() { let n = 0; for (const k in WORKERS) n += this.workers[k]; return n; }
  wagesPerDay() { let w = 0; for (const k in WORKERS) w += this.workers[k] * WORKERS[k].wage; return w; }

  hire(type) {
    if (!WORKERS[type]) return { ok: false, reason: 'type' };
    if (this.hiredCount() >= this.workerSlots()) return { ok: false, reason: 'slots' };
    if (!this.spend(WORKERS[type].hire)) return { ok: false, reason: 'money' };
    this.workers[type]++;
    this.save();
    return { ok: true };
  }

  fire(type) {
    if (!this.workers[type]) return { ok: false, reason: 'none' };
    this.workers[type]--;
    this.save();
    return { ok: true };
  }

  // Сколько мест для рабочих дают все дома.
  workerSlots() {
    let s = 0;
    for (const id in this.village) s += HOUSES[this.village[id]]?.slots || 0;
    return s;
  }
}
