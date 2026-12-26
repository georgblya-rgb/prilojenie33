import { HOUSES, PLOTS, MAX_HOUSE_LEVEL, WAREHOUSE, WORKSHOP, RECIPES, ITEMS, WORKERS, DAY_SECONDS } from '../data/config.js';

// Меню деревни (V): дома, склад, завод.
export class VillageUI {
  constructor(game) {
    this.game = game;
    this.overlay = document.createElement('div');
    this.overlay.className = 'overlay hidden';
    this.overlay.innerHTML = `
      <div class="panel">
        <div class="shop-head">
          <div>
            <div class="title">Деревня</div>
            <div class="subtitle">Дома дают места для рабочих. Склад хранит товары, завод их перерабатывает.</div>
          </div>
          <div class="shop-money">💰 <span id="vmoney">0</span> $</div>
        </div>
        <div id="vBody"></div>
        <div class="flex" style="margin-top:18px">
          <button class="btn" id="vClose">Закрыть (V)</button>
          <div class="spacer"></div>
          <div class="subtitle" id="vSlots"></div>
        </div>
      </div>`;
    document.body.appendChild(this.overlay);
    this.body = this.overlay.querySelector('#vBody');
    this.overlay.querySelector('#vClose').onclick = () => this.game.closeVillage();
    this.body.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]');
      if (b && !b.disabled) this.act(b.dataset.act, b.dataset.id);
    });
    this.ticker = null;
  }

  open() {
    this.overlay.classList.remove('hidden');
    this.render();
    // прогресс завода обновляем раз в секунду, пока меню открыто
    this.ticker = setInterval(() => this._progress(), 1000);
  }
  close() {
    this.overlay.classList.add('hidden');
    clearInterval(this.ticker);
  }

  render() {
    const e = this.game.econ;
    this.overlay.querySelector('#vmoney').textContent = Math.floor(e.money);
    let html = '';

    // --- Склад ---
    html += '<div class="shop-section">Склад</div><div class="grid">';
    html += `<div class="card"><div class="cname">Вместимость: ${e.used()} / ${e.capacity()}</div>`;
    if (e.warehouseLevel < WAREHOUSE.maxLevel) {
      const cost = WAREHOUSE.costs[e.warehouseLevel];
      html += `<div class="cdesc">Уровень ${e.warehouseLevel}, +${WAREHOUSE.add} мест за улучшение</div>`
        + `<button class="btn" data-act="warehouse" style="width:100%" ${e.money < cost ? 'disabled' : ''}>Улучшить склад, ${cost}$</button>`;
    } else {
      html += '<div class="cdesc">Максимальный уровень склада</div><button class="btn ghost" disabled style="width:100%">Максимум</button>';
    }
    html += '</div></div>';

    // --- Завод ---
    html += '<div class="shop-section">Завод</div>';
    if (!e.workshop) {
      html += `<div class="grid"><div class="card"><div class="cname">Завод не построен</div>`
        + `<div class="cdesc">Перерабатывает мясо и соль в колбасу, копчёности и сыровяленое мясо</div>`
        + `<button class="btn" data-act="workshop" style="width:100%" ${e.money < WORKSHOP.price ? 'disabled' : ''}>Построить завод, ${WORKSHOP.price}$</button></div></div>`;
    } else {
      html += '<div class="grid">';
      for (const k in RECIPES) {
        const r = RECIPES[k];
        const inputs = Object.keys(r.in).map((i) => `${ITEMS[i].name} ${r.in[i]}`).join(' + ');
        const ok = e.has(r.in) && !e.job;
        html += `<div class="card"><div class="cname">${r.name}</div>`
          + `<div class="cdesc">${inputs} → ${r.yield} шт. • ${r.time} сек</div>`
          + `<button class="btn" data-act="recipe" data-id="${k}" style="width:100%" ${ok ? '' : 'disabled'}>Запустить</button></div>`;
      }
      html += '</div>';
      html += '<div class="subtitle" id="vjob" style="margin-top:10px"></div>';
    }

    // --- Рабочие ---
    html += `<div class="shop-section">Рабочие</div><div class="subtitle" id="vwages"></div><div class="grid">`;
    for (const k in WORKERS) {
      const w = WORKERS[k];
      const n = e.workers[k];
      const slotsFree = e.hiredCount() < e.workerSlots();
      html += `<div class="card"><div class="cname">${w.name}: ${n}</div><div class="cdesc">${w.desc}. Зарплата ${w.wage}$ в день, найм ${w.hire}$</div>`;
      html += `<div class="flex"><button class="btn" data-act="hire" data-id="${k}" ${slotsFree && e.money >= w.hire ? '' : 'disabled'}>Нанять</button>`;
      html += `<button class="btn ghost" data-act="fire" data-id="${k}" ${n > 0 ? '' : 'disabled'}>Уволить</button></div>`;
      if (k === 'butcher') {
        html += '<div class="cdesc" style="margin-top:8px">Что готовить:</div><div class="flex">';
        for (const r in RECIPES) {
          html += `<button class="btn ${e.autoRecipe === r ? '' : 'ghost'}" data-act="auto" data-id="${r}">${RECIPES[r].name}</button>`;
        }
        html += '</div>';
      }
      html += '</div>';
    }
    html += '</div>';

    // --- Участки ---
    html += '<div class="shop-section">Участки</div><div class="grid">';
    for (const p of PLOTS) {
      const lvl = e.village[p.id] || 0;
      html += '<div class="card">';
      if (lvl === 0) {
        const h = HOUSES[1];
        html += `<div class="cname">${p.name}</div><div class="cdesc">Свободный участок</div>`;
        html += `<button class="btn" data-act="plot" data-id="${p.id}" style="width:100%" ${e.money < h.price ? 'disabled' : ''}>Построить: ${h.name}, ${h.price}$</button>`;
      } else {
        const h = HOUSES[lvl];
        html += `<div class="cname">${p.name}: ${h.name}</div><div class="cdesc">Уровень ${lvl} • мест для рабочих: ${h.slots}</div>`;
        if (lvl < MAX_HOUSE_LEVEL) {
          const n = HOUSES[lvl + 1];
          html += `<button class="btn" data-act="plot" data-id="${p.id}" style="width:100%" ${e.money < n.price ? 'disabled' : ''}>Улучшить до «${n.name}», ${n.price}$</button>`;
        } else {
          html += '<button class="btn ghost" disabled style="width:100%">Максимальный уровень</button>';
        }
      }
      html += '</div>';
    }
    html += '</div>';

    this.body.innerHTML = html;
    this.overlay.querySelector('#vSlots').textContent = `Мест для рабочих: ${e.hiredCount()} / ${e.workerSlots()}`;
    this._progress();
  }

  _progress() {
    const wEl = this.overlay.querySelector('#vwages');
    if (wEl) {
      const e = this.game.econ;
      const left = Math.max(0, Math.ceil(DAY_SECONDS - e.dayClock));
      const mm = String(Math.floor(left / 60)).padStart(1, '0');
      const ss = String(left % 60).padStart(2, '0');
      const due = e.wagesPerDay();
      wEl.textContent = due
        ? `День ${e.day}. Зарплата в день: ${due}$ • следующая выплата через ${mm}:${ss}` + (this.game.workforce.unpaid ? ' • рабочие стоят: не хватило денег' : '')
        : 'Рабочих пока нет';
    }
    const el = this.overlay.querySelector('#vjob');
    if (!el) return;
    const j = this.game.econ.job;
    if (!j) { el.textContent = 'Завод свободен'; return; }
    const r = RECIPES[j.key];
    const left = Math.ceil(j.left);
    el.textContent = this.game.workshop.blocked
      ? `${r.name}: готово, но нет места на складе`
      : `${r.name}: осталось ${left} сек`;
  }

  act(kind, id) {
    const g = this.game;
    if (kind === 'plot') {
      const r = g.econ.buildOrUpgrade(id);
      if (r.ok) { g.world.setPlotLevel(id, r.level); g.sound.buy(); g.hud.toast(`Готово: ${HOUSES[r.level].name}`); }
      else g.hud.toast(r.reason === 'money' ? 'Не хватает денег' : 'Это максимальный уровень');
    } else if (kind === 'warehouse') {
      const r = g.econ.upgradeWarehouse();
      if (r.ok) { g.sound.buy(); g.hud.toast(`Склад: вместимость ${g.econ.capacity()}`); }
      else g.hud.toast(r.reason === 'money' ? 'Не хватает денег' : 'Склад на максимуме');
    } else if (kind === 'workshop') {
      const r = g.econ.buildWorkshop();
      if (r.ok) { g.world.setWorkshop(true); g.sound.buy(); g.hud.toast('Завод построен'); }
      else g.hud.toast(r.reason === 'money' ? 'Не хватает денег' : 'Завод уже построен');
    } else if (kind === 'hire' || kind === 'fire') {
      const r = kind === 'hire' ? g.econ.hire(id) : g.econ.fire(id);
      if (r.ok) g.hud.toast(`${WORKERS[id].name}: ${kind === 'hire' ? 'нанят' : 'уволен'}`);
      else g.hud.toast({ slots: 'Нет свободных мест — постройте или улучшите дом', money: 'Не хватает денег', none: 'Некого увольнять' }[r.reason] || 'Нельзя');
    } else if (kind === 'auto') {
      g.econ.autoRecipe = id; g.econ.save();
      g.hud.toast(`Мясник готовит: ${RECIPES[id].name}`);
    } else if (kind === 'recipe') {
      const r = g.workshop.start(id);
      if (r.ok) g.hud.toast(`Запущено: ${RECIPES[id].name}`);
      else g.hud.toast({
        busy: 'Завод занят', items: 'Не хватает ингредиентов', nobuild: 'Сначала постройте завод',
      }[r.reason] || 'Нельзя запустить');
    }
    this.render();
  }
}
