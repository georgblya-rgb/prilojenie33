# Карта проекта (Project Map)

Структура файлов и кто за что отвечает. Используй как навигатор по коду.
Дизайн игры — в `PLAN.md`, журнал улучшений — в `IMPROVEMENTS.md`.

```
prilojenie33/
├─ PLAN.md                  # Дизайн-документ: механики, баланс, управление
├─ ARCHITECTURE.md          # Этот файл: карта проекта
├─ IMPROVEMENTS.md          # Журнал 5 циклов улучшений (проверка → план → правки)
├─ package.json             # Зависимости (three, vite; electron — опционально) и скрипты
├─ vite.config.js           # Vite: base './', host true, allowedHosts для превью
├─ index.html               # Точка входа браузера (<div id="app">, favicon)
├─ scripts/
│   └─ keyout.cjs           # Одноразово: прозрачный фон у AI-картинок (RGBA)
├─ electron/
│   └─ main.js              # Обёртка Electron: мини-сервер на dist/ + окно
├─ public/assets/           # Сгенерированная графика (AI), копируется в dist/
│   ├─ animals/  deer.png boar.png rabbit.png bear.png
│   ├─ weapons/  rifle.png shotgun.png sniper.png
│   └─ env/      car.png tree.png cabin.png
└─ src/
    ├─ main.js              # Вход: создаёт Game (window.game для отладки)
    ├─ styles.css           # Стили HUD, меню, магазина, подсказок, вспышки урона
    ├─ data/
    │   └─ config.js        # ВСЕ числа баланса: мир, игрок, животные, оружие, машина
    ├─ core/                # Игровая логика (без DOM-вёрстки)
    │   ├─ Game.js          # Оркестратор: состояния (menu/playing/paused/shop), цикл кадра
    │   ├─ Input.js         # Клавиатура (нажата/удержана) и ЛКМ (для автоогня)
    │   ├─ Sound.js         # Звуки через WebAudio: выстрел, попадание, продажа, урон
    │   ├─ util.js          # clamp, rand, взвешенный выбор
    │   ├─ Player.js        # Камера от 1-го лица, свой обзор мышью, ходьба, здоровье
    │   ├─ World.js         # Земля, небо, свет, деревья и избушка; список препятствий и collideCircle
    │   ├─ Animal.js        # Одно животное: спрайт-биллборд + ИИ (блуждание/бегство)
    │   ├─ AnimalManager.js # Спавн, обновление, урон и добыча животных, урон игроку
    │   ├─ Weapon.js        # Вид-модель оружия, выстрел (рейкаст + разброс), патроны
    │   ├─ Car.js           # Машина: 3D-модель, вождение, вход/выход (F)
    │   └─ Economy.js       # Деньги, оружие, патроны, тушки, машина; сохранение в localStorage
    └─ ui/
        ├─ hud.js           # ХУД: здоровье, деньги, патроны, миникарта, подсказки, справка (H)
        ├─ shopUI.js        # Магазин (B): продажа по видам/всё, оружие, патроны, машина
        └─ menus.js         # Стартовое меню и пауза (Esc)
```

## Поток данных
```
main.js
  └─ Game  (renderer, scene, camera; state: menu → playing ⇄ paused / shop)
       ├─ Input       → клавиши и ЛКМ, читаются каждый кадр
       ├─ World       → ландшафт; obstacles (стволы, избушка) → collideCircle
       ├─ Player      → камера + ходьба (Input) + столкновения (World); frozen в машине
       ├─ Car         → вождение (Input), камера за машиной, столкновения (World)
       ├─ AnimalManager → Animal.update, урон игроку, добыча → Economy.carcasses
       ├─ Weapon      → рейкаст по мешам животных (AnimalManager), патроны (Economy), Sound, HUD-хитмаркер
       ├─ Economy     → единственный источник правды: деньги/оружие/патроны/тушки/машина
       ├─ Sound       → WebAudio-эффекты (вызывают Weapon, AnimalManager, ShopUI, Game)
       └─ UI          → Hud (каждый кадр), ShopUI (по событиям), Menus (меню/пауза)
```

## Как запустить
- Браузер (превью): `npm install` → `npm run dev` → открыть http://localhost:5173.
- Сборка: `npm run build` (в `dist/`), проверка: `npx vite preview`.
- Десктоп-приложение: `npm run build` → `npm run electron` (Electron ставится отдельно, см. package.json).

## Правила для правок
- Менять баланс/цены/скорости → только `src/data/config.js`.
- Добавить животное → `config.js` (ANIMALS) + картинка в `public/assets/animals/` + загрузка в `Game._loadTextures`.
- Добавить оружие → `config.js` (WEAPONS) + картинка в `public/assets/weapons/` + загрузка в `Game._loadTextures` + `WEAPON_ORDER` в `Game.js` для клавиш 1–3.
- Обзор мышью и захват курсора → `Player.js` (не возвращать PointerLockControls: скачки сдвига крутили камеру).
- Звуки → `Sound.js` (новый звук = новый метод, вызов из нужного модуля).
