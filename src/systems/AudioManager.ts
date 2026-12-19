import { save } from './SaveManager';

/** Original, synthesized (non-musical) sound effects via WebAudio. No files, no autoplay: context starts on first input. */
type Sfx = 'button' | 'select' | 'collect' | 'land' | 'ice' | 'lock' | 'cut' | 'oven' | 'box' | 'scooter' | 'coin' | 'chest' | 'confetti' | 'invalid' | 'star';

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastAt: Record<string, number> = {};

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slide = 0, delay = 0) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master!);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol = 0.25, filter = 2000, type: BiquadFilterType = 'bandpass', delay = 0) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = type; f.frequency.value = filter; g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0);
  }

  play(name: Sfx, step = 0) {
    if (!save().data.settings.sound || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastAt[name] ?? 0) < 30) return; // avoid stacking identical sounds
    this.lastAt[name] = now;
    switch (name) {
      case 'button': this.tone(660, 0.07, 'triangle', 0.25, -200); break;
      case 'select': this.tone(520 * Math.pow(1.122, Math.min(step, 12)), 0.12, 'sine', 0.28); break;
      case 'collect': this.tone(880, 0.1, 'triangle', 0.2, 500); break;
      case 'land': this.tone(180, 0.06, 'sine', 0.12, -60); break;
      case 'ice': this.noise(0.18, 0.35, 4500, 'highpass'); this.tone(1800, 0.08, 'square', 0.05, -900); break;
      case 'lock': this.tone(1200, 0.08, 'square', 0.08); this.tone(1600, 0.25, 'sine', 0.2, 0, 0.07); break;
      case 'cut': this.noise(0.25, 0.35, 3000, 'bandpass'); this.tone(900, 0.2, 'sawtooth', 0.05, 1200); break;
      case 'oven': this.noise(0.4, 0.2, 600, 'lowpass'); this.tone(1046, 0.4, 'sine', 0.22, 0, 0.3); this.tone(1318, 0.5, 'sine', 0.18, 0, 0.42); break;
      case 'box': this.tone(140, 0.12, 'triangle', 0.35, -60); this.noise(0.08, 0.2, 900, 'lowpass'); break;
      case 'scooter': this.tone(90, 0.9, 'sawtooth', 0.08, 140); this.noise(0.9, 0.05, 400, 'lowpass'); break;
      case 'coin': this.tone(1318, 0.06, 'square', 0.08); this.tone(1760, 0.18, 'square', 0.08, 0, 0.06); break;
      case 'chest': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.18, 0, i * 0.07)); break;
      case 'confetti': this.noise(0.3, 0.25, 5000, 'highpass'); break;
      case 'invalid': this.tone(220, 0.15, 'triangle', 0.18, -80); break;
      case 'star': this.tone(1046 + step * 220, 0.25, 'triangle', 0.22, 300); break;
    }
  }
}

export const audio = new AudioManager();

export const haptic = (ms = 12) => {
  if (save().data.settings.vibration && 'vibrate' in navigator && (navigator as any).userActivation?.hasBeenActive !== false) try { navigator.vibrate(ms); } catch { /* unsupported */ }
};
