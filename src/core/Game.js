import * as THREE from 'three';
import { PLAYER, PLOTS } from '../data/config.js';
import { Workshop } from './Workshop.js';
import { ForageManager } from './Forage.js';
import { Workforce, simulateOffline } from './Workforce.js';
import { Quality } from './Quality.js';
import { Input } from './Input.js';
import { Sound } from './Sound.js';
import { TouchUI, isTouchDevice } from './Touch.js';
import { Economy } from './Economy.js';
import { World } from './World.js';
import { Player } from './Player.js';
import { AnimalManager } from './AnimalManager.js';
import { Weapon } from './Weapon.js';
import { Car } from './Car.js';
import { Hud } from '../ui/hud.js';
import { ShopUI } from '../ui/shopUI.js';
import { Menus } from '../ui/menus.js';
import { VillageUI } from '../ui/villageUI.js';

const SAVE_KEY = 'hunt3d_save_v1';
const WEAPON_ORDER = ['rifle', 'shotgun', 'sniper'];

// Главный оркестратор: создаёт все системы, ведёт состояние и игровой цикл.
// Состояния: menu → playing ⇄ paused / shop.
export class Game {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.touchMode = isTouchDevice();
    if (this.touchMode) document.body.classList.add('touch');
    this.renderer.setSize(innerWidth, innerHeight);
    document.getElementById('app').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 1000);
    this.clock = new THREE.Clock();
    // плотность пикселей и дальность прорисовки — по настройке качества (см. Quality.js)
    this.quality = new Quality(this);

    this.state = 'menu';
    this.input = new Input();
    this.econ = new Economy();
    this.sound = new Sound();
    this.loader = new THREE.TextureLoader();
    this.textures = {};

    addEventListener('resize', () => this._resize());
    // сворачиваем/переключаем вкладку — ставим игру на паузу (не копим время и батарею)
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pauseGame(); });
    this.renderer.domElement.addEventListener('click', () => {
      if (this.state === 'playing' && !this.player.isLocked) this.player.lock();
    });

    this._init().catch((e) => {
      console.error(e);
      document.getElementById('app').insertAdjacentHTML('beforeend',
        '<div class="fatal">Не удалось загрузить картинки игры. Проверьте, что папка public/assets на месте.</div>');
    });
  }

  async _init() {
    await this._loadTextures();
    this.scene.add(this.camera);

    // на телефоне меньше деревьев — меньше нагрузка на GPU
    this.world = new World(this.scene, this.textures, this.touchMode ? 110 : undefined, PLOTS);
    this.player = new Player(this.camera, this.renderer.domElement, this.world, this.touchMode);
    this.touch = this.touchMode ? new TouchUI(this) : null;
    this.player.onLockChange = (locked) => this._onLockChange(locked);
    this.hud = new Hud(this);
    this.animals = new AnimalManager(this.scene, this.textures, this.world, this.econ, this.hud);
    this.weapon = new Weapon(this.camera, this.scene, this.animals, this.econ, this.hud, this.textures);
    this.weapon.sound = this.sound;
    this.animals.sound = this.sound;
    this.car = new Car(this.scene, this.textures, this.econ, this.player);
    this.shopUI = new ShopUI(this);
    this.menus = new Menus(this);
    this.villageUI = new VillageUI(this);
    for (const p of PLOTS) this.world.setPlotLevel(p.id, this.econ.village[p.id] || 0);
    this.world.setWorkshop(this.econ.workshop);
    this.workshop = new Workshop(this.econ);
    this.forage = new ForageManager(this.scene, this.econ, this.world);
    this.forage.spawnInitial();
    this.workforce = new Workforce(this.econ, this.workshop);
    this.workforce.onEvent = (msg) => this.hud.toast(msg);
    // сколько времени игры не было: рабочие и завод работали без нас
    const away = (Date.now() - this.econ.savedAt) / 1000;
    if (away > 5 && this.econ.hiredCount() + (this.econ.job ? 1 : 0) > 0) {
      const off = simulateOffline(this.econ, this.workshop, this.workforce, away);
      const mins = Math.round(off.seconds / 60);
      // итог показываем при старте игры, а не во время загрузки меню
      this.offlineReport = `Пока вас не было (${mins} мин): мяса ${off.meat >= 0 ? '+' : ''}${off.meat}, денег ${off.money >= 0 ? '+' : ''}${off.money}$${off.unpaid ? ', зарплату не заплатили' : ''}`;
    }
    // автосохранение раз в 10 секунд и при закрытии страницы — чтобы «офлайн» считался точно
    setInterval(() => this.econ.save(), 10000);
    addEventListener('beforeunload', () => this.econ.save());

    this.animals.spawnInitial();
    this._animate();
  }

  _loadTextures() {
    const specs = {
      deer: 'animals/deer.png', boar: 'animals/boar.png', rabbit: 'animals/rabbit.png', bear: 'animals/bear.png',
      rifle: 'weapons/rifle.png', shotgun: 'weapons/shotgun.png', sniper: 'weapons/sniper.png',
      car: 'env/car.png', tree: 'env/tree.png', cabin: 'env/cabin.png',
    };
    return Promise.all(Object.entries(specs).map(([k, v]) => new Promise((res, rej) => {
      this.loader.load('assets/' + v, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res([k, t]); }, undefined, rej);
    }))).then((arr) => { arr.forEach(([k, t]) => { this.textures[k] = t; }); });
  }

  // --- переходы между состояниями ---
  startGame() {
    this.menus.hideStart(); this.state = 'playing'; this.player.lock();
    if (this.offlineReport) { this.hud.toast(this.offlineReport, 6000); this.offlineReport = null; }
    if (this.touchMode) document.documentElement.requestFullscreen?.().catch(() => {});
  }
  // пауза кнопкой на телефоне (на ПК пауза — это Esc через pointer lock)
  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.econ.save();
    this.menus.showPause();
  }
  // приложение свёрнуто (Android): закрываем окна, ставим паузу, глушим звук, сохраняем прогресс
  onBackground() {
    if (this.state === 'shop') this.closeShop();
    else if (this.state === 'village') this.closeVillage();
    this.pauseGame();
    this.sound.suspend();
    this.econ.save();
  }
  cycleQuality() {
    this.menus.refreshQuality(this.quality.cycle());
  }
  resume() {
    this.menus.hidePause(); this.state = 'playing'; this.player.lock();
    if (this.touchMode) document.documentElement.requestFullscreen?.().catch(() => {});
  }
  openShop() {
    if (this.state !== 'playing') return;
    this.state = 'shop';
    this.player.unlock();
    this.shopUI.open();
  }
  closeShop() {
    this.shopUI.close();
    this.state = 'playing';
    this.player.lock(); // может быть отклонён браузером — тогда подсказка «кликните»
  }
  // деревня: меню открывается только когда игрок ходит (состояние playing)
  openVillage() {
    if (this.state !== 'playing') return;
    this.state = 'village';
    this.player.unlock();
    this.villageUI.open();
  }
  closeVillage() {
    this.villageUI.close();
    this.state = 'playing';
    this.player.lock();
  }

  toggleSound() {
    this.sound.setEnabled(!this.sound.enabled);
    this.menus.refreshSound();
    this.hud.toast(this.sound.enabled ? 'Звук включён' : 'Звук выключен');
  }
  resetSave() { localStorage.removeItem(SAVE_KEY); location.reload(); }

  _onLockChange(locked) {
    if (!locked && this.state === 'playing') { this.state = 'paused'; this.menus.showPause(); }
    this.hud.setLockHint(this.state === 'playing' && !locked);
  }

  toggleCar() {
    if (this.car.driving) {
      this.car.exit();
      this.weapon.viewModel.visible = true;
    } else if (this.econ.hasCar && this.player.position.distanceTo(this.car.group.position) < 5) {
      this.car.enter();
      this.weapon.viewModel.visible = false;
    }
  }

  // выбрать оружие по номеру слота (1..3), только купленное
  selectWeapon(k) {
    if (!this.econ.ownedWeapons.includes(k)) return;
    this.econ.currentWeapon = k; this.econ.save(); this.weapon.setWeapon(k);
  }

  // кнопка «Оружие» на телефоне: перебирает купленное по кругу
  cycleWeapon() {
    const owned = WEAPON_ORDER.filter((k) => this.econ.ownedWeapons.includes(k));
    const i = owned.indexOf(this.econ.currentWeapon);
    this.selectWeapon(owned[(i + 1) % owned.length]);
  }

  _switchWeapon() {
    for (let i = 0; i < WEAPON_ORDER.length; i++) {
      if (this.input.wasPressed('Digit' + (i + 1))) this.selectWeapon(WEAPON_ORDER[i]);
    }
  }

  // звук боли не чаще раза в 0.6 с, пока игрок в зоне атаки
  _hurtSound(dt) {
    this._hurtCd = Math.max(0, (this._hurtCd || 0) - dt);
    if (this.player.lastDamage > performance.now() / 1000 - 0.05 && this._hurtCd === 0) {
      this.sound.hurt(); this._hurtCd = 0.6;
    }
  }

  _resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.quality.tick();

    if (this.state === 'shop') {
      if (this.input.wasPressed('KeyB') || this.input.wasPressed('Tab') || this.input.wasPressed('Escape')) this.closeShop();
    } else if (this.state === 'village') {
      if (this.input.wasPressed('KeyV') || this.input.wasPressed('Escape')) this.closeVillage();
    } else if (this.state === 'playing') {
      this._switchWeapon();
      if (this.input.wasPressed('KeyV')) this.openVillage();
      if (this.car.driving) this.car.update(dt, this.input, this.world);
      else this.player.update(dt, this.input, this.world);
      this.animals.update(dt, this.player.position, this.player);
      // лесная добыча: подбор при проходе рядом
      const f = this.forage.update(dt, this.player.position);
      for (const g of f.got) this.hud.toast(`+${g.amount} ${g.name.toLowerCase()}`);
      if (f.full && this.forage.warnCd <= 0) { this.hud.toast('Склад полон'); this.forage.warnCd = 3; }
      this._hurtSound(dt);
      this.weapon.update(dt);

      // автоогонь: пока ЛКМ зажата и курсор захвачен, и не в машине
      if ((this.input.mouseHeld || this.input.fireBtn) && this.player.isLocked && !this.car.driving) this.weapon.tryFire();
      if (this.input.wasPressed('KeyB') || this.input.wasPressed('Tab')) this.openShop();
      if (this.input.wasPressed('KeyF')) this.toggleCar();
      if (this.input.wasPressed('KeyH')) this.hud.toggleHelp();
      if (this.input.wasPressed('KeyM')) this.toggleSound();

      this.hud.vignette(performance.now() / 1000 - this.player.lastDamage < 0.35);
      if (this.player.health <= 0) {
        // погиб за рулём: сначала выходим из машины, иначе она вернёт камеру на себя
        if (this.car.driving) this.car.exit();
        this.player.health = PLAYER.maxHealth;
        this.player.camera.position.set(PLAYER.spawn.x, PLAYER.eye, PLAYER.spawn.z);
        this.hud.toast('Вы погибли — возрождение в лагере');
      }
      this.hud.update(this);
    }

    // рабочие и завод идут и в меню (деревня, магазин), но не на паузе
    if (this.state === 'playing' || this.state === 'shop' || this.state === 'village') {
      this.workforce.update(dt);
      const done = this.workshop.update(dt);
      if (done) { this.hud.toast(`Готово: ${done.name} ×${done.count}`); this.sound.buy(); }
      if (this.workshop.blocked && this.villageUI.overlay && !this.villageUI.overlay.classList.contains('hidden')) this.villageUI.render();
    }

    this.touch?.setActive(this.state === 'playing');
    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  }
}
