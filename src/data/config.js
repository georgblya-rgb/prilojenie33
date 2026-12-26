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

// ===== Деревня (этап 1) =====
// Участки расположены по кругу вокруг избушки-магазина.
export const VILLAGE = { center: { x: 0, z: -55 }, radius: 17, plotCount: 6 };

export const PLOTS = Array.from({ length: VILLAGE.plotCount }, (_, i) => {
  const a = (i / VILLAGE.plotCount) * Math.PI * 2 + Math.PI / 2;
  return {
    id: 'p' + (i + 1),
    name: 'Участок ' + (i + 1),
    x: +(VILLAGE.center.x + Math.cos(a) * VILLAGE.radius).toFixed(2),
    z: +(VILLAGE.center.z + Math.sin(a) * VILLAGE.radius).toFixed(2),
  };
});

// Индекс = уровень дома. [0] — участок пуст.
export const HOUSES = [
  null,
  { name: 'Лачуга', price: 800, slots: 1, color: 0x8a6a46 },
  { name: 'Изба',   price: 1500, slots: 2, color: 0xa88a5a },
  { name: 'Дом',    price: 3000, slots: 3, color: 0xc9b07a },
];
export const MAX_HOUSE_LEVEL = HOUSES.length - 1;

// ===== Склад, завод, продукты (этап 2) =====
// Продукты на складе. price — цена продажи за единицу в магазине.
export const ITEMS = {
  meat:      { name: 'Мясо',             price: 30 },
  salt:      { name: 'Соль',             price: 10 },
  berries:   { name: 'Ягоды',            price: 8 },
  mushrooms: { name: 'Грибы',            price: 14 },
  honey:     { name: 'Мёд',              price: 40 },
  sausage:   { name: 'Колбаса',          price: 75 },
  smoked:    { name: 'Копчёности',       price: 110 },
  dried:     { name: 'Сыровяленое мясо', price: 130 },
};

// Сколько мяса даёт добыча каждого животного.
export const MEAT_YIELD = { rabbit: 1, deer: 4, boar: 6, bear: 14 };

// Склад: вместимость (единиц всех продуктов вместе). Улучшения за деньги.
export const WAREHOUSE = { base: 20, add: 10, maxLevel: 3, costs: [400, 800, 1200] };

// Завод: покупается один раз, стоит на отдельной площадке рядом с деревней.
export const WORKSHOP = { price: 1800, pos: { x: -14, z: -84 } };

// Рецепты: in — что списывается со склада, time — секунд на один цикл, yield — сколько получаем.
export const RECIPES = {
  sausage: { name: 'Колбаса',          in: { meat: 2, salt: 1 }, time: 20, yield: 2 },
  smoked:  { name: 'Копчёности',       in: { meat: 3, salt: 2 }, time: 30, yield: 2 },
  dried:   { name: 'Сыровяленое мясо', in: { meat: 2, salt: 2 }, time: 45, yield: 2 },
};

// Лесная добыча: подбирается при проходе рядом. weight — частота появления.
export const FORAGE = {
  salt:      { name: 'Соль',    amount: 2, weight: 4, color: '#e8e8ff' },
  berries:   { name: 'Ягоды',   amount: 3, weight: 3, color: '#d24b6b' },
  mushrooms: { name: 'Грибы',   amount: 2, weight: 2, color: '#c9a27a' },
  honey:     { name: 'Мёд',     amount: 1, weight: 1, color: '#f2b632' },
};
export const FORAGE_COUNT = 30;
export const FORAGE_PICK_RADIUS = 1.8;

// ===== Рабочие и время (этап 3) =====
// Игровой день = 5 минут реального времени. Зарплата выплачивается раз в день.
export const DAY_SECONDS = 300;
export const OFFLINE_MAX_SECONDS = 2 * 60 * 60; // при возврате учитываем не больше 2 часов

// hire — разовая цена найма; wage — зарплата за день; interval — секунд между действиями.
export const WORKERS = {
  hunter:  { name: 'Охотник',  hire: 350, wage: 60, interval: 45, amount: 1, desc: 'каждые 45 сек приносит 1 мясо на склад' },
  butcher: { name: 'Мясник',   hire: 500, wage: 90, desc: 'сам запускает выбранный рецепт на заводе, когда хватает ингредиентов' },
  seller:  { name: 'Продавец', hire: 400, wage: 70, interval: 30, desc: 'каждые 30 сек продаёт готовые товары по цене магазина' },
};
export const PROCESSED = ['sausage', 'smoked', 'dried', 'honey'];

// ===== Качество графики (Android/телефон: цель — стабильные 60 FPS) =====
// pixelRatio — плотность пикселей (главный расход на телефоне),
// farPlane — дальность прорисовки камеры (не меньше WORLD.fogFar, иначе видно обрыв).
export const QUALITY = {
  low:    { label: 'Низкое',  pixelRatio: 1,   farPlane: 320 },
  medium: { label: 'Среднее', pixelRatio: 1.5, farPlane: 360 },
  high:   { label: 'Высокое', pixelRatio: 2,   farPlane: 1000 },
};
export const QUALITY_AUTO_FPS = 50;      // ниже этого FPS в авто-режиме качество снижается
export const QUALITY_AUTO_SECONDS = 3;   // сколько секунд подряд FPS должен быть ниже
