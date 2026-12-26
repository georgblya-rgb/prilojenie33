import { HOUSES, PLOTS, MAX_HOUSE_LEVEL } from '../data/config.js';

// Меню деревни (V): постройка домов и улучшение. Места для рабочих считаются здесь же.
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
            <div class="subtitle">Стройте дома на участках. В каждом доме есть места для рабочих.</div>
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
      const b = e.target.closest('button[data-plot]');
      if (b && !b.disabled) this.act(b.dataset.plot);
    });
  }

  open() { this.overlay.classList.remove('hidden'); this.render(); }
  close() { this.overlay.classList.add('hidden'); }

  render() {
    const e = this.game.econ;
    this.overlay.querySelector('#vmoney').textContent = Math.floor(e.money);
    let html = '<div class="grid">';
    for (const p of PLOTS) {
      const lvl = e.village[p.id] || 0;
      html += '<div class="card">';
      if (lvl === 0) {
        const h = HOUSES[1];
        html += `<div class="cname">${p.name}</div><div class="cdesc">Свободный участок</div>`;
        html += `<button class="btn" data-plot="${p.id}" style="width:100%" ${e.money < h.price ? 'disabled' : ''}>Построить: ${h.name}, ${h.price}$</button>`;
      } else {
        const h = HOUSES[lvl];
        html += `<div class="cname">${p.name}: ${h.name}</div><div class="cdesc">Уровень ${lvl} • мест для рабочих: ${h.slots}</div>`;
        if (lvl < MAX_HOUSE_LEVEL) {
          const n = HOUSES[lvl + 1];
          html += `<button class="btn" data-plot="${p.id}" style="width:100%" ${e.money < n.price ? 'disabled' : ''}>Улучшить до «${n.name}», ${n.price}$</button>`;
        } else {
          html += '<button class="btn ghost" disabled style="width:100%">Максимальный уровень</button>';
        }
      }
      html += '</div>';
    }
    html += '</div>';
    this.body.innerHTML = html;
    this.overlay.querySelector('#vSlots').textContent = `Мест для рабочих: ${e.workerSlots()}`;
  }

  act(plotId) {
    const r = this.game.econ.buildOrUpgrade(plotId);
    if (r.ok) {
      this.game.world.setPlotLevel(plotId, r.level);
      this.game.sound.buy();
      this.game.hud.toast(`Готово: ${HOUSES[r.level].name}`);
    } else {
      this.game.hud.toast(r.reason === 'money' ? 'Не хватает денег' : 'Это максимальный уровень');
    }
    this.render();
  }
}
