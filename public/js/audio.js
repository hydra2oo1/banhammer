// Layered Tactical Web Audio Engine (Gunshots, Courtyard Slapback Reverb, Foley & Footsteps)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.pinkBuffer = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.shaper = null;
    this.compressor = null;
    this.muted = false;
    this.masterVol = 0.82;
    this.sfxVol = 1.0;
    this.uiVol = 0.85;
    this.envVol = 0.9;
    this.masterGain = null;
    this.sfxGain = null;
    this.uiGain = null;
    this.envGain = null;
    this.stepAlt = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();

      // Master bus: compressor prevents clipping when multiple guns/explosions overlap
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();

      // Subtle warm soft-clip wave shaper for punchy firearm transients
      this.shaper = this.ctx.createWaveShaper();
      this.shaper.curve = this.makeSoftClipCurve(2.2);
      this.shaper.oversample = '2x';

      // Procedural courtyard / sandstone wall slapback reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(0.46, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.24;
      this.reverbFilter = this.ctx.createBiquadFilter();
      this.reverbFilter.type = 'lowpass';
      this.reverbFilter.frequency.value = 2600;

      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(this.reverbFilter);
      this.reverbFilter.connect(this.masterGain);

      this.sfxGain.connect(this.shaper);
      this.shaper.connect(this.compressor);
      this.uiGain.connect(this.compressor);
      this.envGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
      this.createNoiseBuffers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  makeSoftClipCurve(drive = 2.0) {
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
    }
    return curve;
  }

  createImpulseResponse(duration = 0.45, decay = 2.8) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Early discrete sandstone wall slapback taps + diffused tail
        const early =
          (i === Math.floor(sr * 0.042) ? 0.55 : 0) +
          (i === Math.floor(sr * 0.088) ? 0.34 : 0) +
          (i === Math.floor(sr * 0.145) ? 0.2 : 0);
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.55 + early * (ch === 0 ? 1 : -0.9);
      }
    }
    return ir;
  }

  applyVolumes() {
    if (!this.masterGain) return;
    this.masterGain.gain.value = this.muted ? 0 : this.masterVol;
    this.sfxGain.gain.value = this.sfxVol;
    this.uiGain.gain.value = this.uiVol;
    this.envGain.gain.value = this.envVol;
  }

  setVolumes({ master, sfx, ui, env, muted } = {}) {
    if (master !== undefined) this.masterVol = Math.max(0, Math.min(1, master));
    if (sfx !== undefined) this.sfxVol = Math.max(0, Math.min(1, sfx));
    if (ui !== undefined) this.uiVol = Math.max(0, Math.min(1, ui));
    if (env !== undefined) this.envVol = Math.max(0, Math.min(1, env));
    if (muted !== undefined) this.muted = !!muted;
    this.applyVolumes();
  }

  bus(name = 'sfx') {
    if (name === 'ui') return this.uiGain || this.ctx.destination;
    if (name === 'env') return this.envGain || this.ctx.destination;
    return this.sfxGain || this.ctx.destination;
  }

  createNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.4);
    const white = this.ctx.createBuffer(1, len, sr);
    const wd = white.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.noiseBuffer = white;

    // Pink noise (warmer, fuller natural roar for blasts, guns, and footsteps)
    const pink = this.ctx.createBuffer(1, len, sr);
    const pd = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
      b6 = w * 0.115926;
    }
    this.pinkBuffer = pink;
  }

  // Helper: quick noise burst with filter sweep & optional courtyard reverb send
  noiseBurst(ctx, {
    buffer = this.noiseBuffer, start = ctx.currentTime, dur = 0.12,
    type = 'lowpass', freqStart = 2000, freqEnd = 400, q = 0.9,
    gainVal = 0.3, attack = 0.002, bus = 'sfx', rev = 0, rate = 1.0
  }) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(40, freqStart), start);
    if (freqEnd !== freqStart) {
      f.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainVal, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    src.connect(f).connect(g);
    g.connect(this._activeDest || this.bus(bus));
    if (rev > 0 && this.reverbSend) {
      const rg = ctx.createGain();
      rg.gain.value = rev * (this._activeRevScale ?? 1.0);
      g.connect(rg).connect(this.reverbSend);
    }
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  // Helper: punchy pitch-dropped oscillator body/transient
  tone(ctx, {
    start = ctx.currentTime, dur = 0.1, type = 'triangle',
    fStart = 180, fEnd = 45, gainVal = 0.25, attack = 0.001, bus = 'sfx'
  }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, fStart), start);
    if (fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainVal, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
    osc.connect(g).connect(this._activeDest || this.bus(bus));
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  playShot(weapon, volume = 0.35, opts = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;

    // Spatial distance attenuation, air-absorption low-pass & stereo panning for remote/bot shots!
    const dist = opts && typeof opts.dist === 'number' ? Math.max(0, opts.dist) : 0;
    const pan = opts && typeof opts.pan === 'number' ? Math.max(-0.9, Math.min(0.9, opts.pan)) : 0;
    const maxDist = weapon === 'knife' ? 14
      : (weapon === 'v9s' || weapon === 'm11') ? 36
      : weapon === 'awp' ? 95
      : weapon === 'p90' ? 64
      : 82;
    if (dist >= maxDist) return;

    let v = volume;
    let revScale = 1.0;
    let dest = null;
    if (dist > 0.5) {
      const t = dist / maxDist;
      const atten = Math.pow(Math.max(0, 1 - t), 2.15) * (1 / (1 + dist * 0.055));
      v *= Math.max(0, atten);
      if (v < 0.008) return;

      // Distant shots lose sharp high-end crack (air absorption) and keep a softer distant echo tail
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.max(950, 16000 * Math.pow(1 - t, 2.2) + 950);
      lp.Q.value = 0.55;

      if (ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = pan;
        lp.connect(panner).connect(this.bus('sfx'));
      } else {
        lp.connect(this.bus('sfx'));
      }
      dest = lp;
      revScale = 0.45 + t * 0.85;
    }

    const prevDest = this._activeDest;
    const prevRev = this._activeRevScale;
    this._activeDest = dest;
    this._activeRevScale = revScale;
    try {
      this._playShotLayers(ctx, weapon, v, dist < 6);
    } finally {
      this._activeDest = prevDest;
      this._activeRevScale = prevRev;
    }
  }

  _playShotLayers(ctx, weapon, v, isClose = true) {
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12; // subtle organic pitch variation every shot

    if (weapon === 'knife') {
      // Crisp steel whoosh + subtle shimmer ring
      this.noiseBurst(ctx, { start: now, dur: 0.13, type: 'bandpass', freqStart: 2200 * jitter, freqEnd: 520, q: 1.4, gainVal: 0.24 * v, attack: 0.015 });
      this.tone(ctx, { start: now, dur: 0.09, type: 'sine', fStart: 1450 * jitter, fEnd: 920, gainVal: 0.045 * v });
      return;
    }

    if (weapon === 'awp') {
      // Massive chest-rattling sniper cannon + canyon slapback + subtle bolt echo
      this.noiseBurst(ctx, { start: now, dur: 0.028, type: 'highpass', freqStart: 1800, freqEnd: 1200, gainVal: 0.95 * v, rev: 0.55 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.58, type: 'lowpass', freqStart: 3400 * jitter, freqEnd: 160, gainVal: 0.92 * v, rev: 0.72 });
      this.noiseBurst(ctx, { start: now + 0.01, dur: 0.34, type: 'bandpass', freqStart: 950, freqEnd: 260, q: 0.7, gainVal: 0.55 * v, rev: 0.45 });
      this.tone(ctx, { start: now, dur: 0.36, type: 'sawtooth', fStart: 142 * jitter, fEnd: 26, gainVal: 0.58 * v });
      this.tone(ctx, { start: now, dur: 0.46, type: 'sine', fStart: 78, fEnd: 24, gainVal: 0.5 * v });
      // Subtle mechanical bolt pull-snap right after echo if close (loud shot)
      if (isClose && v > 0.22) {
        this.noiseBurst(ctx, { start: now + 0.38, dur: 0.05, type: 'bandpass', freqStart: 2800, freqEnd: 1900, q: 2.8, gainVal: 0.14 * v });
        this.noiseBurst(ctx, { start: now + 0.52, dur: 0.045, type: 'bandpass', freqStart: 3400, freqEnd: 2400, q: 3.2, gainVal: 0.18 * v });
      }
      return;
    }

    if (weapon === 'shotgun') {
      // Thunderous double-barrel 12-gauge blast
      this.noiseBurst(ctx, { start: now, dur: 0.032, type: 'highpass', freqStart: 1500, freqEnd: 900, gainVal: 0.88 * v, rev: 0.5 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.46, type: 'lowpass', freqStart: 4200 * jitter, freqEnd: 190, gainVal: 0.92 * v, rev: 0.62 });
      this.noiseBurst(ctx, { start: now, dur: 0.26, type: 'bandpass', freqStart: 720, freqEnd: 220, q: 0.65, gainVal: 0.62 * v });
      this.tone(ctx, { start: now, dur: 0.28, type: 'sawtooth', fStart: 122 * jitter, fEnd: 26, gainVal: 0.56 * v });
      this.tone(ctx, { start: now, dur: 0.34, type: 'sine', fStart: 88, fEnd: 24, gainVal: 0.48 * v });
      return;
    }

    if (weapon === 'sa1216') {
      // Punchy rapid-cycling 12-gauge auto shotgun + rotating drum bolt clack
      this.noiseBurst(ctx, { start: now, dur: 0.022, type: 'highpass', freqStart: 1700, freqEnd: 1100, gainVal: 0.72 * v, rev: 0.4 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.28, type: 'lowpass', freqStart: 3600 * jitter, freqEnd: 230, gainVal: 0.82 * v, rev: 0.45 });
      this.tone(ctx, { start: now, dur: 0.19, type: 'sawtooth', fStart: 138 * jitter, fEnd: 30, gainVal: 0.48 * v });
      this.tone(ctx, { start: now, dur: 0.22, type: 'sine', fStart: 92, fEnd: 28, gainVal: 0.36 * v });
      // Metallic cycling bolt clack
      this.noiseBurst(ctx, { start: now + 0.075, dur: 0.04, type: 'bandpass', freqStart: 2500 * jitter, freqEnd: 1600, q: 2.6, gainVal: 0.18 * v });
      return;
    }

    if (weapon === 'lh1') {
      // Sharp loud battle-rifle / DMR bark with punchy desert echo
      this.noiseBurst(ctx, { start: now, dur: 0.02, type: 'highpass', freqStart: 2100, freqEnd: 1400, gainVal: 0.78 * v, rev: 0.48 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.28, type: 'lowpass', freqStart: 3900 * jitter, freqEnd: 280, gainVal: 0.78 * v, rev: 0.56 });
      this.tone(ctx, { start: now, dur: 0.16, type: 'triangle', fStart: 210 * jitter, fEnd: 40, gainVal: 0.42 * v });
      this.noiseBurst(ctx, { start: now + 0.045, dur: 0.032, type: 'bandpass', freqStart: 3200, freqEnd: 2100, q: 2.8, gainVal: 0.14 * v });
      return;
    }

    if (weapon === 'lewis') {
      // Deep heavy vintage chugging LMG thump + pan-mag clatter
      this.noiseBurst(ctx, { start: now, dur: 0.018, type: 'highpass', freqStart: 1600, freqEnd: 950, gainVal: 0.6 * v, rev: 0.38 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.24, type: 'lowpass', freqStart: 2400 * jitter, freqEnd: 240, gainVal: 0.72 * v, rev: 0.42 });
      this.tone(ctx, { start: now, dur: 0.14, type: 'square', fStart: 132 * jitter, fEnd: 36, gainVal: 0.32 * v });
      this.tone(ctx, { start: now + 0.055, dur: 0.035, type: 'triangle', fStart: 620 * jitter, fEnd: 380, gainVal: 0.09 * v });
      return;
    }

    if (weapon === 'fcar') {
      // Tight modern high-velocity tactical carbine crack + crisp transient
      this.noiseBurst(ctx, { start: now, dur: 0.015, type: 'highpass', freqStart: 2600, freqEnd: 1600, gainVal: 0.72 * v, rev: 0.34 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.16, type: 'lowpass', freqStart: 3600 * jitter, freqEnd: 400, gainVal: 0.66 * v, rev: 0.38 });
      this.tone(ctx, { start: now, dur: 0.09, type: 'sawtooth', fStart: 185 * jitter, fEnd: 48, gainVal: 0.28 * v });
      this.noiseBurst(ctx, { start: now + 0.035, dur: 0.024, type: 'bandpass', freqStart: 4200, freqEnd: 2800, q: 3.2, gainVal: 0.11 * v });
      return;
    }

    if (weapon === 'p90') {
      // Crisp high-RPM 5.7mm bullpup zip + snappy upper-mid pop
      this.noiseBurst(ctx, { start: now, dur: 0.012, type: 'highpass', freqStart: 2900, freqEnd: 1800, gainVal: 0.56 * v, rev: 0.22 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.11, type: 'bandpass', freqStart: 2300 * jitter, freqEnd: 580, q: 0.85, gainVal: 0.58 * v, rev: 0.26 });
      this.tone(ctx, { start: now, dur: 0.06, type: 'sawtooth', fStart: 215 * jitter, fEnd: 58, gainVal: 0.24 * v });
      this.noiseBurst(ctx, { start: now + 0.022, dur: 0.018, type: 'bandpass', freqStart: 4800, freqEnd: 3200, q: 3.5, gainVal: 0.09 * v });
      return;
    }

    if (weapon === 'v9s') {
      // Clean stealthy suppressed pistol *phut-tick* + tiny slide click
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.075, type: 'bandpass', freqStart: 1650 * jitter, freqEnd: 540, q: 1.35, gainVal: 0.34 * v, rev: 0.08 });
      this.tone(ctx, { start: now, dur: 0.048, type: 'triangle', fStart: 295 * jitter, fEnd: 88, gainVal: 0.18 * v });
      this.noiseBurst(ctx, { start: now + 0.018, dur: 0.022, type: 'bandpass', freqStart: 3800 * jitter, freqEnd: 2400, q: 3.8, gainVal: 0.1 * v });
      return;
    }

    if (weapon === 'm11') {
      // Ultra-fast suppressed pneumatic *thwip* + crisp bolt buzz
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.068, type: 'bandpass', freqStart: 1380 * jitter, freqEnd: 460, q: 1.2, gainVal: 0.36 * v, rev: 0.08 });
      this.tone(ctx, { start: now, dur: 0.042, type: 'triangle', fStart: 248 * jitter, fEnd: 70, gainVal: 0.2 * v });
      this.noiseBurst(ctx, { start: now + 0.016, dur: 0.02, type: 'bandpass', freqStart: 3400 * jitter, freqEnd: 2200, q: 3.4, gainVal: 0.095 * v });
      return;
    }

    if (weapon === 'deagle') {
      // Huge .50 AE hand-cannon crack + big booming low end + slide ring
      this.noiseBurst(ctx, { start: now, dur: 0.022, type: 'highpass', freqStart: 2200, freqEnd: 1300, gainVal: 0.82 * v, rev: 0.45 });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.3, type: 'lowpass', freqStart: 3800 * jitter, freqEnd: 260, gainVal: 0.8 * v, rev: 0.52 });
      this.tone(ctx, { start: now, dur: 0.2, type: 'triangle', fStart: 220 * jitter, fEnd: 38, gainVal: 0.46 * v });
      this.tone(ctx, { start: now + 0.03, dur: 0.06, type: 'sine', fStart: 1180 * jitter, fEnd: 720, gainVal: 0.06 * v });
      return;
    }

    // AK-47: iconic thick 7.62×39 bark + woody mid-punch + bolt slap
    this.noiseBurst(ctx, { start: now, dur: 0.018, type: 'highpass', freqStart: 2200, freqEnd: 1400, gainVal: 0.72 * v, rev: 0.36 });
    this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.2, type: 'lowpass', freqStart: 2900 * jitter, freqEnd: 340, gainVal: 0.76 * v, rev: 0.44 });
    this.noiseBurst(ctx, { start: now, dur: 0.11, type: 'bandpass', freqStart: 880 * jitter, freqEnd: 420, q: 0.9, gainVal: 0.36 * v });
    this.tone(ctx, { start: now, dur: 0.11, type: 'square', fStart: 168 * jitter, fEnd: 46, gainVal: 0.28 * v });
    this.noiseBurst(ctx, { start: now + 0.042, dur: 0.026, type: 'bandpass', freqStart: 3200, freqEnd: 2000, q: 3.0, gainVal: 0.12 * v });
  }

  playHit(headshot = false) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (headshot) {
      // Iconic CS helmet *dink* with metallic dual-harmonic ping + punch
      this.tone(ctx, { start: now, dur: 0.16, type: 'triangle', fStart: 2150, fEnd: 1120, gainVal: 0.28 });
      this.tone(ctx, { start: now, dur: 0.11, type: 'sine', fStart: 3680, fEnd: 2800, gainVal: 0.12 });
      this.noiseBurst(ctx, { start: now, dur: 0.032, type: 'bandpass', freqStart: 3200, freqEnd: 1800, q: 2.2, gainVal: 0.2 });
    } else {
      // Crisp tactical body hit thwack
      this.tone(ctx, { start: now, dur: 0.055, type: 'sine', fStart: 920, fEnd: 420, gainVal: 0.16 });
      this.noiseBurst(ctx, { start: now, dur: 0.025, type: 'bandpass', freqStart: 1400, freqEnd: 650, q: 1.4, gainVal: 0.12 });
    }
  }

  playStep(volume = 1.0, surface = 'stone', style = 'run') {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.stepAlt = 1 - this.stepAlt;
    const altPitch = this.stepAlt === 0 ? 1.0 : 0.91;
    const rnd = 0.93 + Math.random() * 0.14;
    const v = 0.72 * volume;

    if (style === 'crouch') {
      // Quiet muffled crouch shift (soft low cloth/sole brush, no loud heel slap!)
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.065, type: 'lowpass', freqStart: 460 * altPitch * rnd, freqEnd: 190, gainVal: 0.07 * v, attack: 0.016, bus: 'env' });
      this.tone(ctx, { start: now, dur: 0.045, type: 'sine', fStart: 88 * altPitch * rnd, fEnd: 48, gainVal: 0.022 * v, attack: 0.012, bus: 'env' });
      return;
    }

    if (style === 'walk') {
      // Soft careful walking footstep (dampened heel, minimal grit)
      this.tone(ctx, { start: now, dur: 0.052, type: 'sine', fStart: 112 * altPitch * rnd, fEnd: 46, gainVal: 0.052 * v, attack: 0.008, bus: 'env' });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.058, type: 'lowpass', freqStart: 760 * rnd, freqEnd: 240, gainVal: 0.065 * v, attack: 0.01, bus: 'env' });
      return;
    }

    if (surface === 'sand') {
      // Soft grainy desert sand crunch
      this.tone(ctx, { start: now, dur: 0.055, type: 'sine', fStart: 115 * altPitch * rnd, fEnd: 48, gainVal: 0.075 * v, bus: 'env' });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.09, type: 'bandpass', freqStart: 1200 * rnd, freqEnd: 680, q: 0.85, gainVal: 0.09 * v, attack: 0.008, bus: 'env' });
    } else if (surface === 'wood') {
      // Hollow wooden plank tap
      this.tone(ctx, { start: now, dur: 0.06, type: 'triangle', fStart: 195 * altPitch * rnd, fEnd: 82, gainVal: 0.1 * v, bus: 'env' });
      this.noiseBurst(ctx, { start: now, dur: 0.042, type: 'bandpass', freqStart: 980 * rnd, freqEnd: 480, q: 2.0, gainVal: 0.07 * v, bus: 'env' });
    } else {
      // Grounded tactical boot on sandstone/concrete: heel thud + toe grit scrape!
      this.tone(ctx, { start: now, dur: 0.058, type: 'sine', fStart: 138 * altPitch * rnd, fEnd: 46, gainVal: 0.11 * v, bus: 'env' });
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.048, type: 'lowpass', freqStart: 620 * rnd, freqEnd: 220, gainVal: 0.11 * v, attack: 0.003, bus: 'env', rev: 0.06 });
      // Subtle sandy sole scuff right as toe rolls off
      this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now + 0.028, dur: 0.055, type: 'bandpass', freqStart: 1650 * altPitch * rnd, freqEnd: 850, q: 1.15, gainVal: 0.055 * v, attack: 0.006, bus: 'env' });
    }
  }

  playDownload() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [660, 880, 1180].forEach((freq, i) => {
      this.tone(ctx, { start: now + i * 0.065, dur: 0.095, type: 'square', fStart: freq, fEnd: freq * 1.02, gainVal: 0.055, bus: 'ui' });
    });
  }

  playToggle(on) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, { start: now, dur: 0.075, type: 'triangle', fStart: on ? 520 : 390, fEnd: on ? 880 : 210, gainVal: 0.08, bus: 'ui' });
  }

  playTrialAlarm() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 740, 520].forEach((freq, i) => {
      this.tone(ctx, { start: now + i * 0.14, dur: 0.16, type: 'sawtooth', fStart: freq, fEnd: freq * 0.96, gainVal: 0.095, bus: 'ui' });
    });
  }

  playBanhammer() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Thunderous echoing gavel slam
    this.tone(ctx, { start: now, dur: 0.56, type: 'sawtooth', fStart: 165, fEnd: 26, gainVal: 0.52, bus: 'ui' });
    this.tone(ctx, { start: now, dur: 0.62, type: 'sine', fStart: 88, fEnd: 22, gainVal: 0.45, bus: 'ui' });
    this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 0.48, type: 'lowpass', freqStart: 1500, freqEnd: 110, gainVal: 0.52, bus: 'ui', rev: 0.55 });
  }

  playInnocent() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554, 659].forEach((freq, i) => {
      this.tone(ctx, { start: now + i * 0.09, dur: 0.3, type: 'triangle', fStart: freq, fEnd: freq, gainVal: 0.11, bus: 'ui' });
    });
  }

  playKill() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Punchy satisfying kill-confirm double chime + light bass thump
    this.tone(ctx, { start: now, dur: 0.08, type: 'sine', fStart: 190, fEnd: 78, gainVal: 0.16, bus: 'ui' });
    this.tone(ctx, { start: now, dur: 0.09, type: 'triangle', fStart: 784, fEnd: 800, gainVal: 0.12, bus: 'ui' });
    this.tone(ctx, { start: now + 0.055, dur: 0.16, type: 'triangle', fStart: 1175, fEnd: 1200, gainVal: 0.14, bus: 'ui' });
  }

  playBombBeep(urgent = false) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, { start: now, dur: 0.075, type: 'square', fStart: urgent ? 3200 : 2550, fEnd: urgent ? 3160 : 2520, gainVal: urgent ? 0.075 : 0.052, bus: 'env' });
    this.tone(ctx, { start: now, dur: 0.065, type: 'sine', fStart: urgent ? 1600 : 1275, fEnd: urgent ? 1590 : 1265, gainVal: urgent ? 0.04 : 0.025, bus: 'env' });
  }

  playPlantKey() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 1150 + Math.random() * 680;
    this.tone(ctx, { start: now, dur: 0.04, type: 'triangle', fStart: base, fEnd: base * 1.03, gainVal: 0.055, bus: 'env' });
    this.noiseBurst(ctx, { start: now, dur: 0.015, type: 'bandpass', freqStart: 3500, freqEnd: 2400, q: 3.0, gainVal: 0.04, bus: 'env' });
  }

  playDefuseTick() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, { start: now, dur: 0.065, type: 'sine', fStart: 960, fEnd: 1540, gainVal: 0.065, bus: 'env' });
    this.noiseBurst(ctx, { start: now, dur: 0.022, type: 'bandpass', freqStart: 2800, freqEnd: 1800, q: 2.8, gainVal: 0.05, bus: 'env' });
  }

  playExplosion() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Huge layered shockwave boom + roaring pink noise + debris crackle + reverb tail
    this.tone(ctx, { start: now, dur: 0.95, type: 'sawtooth', fStart: 128, fEnd: 20, gainVal: 0.58, bus: 'env' });
    this.tone(ctx, { start: now, dur: 1.05, type: 'sine', fStart: 72, fEnd: 18, gainVal: 0.62, bus: 'env' });
    this.noiseBurst(ctx, { start: now, dur: 0.045, type: 'highpass', freqStart: 1200, freqEnd: 600, gainVal: 0.72, bus: 'env', rev: 0.65 });
    this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now, dur: 1.08, type: 'lowpass', freqStart: 2200, freqEnd: 85, gainVal: 0.88, bus: 'env', rev: 0.72 });
    // Subtle flying dust/debris ticks
    for (let i = 0; i < 4; i++) {
      this.noiseBurst(ctx, {
        start: now + 0.14 + i * 0.09 + Math.random() * 0.06,
        dur: 0.035, type: 'bandpass', freqStart: 1800 + Math.random() * 1400, freqEnd: 650,
        q: 1.6, gainVal: 0.14, bus: 'env'
      });
    }
  }

  playRoundEnd(ctWon = true) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = ctWon ? [523, 659, 784, 1046] : [392, 349, 311, 261];
    notes.forEach((freq, i) => {
      this.tone(ctx, { start: now + i * 0.105, dur: i === 3 ? 0.45 : 0.24, type: 'triangle', fStart: freq, fEnd: freq, gainVal: 0.11, bus: 'ui' });
      this.tone(ctx, { start: now + i * 0.105, dur: i === 3 ? 0.4 : 0.22, type: 'sine', fStart: freq * 0.5, fEnd: freq * 0.5, gainVal: 0.065, bus: 'ui' });
    });
  }

  playMagOut() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic latch click + sliding magazine drop
    this.noiseBurst(ctx, { start: now, dur: 0.03, type: 'bandpass', freqStart: 2800, freqEnd: 1600, q: 3.2, gainVal: 0.16 });
    this.tone(ctx, { start: now + 0.015, dur: 0.07, type: 'triangle', fStart: 460, fEnd: 150, gainVal: 0.13 });
    this.noiseBurst(ctx, { start: now + 0.025, dur: 0.07, type: 'bandpass', freqStart: 1200, freqEnd: 650, q: 1.5, gainVal: 0.1 });
  }

  playMagIn() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Slide in + firm crisp magwell lock *clack*
    this.noiseBurst(ctx, { start: now, dur: 0.055, type: 'bandpass', freqStart: 1100, freqEnd: 1900, q: 1.6, gainVal: 0.11 });
    this.tone(ctx, { start: now + 0.04, dur: 0.055, type: 'triangle', fStart: 240, fEnd: 680, gainVal: 0.14 });
    this.noiseBurst(ctx, { start: now + 0.042, dur: 0.028, type: 'bandpass', freqStart: 3200, freqEnd: 2200, q: 3.4, gainVal: 0.18 });
  }

  playBoltRack() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp metallic two-beat *chik-clak* charging handle pull & snap
    this.noiseBurst(ctx, { start: now, dur: 0.068, type: 'bandpass', freqStart: 2200, freqEnd: 3100, q: 3.0, gainVal: 0.16 });
    this.tone(ctx, { start: now, dur: 0.045, type: 'square', fStart: 540, fEnd: 780, gainVal: 0.045 });
    this.noiseBurst(ctx, { start: now + 0.095, dur: 0.062, type: 'bandpass', freqStart: 3600, freqEnd: 2200, q: 3.4, gainVal: 0.22 });
    this.tone(ctx, { start: now + 0.095, dur: 0.042, type: 'triangle', fStart: 880, fEnd: 320, gainVal: 0.09 });
  }

  playPinPull() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.noiseBurst(ctx, { start: now, dur: 0.045, type: 'bandpass', freqStart: 3600, freqEnd: 2400, q: 3.5, gainVal: 0.14 });
    this.tone(ctx, { start: now + 0.03, dur: 0.06, type: 'triangle', fStart: 1550, fEnd: 2650, gainVal: 0.11 });
  }

  playGrenadeBounce() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const r = 0.92 + Math.random() * 0.2;
    this.tone(ctx, { start: now, dur: 0.06, type: 'sine', fStart: 560 * r, fEnd: 210, gainVal: 0.11, bus: 'env' });
    this.tone(ctx, { start: now, dur: 0.05, type: 'triangle', fStart: 1850 * r, fEnd: 1100, gainVal: 0.045, bus: 'env' });
  }

  playFlashbang(intensity = 1.0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const k = Math.max(0.25, intensity);
    // Sharp concussive crack + low pressure thump
    this.noiseBurst(ctx, { start: now, dur: 0.26, type: 'highpass', freqStart: 950, freqEnd: 420, gainVal: 0.68 * k, rev: 0.5 });
    this.tone(ctx, { start: now, dur: 0.18, type: 'sine', fStart: 150, fEnd: 42, gainVal: 0.32 * k });

    // Classic CS dual-tone ear-ring (scales smoothly with look angle)
    if (intensity > 0.2) {
      const dur = 1.2 + intensity * 1.9;
      this.tone(ctx, { start: now, dur, type: 'sine', fStart: 3420, fEnd: 3360, gainVal: 0.08 * intensity });
      this.tone(ctx, { start: now, dur: dur * 0.75, type: 'sine', fStart: 4860, fEnd: 4800, gainVal: 0.028 * intensity });
    }
  }

  playSmokePop() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.tone(ctx, { start: now, dur: 0.05, type: 'triangle', fStart: 1300, fEnd: 480, gainVal: 0.12, bus: 'env' });
    this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now + 0.02, dur: 1.0, type: 'bandpass', freqStart: 1850, freqEnd: 580, q: 0.75, gainVal: 0.32, attack: 0.03, bus: 'env', rev: 0.2 });
  }

  playPyroIgnite() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Multi-shard glass shatter pings
    [2400, 3150, 1980, 3780].forEach((f, i) => {
      this.tone(ctx, { start: now + i * 0.012, dur: 0.065, type: 'triangle', fStart: f, fEnd: f * 0.48, gainVal: 0.095 });
    });
    // Warm roaring fuel ignition *fwoosh*
    this.noiseBurst(ctx, { buffer: this.pinkBuffer, start: now + 0.015, dur: 0.85, type: 'lowpass', freqStart: 2800, freqEnd: 290, gainVal: 0.56, attack: 0.025, bus: 'env', rev: 0.32 });
    this.tone(ctx, { start: now + 0.015, dur: 0.28, type: 'sine', fStart: 120, fEnd: 38, gainVal: 0.26, bus: 'env' });
  }
}

export const sound = new SoundEngine();
