// Все цифры баланса игры собраны здесь. Меняй игру — правь этот файл.

export const WORLD = {
  half: 200,          // половина размера карты (карта 400x400)
  treeCount: 240,
  animalMax: 26,
  ground: 0x4a7a3a,
  sky: 0x9fc6e8,
  fogNear: 70,
  fogFar: 300,
};

export const PLAYER = {
  speed: 9,
  run: 1.7,           // множитель при беге (Shift)
  eye: 1.7,
  maxHealth: 100,
  regen: 7,           // хп/сек когда в безопасности
  regenDelay: 4,      // секунд после урона до регена
  spawn: { x: 0, z: 30 },
};

// tex — ключ в карте текстур (см. Game._loadTextures)
export const ANIMALS = {
  rabbit: { key: 'rabbit', name: 'Заяц',    tex: 'rabbit', health: 1, value: 30,  speed: 8,   scale: 1.5, weight: 5, flee: 18, aggressive: false, contact: 0  },
  deer:   { key: 'deer',   name: 'Олень',    tex: 'deer',   health: 2, value: 120, speed: 5.5, scale: 2.7, weight: 3, flee: 14, aggressive: false, contact: 0  },
  boar:   { key: 'boar',   name: 'Кабан',    tex: 'boar',   health: 3, value: 180, speed: 6.5, scale: 2.4, weight: 2, flee: 12, aggressive: true,  contact: 14 },
  bear:   { key: 'bear',   name: 'Медведь',  tex: 'bear',   health: 5, value: 420, speed: 4,   scale: 3.5, weight: 1, flee: 10, aggressive: true,  contact: 22 },
};

export const WEAPONS = {
  rifle:   { key: 'rifle',   name: 'Винтовка', tex: 'rifle',   damage: 1, range: 150, fireRate: 0.42, spread: 0.012, pellets: 1, price: 0,    ammoPrice: 4,  ammoPack: 12, startAmmo: 30 },
  shotgun: { key: 'shotgun', name: 'Дробовик', tex: 'shotgun', damage: 1, range: 55,  fireRate: 0.85, spread: 0.09,  pellets: 7, price: 650,  ammoPrice: 7,  ammoPack: 10, startAmmo: 0  },
  sniper:  { key: 'sniper',  name: 'Снайпер',  tex: 'sniper',  damage: 5, range: 340, fireRate: 1.1,  spread: 0.0,   pellets: 1, price: 1700, ammoPrice: 18, ammoPack: 6,  startAmmo: 0  },
};

export const CAR = { name: 'Внедорожник', price: 2400, maxFwd: 32, maxRev: 11, accel: 36, turn: 1.9 };

export const SHOP_POS = { x: 0, z: -55 };
