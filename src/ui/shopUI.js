import { WEAPONS, CAR, ITEMS } from '../data/config.js';

// Магазин (B): продажа продуктов со склада, оружие, патроны и машина.
export class ShopUI {
  constructor(game) {
    this.game = game;
    this.econ = game.econ;
    this.overlay = document.createElement('div');
    this.overlay.className = 'overlay hidden';
    this.overlay.innerHTML = `
      <div class="panel">
        <div class="shop-head">
          <div>
            <div class="title">Магазин</div>
            <div class="subtitle">Продавайте товары со склада и покупайте снаряжение</div>
          </div>
          <div class="shop-money">💰 <span id="smoney">0</span> $</div>
        </div>
        <div id="shopBody"></div>
        <div class="flex" style="margin-top:18px">
          <button class="btn" id="closeShop">Закрыть (B)</button>
          <div class="spacer"></div>
          <button class="btn ghost" id="resetSave">Сбросить прогресс</button>
        </div>
      </div>`;
    document.body.appendChild(this.overlay);
    this.body = this.overlay.querySelector('#shopBody');
    this.overlay.querySelector('#closeShop').onclick = () => this.game.closeShop();
    this.overlay.querySelector('#resetSave').onclick = () => this.game.resetSave();
    this.body.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sell]');
      if (b && !b.disabled) this.sellOne(b.dataset.sell);
      if (e.target.closest('#sellAll')) this.sellAll();
    });
  }

  open() { this.overlay.classList.remove('hidden'); this.render(); }
  close() { this.overlay.classList.add('hidden'); }

  render() {
    const e = this.econ;
    this.overlay.querySelector('#smoney').textContent = Math.floor(e.money);

    // --- Продажа товаров со склада ---
    let html = '<div class="shop-section">Продажа со склада</div>';
    const list = Object.keys(ITEMS).filter((k) => e.stock[k] > 0);
    if (!list.length) {
      html += '<div class="subtitle">На складе пусто. Охотьтесь, собирайте лес и готовьте на заводе.</div>';
    } else {
      html += '<div class="grid">';
      for (const k of list) {
        const it = ITEMS[k];
        html += `<div class="card"><div class="cname">${it.name}</div><div class="cdesc">${e.stock[k]} шт. × ${it.price}$</div>`
          + `<button class="btn sell-one" data-sell="${k}" style="width:100%">Продать (+${e.stock[k] * it.price}$)</button></div>`;
      }
      html += '</div>';
      html += `<div class="flex" style="margin-top:12px"><button class="btn" id="sellAll">Продать всё</button></div>`;
    }

    html += '<div class="shop-section">Оружие</div><div class="grid" id="wpnGrid"></div>';
    html += '<div class="shop-section">Патроны</div><div class="grid" id="ammoGrid"></div>';
    html += '<div class="shop-section">Транспорт</div><div class="grid" id="carGrid"></div>';
    this.body.innerHTML = html;

    // --- Оружие ---
    const wg = this.body.querySelector('#wpnGrid');
    for (const k in WEAPONS) {
      const w = WEAPONS[k];
      const owned = e.ownedWeapons.includes(k);
      const cur = e.currentWeapon === k;
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `<img src="assets/weapons/${w.tex}.png" alt=""><div class="cname">${w.name}</div><div class="cdesc">Урон ${w.damage}${w.pellets > 1 ? ` ×${w.pellets}` : ''} • дальность ${w.range}м</div>`;
      const btn = document.createElement('button');
      btn.className = 'btn'; btn.style.width = '100%';
      if (owned) {
        if (cur) { btn.textContent = 'В руках'; btn.disabled = true; }
        else { btn.textContent = 'Взять'; btn.onclick = () => this.selectWeapon(k); }
      } else {
        btn.textContent = `Купить ${w.price}$`;
        btn.disabled = e.money < w.price;
        btn.onclick = () => this.buyWeapon(k);
      }
      card.appendChild(btn);
      wg.appendChild(card);
    }

    // --- Патроны ---
    const ag = this.body.querySelector('#ammoGrid');
    for (const k in WEAPONS) {
      const w = WEAPONS[k];
      if (!e.ownedWeapons.includes(k)) continue;
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `<div class="cname">${w.name}</div><div class="cdesc">Патроны: ${e.ammo[k]} шт.</div>`;
      const btn = document.createElement('button');
      btn.className = 'btn'; btn.style.width = '100%';
      btn.textContent = `+${w.ammoPack} патронов (${w.ammoPrice}$)`;
      btn.disabled = e.money < w.ammoPrice;
      btn.onclick = () => this.buyAmmo(k);
      card.appendChild(btn);
      ag.appendChild(card);
    }

    // --- Машина ---
    const cg = this.body.querySelector('#carGrid');
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<img src="assets/env/car.png" alt=""><div class="cname">${CAR.name}</div><div class="cdesc">Быстрое перемещение по лесу (F рядом с машиной)</div>`;
    const btn = document.createElement('button');
    btn.className = 'btn'; btn.style.width = '100%';
    if (e.hasCar) { btn.textContent = 'Куплено'; btn.disabled = true; }
    else { btn.textContent = `Купить ${CAR.price}$`; btn.disabled = e.money < CAR.price; btn.onclick = () => this.buyCar(); }
    card.appendChild(btn);
    cg.appendChild(card);
  }

  selectWeapon(k) {
    this.game.selectWeapon(k);
    this.game.hud.toast('Оружие: ' + WEAPONS[k].name);
    this.render();
  }

  buyWeapon(k) {
    const w = WEAPONS[k];
    if (this.econ.spend(w.price)) {
      this.econ.ownedWeapons.push(k);
      this.game.selectWeapon(k);
      this.game.sound.buy();
      this.game.hud.toast('Куплено: ' + w.name);
      this.render();
    }
  }

  buyAmmo(k) {
    const w = WEAPONS[k];
    if (this.econ.spend(w.ammoPrice)) {
      this.econ.ammo[k] += w.ammoPack; this.econ.save();
      this.game.hud.toast(`+${w.ammoPack} патронов`);
      this.render();
    }
  }

  buyCar() {
    if (this.econ.spend(CAR.price)) {
      this.game.car.parkNear(this.game.player.position);
      this.game.hud.toast('Куплен ' + CAR.name + '! Нажмите F рядом с машиной');
      this.render();
    }
  }

  sellOne(k) {
    const t = this.econ.sell(k, this.econ.stock[k]);
    if (t > 0) { this.game.sound.sell(); this.game.hud.toast(`${ITEMS[k].name}: +${t}$`); this.render(); }
  }

  sellAll() {
    const t = this.econ.sellAll();
    if (t > 0) { this.game.sound.sell(); this.game.hud.toast('Продано на ' + t + '$'); this.render(); }
  }
}
