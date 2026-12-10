"use client";
/**
 * All sounds are synthesised live with the Web Audio API: oscillators,
 * filtered noise and envelopes. No audio files, nothing copyrighted.
 *
 * Browsers only allow audio after a user gesture, so call `sound.unlock()`
 * from a click/tap handler (Start button on the projector, the unwrap tap on
 * phones). Every method is a silent no-op until then, or when muted.
 */

type Wave = OscillatorType;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private _volume = 0.8;
  private _muted = false;

  get muted() {
    return this._muted;
  }
  get volume() {
    return this._volume;
  }
  get unlocked() {
    return !!this.ctx && this.ctx.state === "running";
  }

  /** Must be called from inside a user gesture at least once. */
  unlock() {
    if (typeof window === "undefined") return;
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.comp = this.ctx.createDynamicsCompressor();
        this.comp.threshold.value = -14;
        this.comp.ratio.value = 4;
        this.master = this.ctx.createGain();
        this.master.connect(this.comp);
        this.comp.connect(this.ctx.destination);
        this.applyVolume();
        // 1s of white noise, reused by every noise-based sound.
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        // iOS: play a silent blip inside the gesture to fully unlock output.
        const s = this.ctx.createBufferSource();
        s.buffer = this.ctx.createBuffer(1, 1, 22050);
        s.connect(this.ctx.destination);
        s.start(0);
      }
      if (this.ctx.state !== "running") void this.ctx.resume();
    } catch {
      /* audio unavailable: the experience works fully without sound */
    }
  }

  setMuted(m: boolean) {
    this._muted = m;
    this.applyVolume();
  }
  setVolume(v: number) {
    this._volume = Math.min(1, Math.max(0, v));
    this.applyVolume();
  }
  private applyVolume() {
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this._muted ? 0 : this._volume, this.ctx.currentTime, 0.02);
    }
  }

  private get ok() {
    return !!this.ctx && !!this.master && this.ctx.state === "running" && !this._muted;
  }

  /* ----------------------------- primitives ------------------------------ */

  private tone(
    freq: number,
    at: number,
    dur: number,
    opts: { type?: Wave; gain?: number; attack?: number; to?: number; dest?: AudioNode; detune?: number } = {},
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const peak = opts.gain ?? 0.2;
    const a = opts.attack ?? 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(opts.dest ?? this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noise(
    at: number,
    dur: number,
    opts: { type?: BiquadFilterType; freq?: number; q?: number; gain?: number; attack?: number } = {},
  ) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? "bandpass";
    f.frequency.value = opts.freq ?? 3000;
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  /** Struck bell: inharmonic partials with faster decay up high. */
  private bell(freq: number, at: number, dur = 1.4, gain = 0.12) {
    const partials: [number, number][] = [
      [1, 1],
      [2, 0.45],
      [2.76, 0.3],
      [4.07, 0.16],
      [5.4, 0.09],
    ];
    partials.forEach(([ratio, amp], i) => {
      this.tone(freq * ratio, at, dur / (1 + i * 0.6), { gain: gain * amp, attack: 0.002 });
    });
  }

  /** Little cluster of sleigh-bell hits. */
  private sleigh(at: number, base: number, gain = 0.09, shakes = 3) {
    for (let s = 0; s < shakes; s++) {
      const t = at + s * 0.055 + Math.random() * 0.01;
      [1, 1.47, 2.09, 2.83].forEach((r) => {
        this.tone(base * r * (1 + (Math.random() - 0.5) * 0.03), t, 0.16, { gain: gain * 0.5, attack: 0.001 });
      });
      this.noise(t, 0.06, { type: "highpass", freq: 6500, gain: gain * 0.6 });
    }
  }

  /* ------------------------------- sounds -------------------------------- */

  /** Soft wooden clock tick. level 0 = normal, 1 = last 60s (brighter). */
  tick(level: 0 | 1 = 0, alt = false) {
    if (!this.ok) return;
    const bright = level === 1;
    const f = (bright ? 1500 : 1050) * (alt ? 0.84 : 1);
    this.noise(0, 0.035, { type: "bandpass", freq: f * 2.2, q: 5, gain: bright ? 0.16 : 0.09 });
    this.tone(f, 0, 0.06, { type: "triangle", gain: bright ? 0.14 : 0.07, to: f * 0.92 });
  }

  /** Last 10 seconds: sleigh-bell jingle rising in pitch. step 0..9 */
  jingle(step: number) {
    if (!this.ok) return;
    const base = 2200 * Math.pow(2, step / 12);
    this.sleigh(0, base, 0.1, 3);
    this.tone(base / 4, 0, 0.12, { type: "triangle", gain: 0.06 });
  }

  /** Countdown hit zero: bells + warm chord. */
  closingChime() {
    if (!this.ok) return;
    const ctx = this.ctx!;
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.bell(f, i * 0.13, 1.8, 0.11));
    this.sleigh(0, 2600, 0.07, 5);
    // Warm pad chord through a soft low-pass.
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1600;
    lp.connect(this.master!);
    [261.63, 329.63, 392, 523.25].forEach((f) => {
      this.tone(f, 0.45, 2.8, { type: "triangle", gain: 0.07, attack: 0.12, dest: lp });
      this.tone(f, 0.45, 2.8, { type: "sawtooth", gain: 0.015, attack: 0.2, dest: lp, detune: 7 });
    });
    this.bell(523.25, 0.45, 2.6, 0.08);
  }

  /** Tiny sparkle "ding" (projector: new unwrap). */
  sparkle(variant = 0) {
    if (!this.ok) return;
    const up = Math.pow(2, (variant % 4) * 2 / 12);
    this.bell(1318.5 * up, 0, 0.6, 0.07);
    this.bell(1975.5 * up, 0.07, 0.7, 0.06);
  }

  /** Bonus gift: bright rising bells + a shake of sleigh bells. */
  bonusChime() {
    if (!this.ok) return;
    [1568, 1975.5, 2349.3, 3136].forEach((f, i) => this.bell(f, i * 0.07, 0.9, 0.07));
    this.sleigh(0.2, 3000, 0.06, 4);
  }

  /** Celebratory brass fanfare (jackpot). */
  fanfare() {
    if (!this.ok) return;
    const ctx = this.ctx!;
    const brass = (freq: number, at: number, dur: number, gain = 0.09) => {
      const t = ctx.currentTime + at;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 2;
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
      lp.frequency.exponentialRampToValueAtTime(1400, t + dur);
      lp.connect(this.master!);
      this.tone(freq, at, dur, { type: "sawtooth", gain, attack: 0.03, dest: lp });
      this.tone(freq, at, dur, { type: "sawtooth", gain: gain * 0.6, attack: 0.03, dest: lp, detune: 9 });
    };
    // Pickup triplet, then a rising held chord.
    brass(392, 0, 0.14);
    brass(392, 0.14, 0.14);
    brass(392, 0.28, 0.14);
    [523.25, 659.25, 783.99].forEach((f) => brass(f, 0.44, 0.5, 0.07));
    [587.33, 739.99, 880].forEach((f) => brass(f, 0.98, 0.22, 0.06));
    [659.25, 830.61, 987.77, 1318.5].forEach((f) => brass(f, 1.22, 1.5, 0.06));
    this.noise(1.2, 1.6, { type: "highpass", freq: 5000, gain: 0.05, attack: 0.05 });
    [1568, 2093, 2637, 3136].forEach((f, i) => this.bell(f, 1.3 + i * 0.09, 1.2, 0.05));
    this.sleigh(1.25, 2900, 0.07, 6);
  }

  /** Paper rustle while the box shakes. */
  rustle(duration = 0.75) {
    if (!this.ok) return;
    const n = Math.round(duration * 22);
    for (let i = 0; i < n; i++) {
      const at = (i / n) * duration + Math.random() * 0.02;
      this.noise(at, 0.03 + Math.random() * 0.05, {
        type: "bandpass",
        freq: 2200 + Math.random() * 3500,
        q: 0.7,
        gain: 0.04 + Math.random() * 0.08,
      });
    }
  }

  /** Ribbon pop. */
  pop() {
    if (!this.ok) return;
    this.tone(520, 0, 0.13, { gain: 0.35, to: 90 });
    this.noise(0, 0.03, { type: "highpass", freq: 1200, gain: 0.25 });
  }

  /** Reveal chime on the phone. */
  revealChime(jackpot = false) {
    if (!this.ok) return;
    const notes = jackpot ? [1046.5, 1318.5, 1568, 2093, 2637] : [1318.5, 1568, 2093];
    notes.forEach((f, i) => this.bell(f, i * 0.08, 1.1, 0.08));
    this.sleigh(0.05, 2700, 0.05, jackpot ? 5 : 3);
    if (jackpot) this.fanfare();
  }
}

export const sound = new SoundEngine();
