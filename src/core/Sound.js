// Звуки через WebAudio, без внешних файлов. Контекст создаётся при первом действии игрока
// (браузеры запрещают звук до жеста пользователя).
export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem('hunt3d_sound') !== 'off';
  }

  setEnabled(on) {
    this.enabled = on;
    localStorage.setItem('hunt3d_sound', on ? 'on' : 'off');
  }

  // приостановить звук (приложение свёрнуто); вернётся при следующем звуке
  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  _ac() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  // Короткий шум с затуханием — выстрел, удар, хлопок.
  _noise(dur, vol, freq, type = 'lowpass') {
    if (!this.enabled) return;
    const ctx = this._ac(); if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start();
  }

  // Тон с плавным изменением частоты — «ding» продажи, «хрип» кабана.
  _tone(freqFrom, freqTo, dur, vol, wave = 'sine', delay = 0) {
    if (!this.enabled) return;
    const ctx = this._ac(); if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(freqFrom, t0);
    o.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  shot(key) {
    if (key === 'shotgun') this._noise(0.35, 0.9, 1400);
    else if (key === 'sniper') this._noise(0.5, 1.0, 700);
    else this._noise(0.22, 0.7, 2200);
  }
  hit() { this._noise(0.08, 0.35, 900, 'bandpass'); }
  kill() { this._tone(520, 260, 0.25, 0.25, 'triangle'); }
  sell() { this._tone(880, 1320, 0.12, 0.2); this._tone(1320, 1760, 0.16, 0.2, 'sine', 0.1); }
  hurt() { this._tone(160, 60, 0.3, 0.35, 'sawtooth'); }
  buy() { this._tone(660, 990, 0.14, 0.2); }
}
