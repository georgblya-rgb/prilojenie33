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
│   ├─ e2e-check.mjs        # Проверка в Chromium: ПК, телефон, магазин, сохранение (npm run check)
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
    │   ├─ Input.js         # Клавиатура, ЛКМ (автоогонь), кнопка огня и ось джойстика с телефона
    │   ├─ Touch.js         # Сенсорное управление: джойстик, свайп-обзор, кнопки (только на телефоне)
    │   ├─ Sound.js         # Звуки через WebAudio: выстрел, попадание, продажа, урон
    │   ├─ util.js          # clamp, rand, взвешенный выбор
    │   ├─ Player.js        # Камера от 1-го лица, обзор (мышь/свайп), ходьба, здоровье; touch = без pointer lock
    │   ├─ World.js         # Земля, небо, свет, деревья и избушка; список препятствий и collideCircle
    │   ├─ Animal.js        # Одно животное: спрайт-биллборд + ИИ (блуждание/бегство)
    │   ├─ AnimalManager.js # Спавн, обновление, урон и добыча животных, урон игроку
    │   ├─ Weapon.js        # Вид-модель оружия, выстрел (рейкаст + разброс), патроны
    │   ├─ Car.js           # Машина: 3D-модель, вождение, вход/выход (F)
    │   └─ Economy.js       # Деньги, оружие, патроны, тушки, машина; сохранение в localStorage
    └─ ui/
        ├─ hud.js           # ХУД: здоровье, деньги, патроны, миникарта, подсказки, справка (H), «Опасность»
        ├─ shopUI.js        # Магазин (B): продажа по видам/всё, оружие, патроны, машина
        └─ menus.js         # Стартовое меню и пауза (Esc), кнопка звука
```

## Этапы 2–3: склад, завод, рабочие

| Файл | Что внутри |
|---|---|
| `src/data/config.js` | `ITEMS` (цены продуктов), `MEAT_YIELD` (мясо с тушки), `WAREHOUSE`, `WORKSHOP`, `RECIPES`, `FORAGE`, `WORKERS` (найм, зарплата, интервалы), `DAY_SECONDS` (день = 5 мин), `OFFLINE_MAX_SECONDS` |
| `src/core/Economy.js` | склад (`stock`, `add/take/sell`), `workers`, `autoRecipe`, `dayClock`, `savedAt`; сохранение `v: 3` с миграцией тушек в мясо |
| `src/core/Workshop.js` | завод: `start(key)`, `update(dt)`, блокировка при полном складе |
| `src/core/Forage.js` | лесная добыча: соль, ягоды, грибы, мёд |
| `src/core/Workforce.js` | рабочие: охотник (мясо), мясник (запуск рецепта), продавец (продажа); зарплата раз в день; `simulateOffline` при возврате |
| `src/ui/villageUI.js` | меню деревни: дома, склад, завод, рабочие, участки |
| `src/ui/shopUI.js` | магазин: оружие, патроны, машина, продажа продуктов со склада |

Поток: лес/охота → склад (`econ.add`) → завод (`Workshop`, рецепт) или продажа (`econ.sell`) → деньги → найм рабочих (места даёт дом) → зарплата раз в день (`Workforce._payWages`).
Экономика (рабочие, завод) тикает в состояниях `playing`, `shop`, `village` и не тикает на паузе (`Game._animate`, отдельный блок после цепочки состояний).
Пока игра закрыта: при запуске `simulateOffline` доигрывает до 2 часов (`OFFLINE_MAX_SECONDS`), сохранение автоматическое каждые 10 с и при закрытии страницы.

## Поток данных
```
main.js
  └─ Game  (renderer, scene, camera; state: menu → playing ⇄ paused / shop)
       ├─ Input       → клавиши, ЛКМ и касания (через Touch), читаются каждый кадр
       ├─ TouchUI     → только на телефоне: джойстик/свайп/кнопки → Input.axis, Input.fireBtn, Player.look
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
- Телефон: открыть тот же адрес в телефоне в одной сети (или адрес превью); на телефоне включается сенсорное управление.
- Проверка в браузере: `npm run dev` в одном окне, затем `CHROME_PATH=/путь/к/chrome npm run check`.
- Сборка: `npm run build` (в `dist/`), проверка: `npx vite preview`.
- Десктоп-приложение: `npm run build` → `npm run electron` (Electron ставится отдельно, см. package.json).

## Правила для правок
- Менять баланс/цены/скорости → только `src/data/config.js`.
- Добавить животное → `config.js` (ANIMALS) + картинка в `public/assets/animals/` + загрузка в `Game._loadTextures`.
- Добавить оружие → `config.js` (WEAPONS) + картинка в `public/assets/weapons/` + загрузка в `Game._loadTextures` + `WEAPON_ORDER` в `Game.js` для клавиш 1–3.
- Обзор мышью и захват курсора → `Player.js` (не возвращать PointerLockControls: скачки сдвига крутили камеру).
- Звуки → `Sound.js` (новый звук = новый метод, вызов из нужного модуля).
- Сенсорные кнопки и раскладка → `Touch.js` (логика) и блок `#touch` в `styles.css` (вид).
- Адаптивность → медиа-запрос `max-width: 760px` в `styles.css`.
- Сохранение → `Economy.load()` проверяет данные; поле `v: 2` — версия формата, старые сохранения (без `v`) читаются.
- Деревня: участки и дома → `VILLAGE`, `PLOTS`, `HOUSES` в `config.js`; модель дома → `World._house()`.
