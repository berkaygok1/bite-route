import { save } from './SaveManager';

/**
 * Original, synthesized (non-musical) sound effects via WebAudio: soft sine/triangle chimes on a pentatonic scale
 * behind a gentle low-pass, so nothing sounds harsh. No files, no autoplay: the context starts on first input.
 */
type Sfx = 'button' | 'select' | 'collect' | 'land' | 'ice' | 'lock' | 'cut' | 'oven' | 'box' | 'scooter' | 'coin' | 'chest' | 'confetti' | 'invalid' | 'star';

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093]; // C major pentatonic

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lastAt: Record<string, number> = {};

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const soft = this.ctx.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 6500; // round off any brittle highs
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.45;
    this.master.connect(soft).connect(this.ctx.destination);
  }
  suspend() { void this.ctx?.suspend(); }
  resume() { if (this.ctx?.state === 'suspended') void this.ctx.resume(); }

  /** soft bell-like note: quick attack, smooth exponential tail */
  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo = 0, delay = 0) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master!);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  private chime(freq: number, dur: number, vol = 0.16, delay = 0) {
    this.tone(freq, dur, 'sine', vol, 0, delay);
    this.tone(freq * 2, dur * 0.6, 'sine', vol * 0.25, 0, delay); // soft octave shimmer
  }

  private noise(dur: number, vol = 0.1, freq = 2000, type: BiquadFilterType = 'bandpass', delay = 0, q = 1) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0);
  }

  /** scooter driving off: two-stroke putter (LFO-chopped sawtooth through a resonant low-pass), revving up, exhaust pops, doppler fade */
  private engine(dur = 2.4) {
    const c = this.ctx!, t0 = c.currentTime;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.exponentialRampToValueAtTime(0.32, t0 + 0.25);
    out.gain.setValueAtTime(0.32, t0 + dur * 0.45);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 4;
    lp.frequency.setValueAtTime(420, t0); lp.frequency.linearRampToValueAtTime(1100, t0 + dur * 0.5); lp.frequency.linearRampToValueAtTime(380, t0 + dur);
    const chop = c.createGain(); chop.gain.value = 0.55; // amplitude-modulated by the firing rate
    const lfo = c.createOscillator(), depth = c.createGain();
    lfo.type = 'square'; depth.gain.value = 0.45;
    lfo.frequency.setValueAtTime(16, t0); lfo.frequency.exponentialRampToValueAtTime(42, t0 + dur * 0.55); lfo.frequency.exponentialRampToValueAtTime(30, t0 + dur);
    lfo.connect(depth).connect(chop.gain);
    const body = c.createOscillator(), sub = c.createOscillator();
    body.type = 'sawtooth'; sub.type = 'triangle';
    for (const [o, k] of [[body, 1], [sub, 0.5]] as const) {
      o.frequency.setValueAtTime(58 * k, t0);
      o.frequency.exponentialRampToValueAtTime(118 * k, t0 + dur * 0.55);
      o.frequency.exponentialRampToValueAtTime(92 * k, t0 + dur); // pitch drops as it passes (doppler)
      o.connect(lp);
    }
    lp.connect(chop).connect(out).connect(this.master!);
    for (const o of [body, sub, lfo]) { o.start(t0); o.stop(t0 + dur + 0.1); }
    // exhaust rumble + a few pops
    this.noise(dur * 0.9, 0.09, 160, 'lowpass', 0.05, 0.7);
    [0.35, 0.8, 1.25, 1.6].forEach((d, i) => this.noise(0.06, 0.16 - i * 0.03, 260, 'bandpass', d, 2));
  }

  play(name: Sfx, step = 0) {
    if (!save().data.settings.sound || !this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.lastAt[name] ?? 0) < 35) return; // avoid stacking identical sounds
    this.lastAt[name] = now;
    switch (name) {
      case 'button': this.tone(740, 0.09, 'sine', 0.12, 990); break;
      case 'select': this.chime(PENTA[Math.min(step, PENTA.length - 1)], 0.22, 0.13); break;
      case 'collect': this.tone(660, 0.16, 'sine', 0.11, 1320); break;
      case 'land': this.tone(260, 0.07, 'sine', 0.05, 190); break;
      case 'ice': this.chime(2093, 0.25, 0.08); this.chime(2637, 0.25, 0.06, 0.05); this.noise(0.12, 0.04, 5000, 'highpass'); break;
      case 'lock': this.chime(1046.5, 0.25, 0.12); this.chime(1568, 0.35, 0.1, 0.08); break;
      case 'cut': this.noise(0.16, 0.07, 2600, 'bandpass', 0, 0.8); break;
      case 'oven': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.chime(f, 0.45, 0.12, i * 0.08)); this.noise(0.35, 0.04, 500, 'lowpass'); break;
      case 'box': this.tone(330, 0.12, 'triangle', 0.1, 220); break;
      case 'scooter': this.engine(); break;
      case 'coin': this.tone(988, 0.08, 'sine', 0.1); this.chime(1318.5, 0.28, 0.1, 0.07); break;
      case 'chest': [783.99, 987.77, 1174.66, 1567.98, 2093].forEach((f, i) => this.chime(f, 0.4, 0.11, i * 0.07)); break;
      case 'confetti': this.noise(0.25, 0.05, 4000, 'highpass'); break;
      case 'invalid': this.tone(392, 0.16, 'sine', 0.1, 294); break;
      case 'star': this.chime(PENTA[4 + Math.min(step, 4)], 0.45, 0.14); break;
    }
  }
}

export const audio = new AudioManager();

export const haptic = (ms = 12) => {
  if (save().data.settings.vibration && 'vibrate' in navigator && (navigator as any).userActivation?.hasBeenActive !== false) try { navigator.vibrate(ms); } catch { /* unsupported */ }
};
