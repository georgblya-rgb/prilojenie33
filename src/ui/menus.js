// Стартовое меню и пауза.
export class Menus {
  constructor(game) {
    this.game = game;

    this.start = document.createElement('div');
    this.start.className = 'overlay';
    this.start.innerHTML = `
      <div class="panel" style="text-align:center">
        <div class="title">Охота <span class="accent">3D</span></div>
        <div class="subtitle">Броди по лесу, стреляй в зверей, продавай добычу и улучшай снаряжение</div>
        <button class="btn" id="playBtn" style="font-size:20px;padding:14px 40px">Играть</button>
        <div style="margin-top:12px"><button class="btn ghost sound-btn">Звук: вкл</button></div>
        <div class="controls-help">
          ${game.touchMode
            ? 'Слева внизу — джойстик, свайп по экрану — обзор, «Огонь» — стрельба, «Магазин» — покупки'
            : `<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> — движение &nbsp; <kbd>Мышь</kbd> — обзор &nbsp; <kbd>Shift</kbd> — бег<br>
          <kbd>ЛКМ</kbd> — выстрел &nbsp; <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> — смена оружия<br>
          <kbd>B</kbd> — магазин &nbsp; <kbd>V</kbd> — деревня &nbsp; <kbd>F</kbd> — сесть / выйти из машины &nbsp; <kbd>Esc</kbd> — пауза`}
        </div>
      </div>`;
    document.body.appendChild(this.start);
    this.start.querySelector('#playBtn').onclick = () => this.game.startGame();

    this.pause = document.createElement('div');
    this.pause.className = 'overlay hidden';
    this.pause.innerHTML = `
      <div class="panel" style="text-align:center">
        <div class="title">Пауза</div>
        <div class="subtitle">Игра приостановлена</div>
        <button class="btn" id="resumeBtn" style="font-size:18px;padding:12px 36px">Продолжить</button>
        <div style="margin-top:12px"><button class="btn ghost sound-btn">Звук: вкл</button></div>
      </div>`;
    document.body.appendChild(this.pause);
    this.pause.querySelector('#resumeBtn').onclick = () => this.game.resume();
    this.soundBtns = [...document.querySelectorAll('.sound-btn')];
    this.soundBtns.forEach((b) => { b.onclick = () => this.game.toggleSound(); });
    this.refreshSound();
  }

  refreshSound() {
    const t = this.game.sound.enabled ? 'Звук: вкл' : 'Звук: выкл';
    this.soundBtns.forEach((b) => { b.textContent = t; });
  }

  hideStart() { this.start.classList.add('hidden'); }
  showPause() { this.pause.classList.remove('hidden'); }
  hidePause() { this.pause.classList.add('hidden'); }
}
