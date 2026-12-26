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
    await page.keyboard.down('KeyW'); await sleep(600); await page.keyboard.up('KeyW');
    const z = await page.evaluate(() => window.game.camera.position.z);
    check('ПК: WASD двигает игрока', z < 29.5, `z=${z.toFixed(2)}`);
    await page.mouse.down(); await sleep(900); await page.mouse.up();
    const ammo = await page.evaluate(() => window.game.econ.ammo.rifle);
    check('ПК: стрельба расходует патроны', ammo < 30, `патроны=${ammo}`);
    await page.keyboard.press('KeyB'); await sleep(300);
    check('ПК: магазин открывается (B)', await page.evaluate(() => window.game.state === 'shop'));
    await page.keyboard.press('KeyB'); await sleep(200);
    // магазин: все картинки должны загрузиться (раньше были битые пути)
    const broken = await page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')));
    check('ПК: картинки в магазине загружаются', broken.length === 0, broken.join(', '));
    // опасный зверь рядом → предупреждение
    await page.evaluate(() => {
      const g = window.game; const a = g.animals.list.find((x) => x.def.aggressive) || g.animals.list[0];
      a.def.aggressive = true; a.sprite.position.set(g.camera.position.x + 4, 1, g.camera.position.z - 4);
    });
    await sleep(300);
    check('ПК: предупреждение «Опасность» у медведя/кабана', await page.evaluate(() => !document.getElementById('danger').classList.contains('hidden')));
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
    await page.screenshot({ path: path.join(os.tmpdir(), 'hunt3d-phone.png') }).catch(() => {});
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
