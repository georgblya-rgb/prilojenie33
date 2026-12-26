import { WEAPONS, CAR } from '../data/config.js';

// Магазин: продажа добычи, покупка оружия, патронов и машины.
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
            <div class="subtitle">Продавайте добычу и покупайте снаряжение</div>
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
  }

  open() { this.overlay.classList.remove('hidden'); this.render(); }
  close() { this.overlay.classList.add('hidden'); }

  render() {
    const e = this.econ;
    this.overlay.querySelector('#smoney').textContent = Math.floor(e.money);

    // --- Продажа добычи ---
    let html = '<div class="shop-section">Продажа добычи</div>';
    const list = e.carcassList();
    let totalVal = 0;
    for (const c of list) totalVal += c.count * c.value;
    const any = list.some((c) => c.count > 0);
    if (!any) {
      html += '<div class="subtitle">Тушек нет. Сначала сходите на охоту!</div>';
    } else {
      html += '<div class="grid">';
      for (const c of list) {
        if (c.count === 0) continue;
        html += `<div class="card"><div class="cname">${c.name}</div><div class="cdesc">${c.count} шт. × ${c.value}$</div><button class="btn sell-one" data-k="${c.key}" style="width:100%">Продать (+${c.count * c.value}$)</button></div>`;
      }
      html += '</div>';
      html += `<div class="flex" style="margin-top:12px"><button class="btn" id="sellAll">Продать всё (+${totalVal}$)</button></div>`;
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

    const sb = this.body.querySelector('#sellAll');
    if (sb) sb.onclick = () => this.sellAll();
    this.body.querySelectorAll('.sell-one').forEach((b) => { b.onclick = () => this.sellOne(b.dataset.k); });
  }

  selectWeapon(k) {
    this.econ.currentWeapon = k; this.econ.save();
    this.game.weapon.setWeapon(k);
    this.game.hud.toast('Оружие: ' + WEAPONS[k].name);
    this.render();
  }

  buyWeapon(k) {
    const w = WEAPONS[k];
    if (this.econ.spend(w.price)) {
      this.econ.ownedWeapons.push(k);
      this.econ.currentWeapon = k; this.econ.save();
      this.game.weapon.setWeapon(k);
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
    const t = this.econ.sellCarcasses(k);
    if (t > 0) { this.game.sound.sell(); this.game.hud.toast('Продано на ' + t + '$'); this.render(); }
  }

  sellAll() {
    const t = this.econ.sellAllCarcasses();
    if (t > 0) { this.game.sound.sell(); this.game.hud.toast('Продано на ' + t + '$'); this.render(); }
  }
}
