// Synthesized Retro CS 1.6 / Windows XP Sound Engine (Web Audio API)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.masterVol = 0.8;
    this.sfxVol = 1.0;
    this.uiVol = 0.85;
    this.envVol = 0.9;
    this.masterGain = null;
    this.sfxGain = null;
    this.uiGain = null;
    this.envGain = null;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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

  createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  playShot(weapon, volume = 0.35) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (weapon === 'knife') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, now);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.13);
      return;
    }

    // Gun noise burst
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const gain = ctx.createGain();

    if (weapon === 'awp') {
      filter.frequency.setValueAtTime(2800, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.55);
      gain.gain.setValueAtTime(0.8 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.4);
      oscGain.gain.setValueAtTime(0.55 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.46);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.66);
    } else if (weapon === 'shotgun') {
      // Booming 12-gauge double-barrel shotgun blast
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.42);
      gain.gain.setValueAtTime(0.82 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(26, now + 0.28);
      oscGain.gain.setValueAtTime(0.6 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.34);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.5);
    } else if (weapon === 'sa1216') {
      // Punchy rapid-cycling 12-gauge auto shotgun thump
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.28);
      gain.gain.setValueAtTime(0.66 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(128, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.2);
      oscGain.gain.setValueAtTime(0.46 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.23);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.32);
    } else if (weapon === 'fcar') {
      // Crisp tactical 7.62 carbine crack
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      gain.gain.setValueAtTime(0.46 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.08);
      oscGain.gain.setValueAtTime(0.24 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.095);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.17);
    } else if (weapon === 'lewis') {
      // Deep heavy chugging LMG thump
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2100, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + 0.22);
      gain.gain.setValueAtTime(0.56 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.type = 'square';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
      oscGain.gain.setValueAtTime(0.32 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.14);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.25);
    } else if (weapon === 'lh1') {
      // Sharp loud semi-auto DMR bark
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3800, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.26);
      gain.gain.setValueAtTime(0.62 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      oscGain.gain.setValueAtTime(0.38 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.17);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.29);
    } else if (weapon === 'p90') {
      // Crisp high-RPM 5.7mm P90 crack
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(640, now + 0.095);
      filter.Q.setValueAtTime(0.85, now);
      gain.gain.setValueAtTime(0.4 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(205, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.055);
      oscGain.gain.setValueAtTime(0.2 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.065);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.115);
    } else if (weapon === 'v9s') {
      // Crisp tight suppressed pistol *phut-tick*
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1750, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.07);
      filter.Q.setValueAtTime(1.25, now);
      gain.gain.setValueAtTime(0.28 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.045);
      oscGain.gain.setValueAtTime(0.14 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.055);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.09);
    } else if (weapon === 'm11') {
      // Tight suppressed MAC-11 rapid pneumatic pop
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.065);
      filter.Q.setValueAtTime(1.1, now);
      gain.gain.setValueAtTime(0.3 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.04);
      oscGain.gain.setValueAtTime(0.16 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.05);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.08);
    } else if (weapon === 'deagle') {
      filter.frequency.setValueAtTime(3400, now);
      filter.frequency.exponentialRampToValueAtTime(300, now + 0.28);
      gain.gain.setValueAtTime(0.55 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      oscGain.gain.setValueAtTime(0.4 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.2);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.32);
    } else {
      // AK-47 crisp punch
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
      gain.gain.setValueAtTime(0.45 * volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.08);
      oscGain.gain.setValueAtTime(0.22 * volume, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(oscGain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.1);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  playHit(headshot = false) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (headshot) {
      // Classic metallic HS *dink*
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1900, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  playStep() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340 + Math.random() * 140, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(filter).connect(gain).connect(this.bus('env'));
    src.start(now);
    src.stop(now + 0.07);
  }

  playDownload() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sketchy Windows 98 download chime
    [660, 880, 1180].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.07, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.09);
      osc.connect(gain).connect(this.bus('ui'));
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.1);
    });
  }

  playToggle(on) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 520 : 380, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 860 : 220, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.bus('ui'));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playTrialAlarm() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dramatic server admin alert
    [520, 740, 520].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.11, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.16);
      osc.connect(gain).connect(this.bus('ui'));
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.17);
    });
  }

  playBanhammer() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Thunderous gavel slam
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.5);
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain).connect(this.bus('ui'));
    osc.start(now);
    osc.stop(now + 0.66);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.45);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.5, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(nGain).connect(this.bus('ui'));
    src.start(now);
    src.stop(now + 0.52);
  }

  playInnocent() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554, 659].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.12, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.28);
      osc.connect(gain).connect(this.bus('ui'));
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.3);
    });
  }

  playKill() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(980, now + 0.05);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.bus('ui'));
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playBombBeep(urgent = false) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(urgent ? 3100 : 2450, now);
    gain.gain.setValueAtTime(urgent ? 0.085 : 0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.bus('env'));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playPlantKey() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200 + Math.random() * 600, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain).connect(this.bus('env'));
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playDefuseTick() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.06);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.bus('env'));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playExplosion() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep sub boom
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.9);
    oGain.gain.setValueAtTime(0.65, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    osc.connect(oGain).connect(this.bus('env'));
    osc.start(now);
    osc.stop(now + 1.05);

    // Filtered blast noise
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.95);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.7, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    src.connect(filter).connect(nGain).connect(this.bus('env'));
    src.start(now);
    src.stop(now + 1.02);
  }

  playRoundEnd(ctWon = true) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = ctWon ? [523, 659, 784] : [392, 349, 311];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.11, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.28);
      osc.connect(gain).connect(this.bus('ui'));
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.3);
    });
  }

  playMagOut() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.bus('sfx'));
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playMagIn() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.bus('sfx'));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playBoltRack() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic pull back + snap forward
    [0, 0.09].forEach((delay, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(idx === 0 ? 2200 : 3000, now + delay);
      filter.Q.setValueAtTime(3.0, now + delay);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.075);
      src.connect(filter).connect(gain).connect(this.bus('sfx'));
      src.start(now + delay);
      src.stop(now + delay + 0.08);
    });
  }

  playPinPull() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.bus('sfx'));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playGrenadeBounce() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(this.bus('env'));
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playFlashbang(intensity = 1.0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sharp percussive pop
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.62 * Math.max(0.25, intensity), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    src.connect(filter).connect(nGain).connect(this.bus('sfx'));
    src.start(now);
    src.stop(now + 0.28);

    // Classic CS ear-ring tone (scales with how directly you stared at it!)
    if (intensity > 0.2) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(3400, now);
      const dur = 1.2 + intensity * 1.8;
      gain.gain.setValueAtTime(0.09 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain).connect(this.bus('sfx'));
      osc.start(now);
      osc.stop(now + dur + 0.05);
    }
  }

  playSmokePop() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Pressurized hiss burst matching M18 smoke canister ignition
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.9);
    filter.Q.setValueAtTime(0.8, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(filter).connect(gain).connect(this.bus('env'));
    src.start(now);
    src.stop(now + 0.98);
  }

  playPyroIgnite() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Quick glass shatter pop
    const crack = ctx.createOscillator();
    const cGain = ctx.createGain();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(2200, now);
    crack.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    crack.connect(cGain).connect(this.bus('sfx'));
    crack.start(now);
    crack.stop(now + 0.1);

    // Warm whoosh ignition roar
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.72);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    src.connect(filter).connect(gain).connect(this.bus('env'));
    src.start(now);
    src.stop(now + 0.8);
  }
}

export const sound = new SoundEngine();
