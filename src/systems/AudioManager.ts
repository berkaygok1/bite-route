import { save } from './SaveManager';

/**
 * Original, synthesized (non-musical) sound effects via WebAudio: soft sine/triangle chimes on a pentatonic scale
 * behind a gentle low-pass, so nothing sounds harsh. No files, no autoplay: the context starts on first input.
 */
type Sfx = 'button' | 'select' | 'collect' | 'land' | 'ice' | 'lock' | 'cut' | 'oven' | 'box' | 'scooter' | 'coin' | 'chest' | 'confetti' | 'invalid' | 'star' | 'pop';

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093]; // C major pentatonic

class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null; // tonal sounds: dry + a small room reverb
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
    // short generated room impulse (no files): gives the chimes air and depth
    const c = this.ctx, len = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const verb = c.createConvolver(), wet = c.createGain();
    verb.buffer = ir; wet.gain.value = 0.22;
    this.bus = c.createGain();
    this.bus.connect(this.master);
    this.bus.connect(verb).connect(wet).connect(this.master);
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
    o.connect(g).connect(this.bus!);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  /** plucked note: two detuned voices through a closing low-pass (warmer than a bare sine) */
  private pluck(freq: number, dur: number, vol = 0.12, delay = 0) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(freq * 8, t0); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    for (const [type, det] of [['triangle', -6], ['sawtooth', 7]] as const) {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det;
      const v = c.createGain(); v.gain.value = type === 'sawtooth' ? 0.35 : 1;
      o.connect(v).connect(f); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    f.connect(g).connect(this.bus!);
  }

  /** filtered noise whose band sweeps: knife swish, whoosh */
  private sweep(dur: number, from: number, to: number, vol = 0.08, delay = 0) {
    const c = this.ctx!, t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master!); src.start(t0);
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
      case 'collect': this.pluck(PENTA[2 + Math.floor(Math.random() * 4)], 0.22, 0.1); this.tone(1320, 0.12, 'sine', 0.04, 1760, 0.03); break;
      case 'land': this.tone(420, 0.12, 'sine', 0.09, 130); this.noise(0.07, 0.07, 240, 'lowpass', 0, 0.8); break; // soft plop
      case 'ice': this.chime(2093, 0.25, 0.08); this.chime(2637, 0.25, 0.06, 0.05); this.noise(0.12, 0.04, 5000, 'highpass'); break;
      case 'lock': this.chime(1046.5, 0.25, 0.12); this.chime(1568, 0.35, 0.1, 0.08); break;
      case 'cut': this.sweep(0.16, 1400, 6000, 0.1); this.tone(2400, 0.05, 'sine', 0.03, 0, 0.12); break; // swish + tiny ting
      case 'oven': [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.chime(f, 0.45, 0.12, i * 0.08)); this.noise(0.35, 0.04, 500, 'lowpass'); break;
      case 'box': this.noise(0.12, 0.14, 380, 'lowpass', 0, 0.9); this.tone(200, 0.14, 'triangle', 0.1, 120); this.pluck(784, 0.18, 0.05, 0.06); break; // cardboard thud + close
      case 'scooter': this.engine(); break;
      case 'coin': this.tone(988, 0.08, 'sine', 0.1); this.chime(1318.5, 0.28, 0.1, 0.07); break;
      case 'chest': [783.99, 987.77, 1174.66, 1567.98, 2093].forEach((f, i) => this.chime(f, 0.4, 0.11, i * 0.07)); break;
      case 'confetti': this.sweep(0.45, 900, 7000, 0.06); [1568, 2093, 2637].forEach((f, i) => this.chime(f, 0.3, 0.05, 0.1 + i * 0.06)); break;
      case 'invalid': this.tone(392, 0.16, 'sine', 0.1, 294); break;
      case 'star': this.chime(PENTA[4 + Math.min(step, 4)], 0.45, 0.14); break;
      case 'pop': for (let i = 0; i < 6; i++) { this.noise(0.04, 0.12, 900 + i * 260, 'bandpass', i * 0.045 + Math.random() * 0.02, 4); this.tone(500 + Math.random() * 500, 0.05, 'sine', 0.04, 260, i * 0.045); } break; // popping kernels
    }
  }
}

export const audio = new AudioManager();

export const haptic = (ms = 12) => {
  if (save().data.settings.vibration && 'vibrate' in navigator && (navigator as any).userActivation?.hasBeenActive !== false) try { navigator.vibrate(ms); } catch { /* unsupported */ }
};
