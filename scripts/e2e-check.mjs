// Проверка игры в реальном Chromium: ПК (клавиатура/мышь) и телефон (касания).
// Запуск: npm run dev (в другом окне), затем `npm run check`.
// Нужен Chrome/Chromium: укажите путь переменной CHROME_PATH, например:
//   CHROME_PATH=/usr/bin/chromium npm run check
import puppeteer, { KnownDevices } from 'puppeteer-core';
import fs from 'fs';
import os from 'os';
import path from 'path';

const BASE = process.env.BASE_URL || 'http://localhost:5173/';
const CHROME = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((p) => fs.existsSync(p));
if (!CHROME) {
  console.error('Не найден Chrome/Chromium. Укажите CHROME_PATH=/путь/к/браузеру');
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures.push(name);
};

async function openPage(browser, device) {
  const page = await browser.newPage();
  if (device) await page.emulate(device);
  else await page.setViewport({ width: 1280, height: 720 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 60000 });
  await sleep(800);
  return { page, errors };
}

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

try {
  // ---------- ПК ----------
  {
    const { page, errors } = await openPage(browser, null);
    check('ПК: игра загружена', await page.evaluate(() => !!window.game));
    check('ПК: сенсорный режим выключен', await page.evaluate(() => window.game.touchMode === false));
    await page.click('#playBtn');
    await sleep(500);
    check('ПК: состояние playing', await page.evaluate(() => window.game.state === 'playing'));
    // проверяем движение по смещению, а не по времени: частота кадров в headless-браузере низкая
    const zs = await page.evaluate(() => window.game.camera.position.z);
    await page.keyboard.down('KeyW'); await sleep(1500); await page.keyboard.up('KeyW');
    const z = await page.evaluate(() => window.game.camera.position.z);
    check('ПК: WASD двигает игрока', zs - z > 0.3, `Δz=${(zs - z).toFixed(2)}`);
    await page.mouse.down(); await sleep(900); await page.mouse.up();
    const ammo = await page.evaluate(() => window.game.econ.ammo.rifle);
    check('ПК: стрельба расходует патроны', ammo < 30, `патроны=${ammo}`);
    await page.keyboard.press('KeyB');
    check('ПК: магазин открывается (B)', await page.waitForFunction(() => window.game.state === 'shop', { timeout: 5000 }).then(() => true, () => false));
    await page.keyboard.press('KeyB'); await sleep(200);
    // магазин: все картинки должны загрузиться (раньше были битые пути)
    const broken = await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')));
    check('ПК: картинки в магазине загружаются', broken.length === 0, broken.join(', '));
    check('Звери: у всех заданы координаты (нет NaN)', await page.evaluate(() => window.game.animals.list.every((x) => Number.isFinite(x.sprite.position.x) && Number.isFinite(x.sprite.position.z))));
    // опасность считается только в игре: закрываем магазин
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.game.state === 'playing', { timeout: 5000 }).catch(() => {});
    // опасный зверь рядом → предупреждение
    await page.evaluate(() => {
      // не меняем общую конфигурацию (def), только ставим реального агрессивного зверя рядом
      const g = window.game; const a = g.animals.list.find((x) => x.def.aggressive);
      if (a) a.sprite.position.set(g.camera.position.x + 4, 1, g.camera.position.z - 4);
    });
    // ждём условие (игровое время в headless идёт медленнее реального)
    // детерминированно: один шаг логики зверей и HUD, без ожидания кадров (звери убегают от игрока на ~10–12 м)
    const danger = await page.evaluate(() => {
      const g = window.game; g.animals.update(0.001, g.player.position, g.player); g.hud.update(g);
      return !document.getElementById('danger').classList.contains('hidden');
    });
    check('ПК: предупреждение «Опасность» у медведя/кабана', danger);
    const kill = await page.evaluate(() => {
      const g = window.game; const r = g.animals.list.find((x) => x.type === 'rabbit'); if (!r) return { ok: false };
      const m0 = g.econ.stock.meat; g.animals.kill(r); return { ok: true, gain: g.econ.stock.meat - m0 };
    });
    check('Добыча: убитый заяц даёт 1 мясо на склад', kill.ok && kill.gain === 1, JSON.stringify(kill));
    check('ПК: ошибок в консоли нет', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  // ---------- Телефон (альбомная ориентация) ----------
  {
    const { page, errors } = await openPage(browser, KnownDevices['Pixel 5 landscape']);
    check('Телефон: распознан сенсорный режим', await page.evaluate(() => window.game.touchMode === true));
    await page.tap('#playBtn');
    await sleep(600);
    check('Телефон: старт по касанию', await page.evaluate(() => window.game.state === 'playing'));
    const cdp = await page.createCDPSession();
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const [w, h] = await page.evaluate(() => [innerWidth, innerHeight]);
    await touch('touchStart', [{ x: 110, y: h - 120, id: 1 }]);
    await touch('touchMove', [{ x: 110, y: h - 170, id: 1 }]);
    await sleep(900);
    await touch('touchEnd', []);
    const z = await page.evaluate(() => window.game.camera.position.z);
    check('Телефон: джойстик двигает вперёд', z < 29.5, `z=${z.toFixed(2)}`);
    const yaw0 = await page.evaluate(() => window.game.player.yaw);
    await touch('touchStart', [{ x: w * 0.55, y: h * 0.4, id: 2 }]);
    for (let i = 1; i <= 6; i++) await touch('touchMove', [{ x: w * 0.55 + i * 20, y: h * 0.4, id: 2 }]);
    await touch('touchEnd', []);
    const yaw1 = await page.evaluate(() => window.game.player.yaw);
    check('Телефон: свайп поворачивает камеру', Math.abs(yaw1 - yaw0) > 0.1, `Δyaw=${(yaw1 - yaw0).toFixed(2)}`);
    const fire = await page.evaluate(() => { const r = document.querySelector('#tbFire').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const a0 = await page.evaluate(() => window.game.econ.ammo.rifle);
    await touch('touchStart', [{ x: fire[0], y: fire[1], id: 3 }]);
    await sleep(900);
    await touch('touchEnd', []);
    const a1 = await page.evaluate(() => window.game.econ.ammo.rifle);
    check('Телефон: кнопка «Огонь» стреляет', a1 < a0, `${a0} → ${a1}`);
    check('Телефон: без ошибок в консоли', errors.length === 0, errors.slice(0, 3).join(' | '));
    const vt = await page.evaluate(() => { const r = document.querySelector('#tbVillage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await touch('touchStart', [{ x: vt[0], y: vt[1], id: 5 }]);
    await touch('touchEnd', []);
    const vOpen = await page.waitForFunction(() => window.game.state === 'village', { timeout: 4000 }).then(() => true, () => false);
    check('Телефон: кнопка «Дом» открывает деревню', vOpen);
    await page.evaluate(() => window.game.closeVillage());
    await page.screenshot({ path: path.join(os.tmpdir(), 'hunt3d-phone.png') }).catch(() => {});
    await page.close();
  }

  // ---------- Машина: вождение и смерть за рулём ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    await page.evaluate(() => {
      const g = window.game;
      g.econ.hasCar = true;
      g.car.parkNear({ x: 0, z: 0 });
      g.car.group.position.set(0, 0, 7); // не в центре избушки (там препятствие) и в радиусе F от камеры
      g.camera.position.set(0, 1.7, 3);
    });
    await page.keyboard.press('KeyF');
    const seated = await page.waitForFunction(() => window.game.car.driving, { timeout: 5000 }).then(() => true, () => false);
    check('Машина: F сажает в машину', seated);
    const z0 = await page.evaluate(() => window.game.car.group.position.z);
    // headless-браузер медленный: dt ограничен, поэтому держим газ дольше (игровое время, не реальное)
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => window.game.car.speed > 3, { timeout: 8000, polling: 100 }).catch(() => {});
    await page.keyboard.up('KeyW');
    const z1 = await page.evaluate(() => window.game.car.group.position.z);
    const speed = await page.evaluate(() => window.game.car.speed);
    check('Машина: газ разгоняет машину (WASD)', speed > 3, `скорость=${speed.toFixed(1)}, Δz=${(z1 - z0).toFixed(1)}`);
    check('Машина: спидометр показывает скорость', await page.evaluate(() => !document.getElementById('speedo').classList.contains('hidden') && +document.getElementById('kmh').textContent > 0));
    check('Машина: кадры не ломаются (нет ошибок)', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.evaluate(() => { window.game.player.takeDamage(1000); });
    await sleep(500);
    const after = await page.evaluate(() => ({ driving: window.game.car.driving, hp: window.game.player.health }));
    check('Машина: смерть за рулём — выход из машины и респавн', !after.driving && after.hp > 0, JSON.stringify(after));
    check('Машина: без ошибок', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Деревня: постройка, сохранение ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    await page.evaluate(() => { window.game.econ.money = 5000; window.game.econ.save(); });
    await page.keyboard.press('KeyV');
    const opened = await page.waitForFunction(() => window.game.state === 'village', { timeout: 5000 }).then(() => true, () => false);
    check('Деревня: V открывает меню деревни', opened);
    await page.click('button[data-act="plot"][data-id="p1"]');
    const built = await page.waitForFunction(() => window.game.econ.village.p1 === 1, { timeout: 5000 }).then(() => true, () => false);
    const money = await page.evaluate(() => window.game.econ.money);
    check('Деревня: постройка дома списывает деньги', built && money === 4200, `деньги=${money}`);
    check('Деревня: дом появился в мире', await page.evaluate(() => !!window.game.world.plotObjs.p1.house));
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.game.state === 'playing', { timeout: 5000 }).catch(() => {});
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(1000);
    check('Деревня: дом сохраняется после перезагрузки', await page.evaluate(() => window.game.econ.village.p1 === 1 && !!window.game.world.plotObjs.p1.house));
    check('Деревня: без ошибок', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Этап 2: склад, лес, завод, миграция, продажа ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    // подбор лесной добычи
    const before = await page.evaluate(() => window.game.econ.used());
    await page.evaluate(() => {
      const g = window.game; const it = g.forage.items[0];
      it.sprite.position.set(g.camera.position.x + 0.4, 0.65, g.camera.position.z);
    });
    const picked = await page.waitForFunction((b) => window.game.econ.used() > b, { timeout: 5000 }, before).then(() => true, () => false);
    check('Лес: подбор соли/ягод/грибов/мёда при проходе рядом', picked);
    // завод: постройка, запуск рецепта, готовый продукт на складе
    await page.evaluate(() => {
      const g = window.game; g.econ.money = 5000; g.econ.save();
      g.econ.buildWorkshop(); g.world.setWorkshop(true);
      g.econ.stock.meat = 5; g.econ.stock.salt = 2; g.econ.save();
    });
    const started = await page.evaluate(() => window.game.workshop.start('sausage'));
    const stk = await page.evaluate(() => ({ meat: window.game.econ.stock.meat, salt: window.game.econ.stock.salt }));
    check('Завод: рецепт запускается и списывает ингредиенты', started.ok && stk.meat === 3 && stk.salt === 1, JSON.stringify(started) + ' ' + JSON.stringify(stk));
    await page.evaluate(() => { window.game.econ.job.left = 0.01; });
    const cooked = await page.waitForFunction(() => window.game.econ.stock.sausage === 2 && window.game.econ.job === null, { timeout: 8000 }).then(() => true, () => false);
    check('Завод: готовая колбаса попадает на склад', cooked);
    // продажа мяса в магазине
    await page.evaluate(() => { window.game.econ.stock.meat = 3; window.game.econ.save(); });
    const m0 = await page.evaluate(() => window.game.econ.money);
    await page.keyboard.press('KeyB');
    await page.waitForFunction(() => window.game.state === 'shop', { timeout: 5000 }).catch(() => {});
    await page.click('button[data-sell="meat"]');
    const m1 = await page.evaluate(() => window.game.econ.money);
    check('Магазин: продажа мяса со склада', m1 - m0 === 90, `+${m1 - m0}$`);
    await page.evaluate(() => window.game.closeShop());
    check('Этап 2: без ошибок', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Миграция: старые тушки становятся мясом ----------
  {
    const { page, errors } = await openPage(browser, null);
    const migSave = JSON.stringify({ money: 100, carcasses: { deer: 2, rabbit: 1 }, ammo: { rifle: 5 } });
    await page.evaluateOnNewDocument((data) => { if (!sessionStorage.getItem('inj')) { localStorage.setItem('hunt3d_save_v1', data); sessionStorage.setItem('inj', '1'); } }, migSave);
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(800);
    const meat = await page.evaluate(() => window.game.econ.stock.meat);
    check('Миграция: тушки старого сохранения → мясо (2 оленя + заяц = 9)', meat === 9, `мясо=${meat}`);
    check('Миграция: сохранение переписано в формате v3', await page.evaluate(() => JSON.parse(localStorage.getItem('hunt3d_save_v1')).v === 3));
    check('Миграция: без ошибок', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Этап 3: рабочие, зарплата, офлайн ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    await page.evaluate(() => {
      const g = window.game; g.econ.money = 5000;
      g.econ.buildOrUpgrade('p1'); g.world.setPlotLevel('p1', 1);      // 1 место
      g.econ.buildOrUpgrade('p2'); g.econ.buildOrUpgrade('p2'); g.world.setPlotLevel('p2', 2); // +2 места
      g.econ.save();
    });
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.game.state === 'village', { timeout: 5000 }).catch(() => {});
    await page.click('button[data-act="hire"][data-id="hunter"]');
    const hired = await page.waitForFunction(() => window.game.econ.workers.hunter === 1, { timeout: 5000 }).then(() => true, () => false);
    check('Рабочие: найм охотника через меню деревни', hired);
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.game.state === 'playing', { timeout: 5000 }).catch(() => {});
    // охотник приносит мясо (игровое время 45 с)
    const r1 = await page.evaluate(() => {
      const g = window.game; const m0 = g.econ.stock.meat; g.workforce.update(45); return g.econ.stock.meat - m0;
    });
    check('Охотник: каждые 45 сек приносит 1 мясо', r1 === 1, `+${r1}`);
    // зарплата раз в день (300 с)
    const r2 = await page.evaluate(() => {
      const g = window.game; const m0 = g.econ.money; g.workforce.update(300); return g.econ.money - m0;
    });
    check('Зарплата: раз в игровой день списывается', r2 === -60, `${r2}$`);
    // нет денег на зарплату — рабочие стоят
    const r3 = await page.evaluate(() => {
      const g = window.game; g.econ.money = 0; g.workforce.update(300);
      const m0 = g.econ.stock.meat; g.workforce.update(40);
      return { unpaid: g.workforce.unpaid, meatDelta: g.econ.stock.meat - m0 };
    });
    check('Зарплата: без денег рабочие стоят', r3.unpaid && r3.meatDelta === 0, JSON.stringify(r3));
    // мясник запускает рецепт сам
    await page.evaluate(() => {
      const g = window.game; g.econ.money = 5000; g.econ.hire('butcher'); g.econ.hire('seller');
      g.workforce.update(300); // день с оплатой снимает простой
      g.econ.workshop = true; g.world.setWorkshop(true);
      g.econ.stock.meat = 5; g.econ.stock.salt = 2; g.econ.save();
      g.workforce.update(1);
    });
    const butcher = await page.evaluate(() => window.game.econ.job && window.game.econ.job.key);
    check('Мясник: сам запускает выбранный рецепт', butcher === 'sausage', String(butcher));
    // продавец продаёт готовые товары
    const sold = await page.evaluate(() => {
      const g = window.game; g.econ.stock.sausage = 4; const m0 = g.econ.money; g.workforce.update(30); return g.econ.money - m0;
    });
    check('Продавец: раз в 30 сек продаёт готовые товары', sold === 4 * 75, `+${sold}$`);
    const full = await page.evaluate(() => {
      const g = window.game; g.workforce.unpaid = false; g.workforce.fullCooldown = 0; g.workforce.timers.hunter = 0;
      g.econ.stock.meat = g.econ.capacity() - g.econ.used() + g.econ.stock.meat; // склад полон
      g.econ.stock.meat = g.econ.capacity() - 0; g.workforce.update(45);
      return g.workforce.fullCooldown;
    });
    check('Склад полон: охотник предупреждает игрока', full > 0, `cooldown=${full}`);
    // в меню деревни экономика тоже идёт (охотник приносит мясо, пока игрок смотрит)
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.game.state === 'village', { timeout: 5000 }).catch(() => {});
    const inMenu = await page.evaluate(() => {
      const g = window.game; g.econ.stock.meat = 0; g.workforce.unpaid = false; g.workforce.timers.hunter = 44.99; return g.state;
    });
    await sleep(800);
    const menuMeat = await page.evaluate(() => window.game.econ.stock.meat);
    check('Рабочие: охотник работает, когда открыта деревня', inMenu === 'village' && menuMeat >= 1, `state=${inMenu}, мясо=${menuMeat}`);
    await page.keyboard.press('KeyV');
    await page.waitForFunction(() => window.game.state === 'playing', { timeout: 5000 }).catch(() => {});
    check('Этап 3: без ошибок', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Офлайн: время без игры ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    // сохранение «10 минут назад» с одним охотником и домом на 1 место
    const offSave = JSON.stringify({ money: 5000, village: { p1: 1 }, workers: { hunter: 1, butcher: 0, seller: 0 }, dayClock: 0, savedAt: Date.now() - 10 * 60 * 1000, v: 3 });
    await page.evaluate(() => sessionStorage.clear());
    await page.evaluateOnNewDocument((data) => { if (!sessionStorage.getItem('inj')) { localStorage.setItem('hunt3d_save_v1', data); sessionStorage.setItem('inj', '1'); } }, offSave);
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('#playBtn', { visible: true, timeout: 8000 });
    await page.click('#playBtn'); await sleep(300);
    const toast = await page.waitForFunction(() => [...document.querySelectorAll('.toast-item')].some((t) => t.textContent.includes('Пока вас не было')), { timeout: 8000 }).then(() => true, () => false);
    check('Офлайн: при возврате показывается итог за время отсутствия', toast);
    const meat = await page.evaluate(() => window.game.econ.stock.meat);
    check('Офлайн: охотник принёс мясо за 10 минут (склад ограничен)', meat > 0, `мясо=${meat}`);
    check('Офлайн: без ошибок', errors.length === 0, errors.slice(0, 2).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Android-мост: сворачивание и качество графики ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.click('#playBtn'); await sleep(300);
    const bg = await page.evaluate(() => {
      const g = window.game; g.econ.money = 1234; g.onBackground();
      return { state: g.state, saved: JSON.parse(localStorage.getItem('hunt3d_save_v1') || '{}').money };
    });
    check('Сворачивание: игра на паузе и прогресс сохранён', bg.state === 'paused' && bg.saved === 1234, JSON.stringify(bg));
    await page.evaluate(() => { window.game.resume(); });
    const q = await page.evaluate(() => {
      const g = window.game; const a = g.quality.mode; const l1 = g.quality.cycle(); const m2 = g.quality.mode;
      return { a, m2, l1, far: g.camera.far, pr: g.renderer.getPixelRatio() };
    });
    check('Качество: кнопка переключает режим и применяет дальность камеры', q.m2 !== q.a && q.far >= 300, JSON.stringify(q));
    check('Android-мост: в браузере не активен (без ошибок)', errors.length === 0, errors.slice(0, 2).join(' | '));
    // beforeunload при закрытии перезапишет сохранение — поэтому сбрасываем деньги до очистки
    await page.evaluate(() => { window.game.econ.money = 0; window.game.econ.save(); });
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Повреждённое сохранение не ломает запуск ----------
  {
    const { page, errors } = await openPage(browser, null);
    await page.evaluate(() => localStorage.setItem('hunt3d_save_v1', '{"money":"abc","ownedWeapons":"x","ammo":null,"carcasses":[1,2]}'));
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(600);
    const ok = await page.evaluate(() => window.game && window.game.econ.ownedWeapons.includes('rifle') && window.game.econ.money === 0);
    check('Сохранение: повреждённые данные → игра стартует с безопасными значениями', ok);
    check('Сохранение: без ошибок', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.evaluate(() => localStorage.clear());
    await page.close();
  }

  // ---------- Телефон (портрет, узкий экран) ----------
  {
    const { page, errors } = await openPage(browser, KnownDevices['iPhone 13']);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
    check('Телефон (портрет): нет горизонтальной прокрутки', !overflow);
    check('Телефон (портрет): без ошибок в консоли', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) {
  failures.push('exception: ' + e.message);
  console.error(e);
} finally {
  await browser.close();
}

console.log(failures.length ? `\nПроверки не пройдены: ${failures.length}` : '\nВсе проверки пройдены.');
process.exit(failures.length ? 1 : 0);
