import { RECIPES } from '../data/config.js';

// Завод: запускает рецепты, тикает таймер в игровом времени, кладёт продукт на склад.
// Если склад полон, готовый продукт ждёт места (job.left = 0 и ничего не теряется).
export class Workshop {
  constructor(econ) {
    this.econ = econ;
    this.blocked = false; // true, когда продукт готов, но склад полон
  }

  start(key) {
    const r = RECIPES[key];
    const e = this.econ;
    if (!r) return { ok: false, reason: 'recipe' };
    if (!e.workshop) return { ok: false, reason: 'nobuild' };
    if (e.job) return { ok: false, reason: 'busy' };
    if (!e.has(r.in)) return { ok: false, reason: 'items' };
    e.take(r.in);
    e.job = { key, left: r.time };
    e.save();
    return { ok: true };
  }

  // Возвращает событие завершения {key, name, count} или null.
  update(dt) {
    const j = this.econ.job;
    if (!j) return null;
    if (j.left > 0) {
      j.left = Math.max(0, j.left - dt);
      return null;
    }
    const r = RECIPES[j.key];
    if (this.econ.free() < r.yield) { this.blocked = true; return null; }
    this.blocked = false;
    this.econ.add(j.key, r.yield);
    this.econ.job = null;
    this.econ.save();
    return { key: j.key, name: r.name, count: r.yield };
  }
}
