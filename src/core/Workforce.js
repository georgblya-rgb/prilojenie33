import { DAY_SECONDS, WORKERS, PROCESSED, RECIPES, OFFLINE_MAX_SECONDS } from '../data/config.js';

// Рабочие: зарплата раз в игровой день, охотник приносит мясо, мясник запускает завод,
// продавец продаёт готовые товары. Без выплаты зарплаты рабочие стоят до следующего дня.
export class Workforce {
  constructor(econ, workshop) {
    this.econ = econ;
    this.workshop = workshop;
    this.timers = { hunter: 0, seller: 0 };
    this.unpaid = false;
    this.lastPaid = 0;   // сколько зарплаты выплачено за последний день (для подсказки)
    this.onEvent = null; // (text) => void, подсказки игроку
    this.fullCooldown = 0;
  }

  update(dt) {
    const e = this.econ;
    e.dayClock += dt;
    while (e.dayClock >= DAY_SECONDS) {
      e.dayClock -= DAY_SECONDS;
      e.day++;
      this._payWages();
    }
    if (this.fullCooldown > 0) this.fullCooldown -= dt;
    if (this.unpaid || e.hiredCount() === 0) return;

    // охотник: каждые interval секунд приносит amount мяса на каждого охотника
    if (e.workers.hunter > 0) {
      this.timers.hunter += dt;
      const d = WORKERS.hunter;
      while (this.timers.hunter >= d.interval) {
        this.timers.hunter -= d.interval;
        const want = d.amount * e.workers.hunter;
        const got = e.add('meat', want);
        if (got < want && this.fullCooldown <= 0) {
          this.fullCooldown = 60;
          this.onEvent?.('Склад полон: охотники не могут сдать мясо. Продайте товар или улучшите склад');
        }
      }
    } else {
      this.timers.hunter = 0;
    }

    // мясник: если завод свободен и есть ингредиенты — запускает рецепт
    if (e.workers.butcher > 0 && e.workshop && !e.job) {
      const r = RECIPES[e.autoRecipe];
      if (e.has(r.in)) this.workshop.start(e.autoRecipe);
    }

    // продавец: раз в interval продаёт все готовые товары
    if (e.workers.seller > 0) {
      this.timers.seller += dt;
      if (this.timers.seller >= WORKERS.seller.interval) {
        this.timers.seller = 0;
        for (const k of PROCESSED) if (e.stock[k] > 0) e.sell(k, e.stock[k]);
      }
    } else {
      this.timers.seller = 0;
    }
  }

  _payWages() {
    const e = this.econ;
    const due = e.wagesPerDay();
    if (due === 0) { this.unpaid = false; this.lastPaid = 0; return; }
    if (e.spend(due)) { this.unpaid = false; this.lastPaid = due; }
    else { this.unpaid = true; this.lastPaid = 0; }
  }
}

// Имитация времени, пока игра была закрыта: шагами по 1 секунде, но не больше OFFLINE_MAX_SECONDS.
// Возвращает итоги для подсказки игроку.
export function simulateOffline(econ, workshop, workforce, seconds) {
  const sec = Math.min(Math.max(0, Math.floor(seconds)), OFFLINE_MAX_SECONDS);
  const money0 = econ.money, meat0 = econ.stock.meat;
  let jobsDone = 0;
  for (let t = 0; t < sec; t++) {
    workforce.update(1);
    if (workshop.update(1)) jobsDone++;
  }
  return {
    seconds: sec,
    money: econ.money - money0,
    meat: econ.stock.meat - meat0,
    jobsDone,
    unpaid: workforce.unpaid,
  };
}
