// Отслеживает клавиатуру и левую кнопку мыши.
export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // нажато именно в этом кадре
    this.fire = false;        // ЛКМ в этом кадре

    window.addEventListener('keydown', (e) => {
      if (['Tab', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('mousedown', (e) => { if (e.button === 0) this.fire = true; });
    window.addEventListener('blur', () => this.down.clear());
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  isDown(code) { return this.down.has(code); }
  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.fire = false; }
}
