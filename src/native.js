import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

// Мост к Android (Capacitor). В браузере ничего не делает.
// Горизонталь и полный экран задаются в AndroidManifest и MainActivity (см. BUILD_ANDROID.md).
export function initNative(game) {
  if (!Capacitor.isNativePlatform()) return;

  // Кнопка «Назад»: в игре — пауза; в магазине/деревне — закрыть окно;
  // в стартовом меню — свернуть приложение (прогресс уже сохранён). На паузе ничего не делает.
  App.addListener('backButton', () => {
    if (game.state === 'playing') game.pauseGame();
    else if (game.state === 'shop') game.closeShop();
    else if (game.state === 'village') game.closeVillage();
    else if (game.state === 'menu') App.minimizeApp();
  });

  // Сворачивание приложения: пауза, остановка звука, сохранение прогресса
  App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) game.onBackground();
  });
}
