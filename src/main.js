import { Game } from './core/Game.js';
import { initNative } from './native.js';

// Точка входа. Один экземпляр игры на страницу.
window.game = new Game();

initNative(window.game);
