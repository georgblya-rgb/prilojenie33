# Карта проекта (Project Map)

Структура файлов и кто за что отвечает. Используй как навигатор по коду.

```
prilojenie33/
├─ PLAN.md                  # Дизайн-документ игры
├─ ARCHITECTURE.md          # Этот файл: карта проекта
├─ package.json             # Зависимости (three, vite, electron) и скрипты
├─ vite.config.js           # Настройка Vite (base './', host true)
├─ index.html               # Точка входа браузера
├─ electron/
│   └─ main.js              # Обёртка Electron: окно приложения (десктоп)
├─ public/assets/           # Сгенерированная графика (AI)
│   ├─ animals/  deer.png boar.png rabbit.png bear.png
│   ├─ weapons/ rifle.png shotgun.png sniper.png
│   └─ env/      car.png tree.png sky.png
└─ src/
    ├─ main.js              # Вход: создаёт Game, монтирует UI, старт-меню
    ├─ styles.css           # Стили HUD, меню, магазина
    ├─ data/
    │   └─ config.js        # ВСЕ числа баланса: животные, оружие, машина, мир
    ├─ core/
    │   ├─ Game.js          # Главный цикл, сцена, renderer, связь модулей
    │   ├─ Input.js         # Клавиатура/мышь, состояние кнопок
    │   ├─ Player.js        # Движение от 1-го лица, здоровье, камера
    │   ├─ World.js         # Земля, небо, деревья, свет, магазин-здание
    │   ├─ Animal.js        # Сущность животного (спрайт + ИИ блуждания)
    │   ├─ AnimalManager.js # Спавн/обновление/попадания животных
    │   ├─ Weapon.js        # Определения оружия, выстрел, рейкаст, вид-модель
    │   ├─ Car.js           # Машина: 3D-модель и вождение
    │   └─ Economy.js       # Деньги, инвентарь, патроны, сохранение
    └─ ui/
        ├─ hud.js           # ХУД: здоровье, деньги, патроны, крестик, миникарта
        ├─ shopUI.js        # Магазин: продажа тушек, покупка оружия/патрон/машины
        └─ menus.js         # Стартовое меню и пауза
```

## Поток данных
```
main.js
  └─ Game (инициализация сцены/renderer)
       ├─ World      → строит ландшафт, деревья, магазин
       ├─ Player     → камера + движение (читает Input)
       ├─ AnimalManager → спавнит Animal, ловит выстрелы от Weapon
       ├─ Weapon     → рейкаст по AnimalManager, списывает патроны (Economy)
       ├─ Car        → вождение при владении
       ├─ Economy    → единственный источник правды о деньгах/инвентаре
       └─ UI (hud/shopUI/menus) → рисует состояние Economy/Player каждый кадр
```

## Как запустить
- Браузер (превью): `npm run dev` → открывается live preview.
- Сборка: `npm run build` (в `dist/`).
- Десктоп-приложение: `npm run build && npm run electron`.

## Правила для правок
- Менять баланс/цены → только `src/data/config.js`.
- Добавить животное → `config.js` + картинка в `public/assets/animals/`.
- Добавить оружие → `config.js` + картинка в `public/assets/weapons/`.
