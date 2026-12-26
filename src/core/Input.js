// Отслеживает клавиатуру и левую кнопку мыши.
export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // нажато именно в этом кадре
    this.mouseHeld = false;   // ЛКМ зажата (для автоогня)

    window.addEventListener('keydown', (e) => {
      if (['Tab', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('mousedown', (e) => { if (e.button === 0) this.mouseHeld = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseHeld = false; });
    window.addEventListener('blur', () => { this.down.clear(); this.mouseHeld = false; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  isDown(code) { return this.down.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); }
}
