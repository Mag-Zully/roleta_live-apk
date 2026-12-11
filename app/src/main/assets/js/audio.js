// =========================================================================
// WEBAUDIO ENGINE (Lofi-Ação em loop + Efeitos de Rank F a SSS)
// =========================================================================
const SoundEngine = {
  ctx: null,
  muted: false,
  bgmMuted: false,
  bgmGain: null,
  bgmTimer: null,
  bgmStep: 0,
  bgmRunning: false,
  noiseBuffer: null,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = (this.muted || this.bgmMuted) ? 0 : 0.72;
        this.bgmGain.connect(this.ctx.destination);

        const sr = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, sr * 0.5, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (!this.bgmRunning && !this.bgmMuted && !this.muted) this.startBgm();
      }).catch(() => {});
    }
    if (this.ctx && this.ctx.state === 'running' && !this.bgmRunning && !this.bgmMuted && !this.muted) {
      this.startBgm();
    }
  },

  updateBgmGain(level = null) {
    if (!this.ctx || !this.bgmGain) return;
    const target = (this.muted || this.bgmMuted) ? 0 : (level !== null ? level : 0.72);
    this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  },

  duckBgm(ms = 4200) {
    if (!this.ctx || !this.bgmGain || this.muted || this.bgmMuted) return;
    this.updateBgmGain(0.10);
    setTimeout(() => this.updateBgmGain(0.72), ms);
  },

  startBgm() {
    if (this.bgmRunning || this.muted || this.bgmMuted) return;
    if (!this.ctx) { this.init(); return; }
    this.bgmRunning = true;
    this.updateBgmGain(0.72);

    const chords = [
      [220.0, 261.63, 329.63, 392.0, 493.88],
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 329.63, 349.23],
      [164.81, 246.94, 293.66, 392.0]
    ];
    const bassRoots = [110.0, 87.31, 73.42, 82.41];
    const leadMotifs = [
      [659.25, 0, 587.33, 523.25, 0, 493.88, 523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0, 587.33, 0],
      [523.25, 0, 659.25, 0, 587.33, 523.25, 440.0, 0, 493.88, 0, 523.25, 0, 659.25, 0, 440.0, 0],
      [880.0, 0, 783.99, 659.25, 0, 587.33, 523.25, 0, 587.33, 0, 659.25, 0, 493.88, 0, 440.0, 0],
      [659.25, 0, 0, 523.25, 587.33, 0, 659.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 0, 440.0, 0]
    ];

    const tickBgm = () => {
      if (!this.bgmRunning || this.muted || this.bgmMuted || !this.ctx) return;
      if (this.ctx.state === 'suspended') { this.bgmTimer = setTimeout(tickBgm, 166); return; }

      const now = this.ctx.currentTime;
      const step = this.bgmStep % 16;
      const bar = Math.floor(this.bgmStep / 16) % 4;
      const phrase = Math.floor(this.bgmStep / 64) % 4;

      if (step === 0 || (bar === 3 && step === 10)) {
        const chord = chords[bar];
        const dur = step === 0 ? 1.55 : 0.7;
        chord.forEach((freq) => {
          const osc = this.ctx.createOscillator();
          const filt = this.ctx.createBiquadFilter();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(920, now);
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.11, now + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, now + dur);
          osc.connect(filt); filt.connect(g); g.connect(this.bgmGain);
          osc.start(now); osc.stop(now + dur + 0.05);
        });
      }

      if (step === 0 || step === 3 || step === 6 || step === 10 || step === 14) {
        const bOsc = this.ctx.createOscillator();
        const bFilt = this.ctx.createBiquadFilter();
        const bGain = this.ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassRoots[bar] * (step === 14 ? 1.5 : 1), now);
        bFilt.type = 'lowpass';
        bFilt.frequency.setValueAtTime(340, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.32, now + 0.015);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        bOsc.connect(bFilt); bFilt.connect(bGain); bGain.connect(this.bgmGain);
        bOsc.start(now); bOsc.stop(now + 0.3);
      }

      if (step === 0 || step === 6 || step === 10 || (bar % 2 === 1 && step === 14)) {
        const kOsc = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(128, now);
        kOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kGain.gain.setValueAtTime(0.45, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        kOsc.connect(kGain); kGain.connect(this.bgmGain);
        kOsc.start(now); kOsc.stop(now + 0.19);
      }

      if ((step === 4 || step === 12) && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1600, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        src.connect(filt); filt.connect(g); g.connect(this.bgmGain);
        src.start(now); src.stop(now + 0.15);
      }

      if (step % 2 === 0 && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.setValueAtTime(7200, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(step % 4 === 2 ? 0.045 : 0.025, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        src.connect(filt); filt.connect(g); g.connect(this.bgmGain);
        src.start(now); src.stop(now + 0.05);
      }

      if (bar === 1 || bar === 3) {
        const note = leadMotifs[phrase][step];
        if (note > 0) {
          const mOsc = this.ctx.createOscillator();
          const mFilt = this.ctx.createBiquadFilter();
          const mGain = this.ctx.createGain();
          mOsc.type = 'sine';
          mOsc.frequency.setValueAtTime(note, now);
          mFilt.type = 'lowpass';
          mFilt.frequency.setValueAtTime(1800, now);
          mGain.gain.setValueAtTime(0.001, now);
          mGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
          mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          mOsc.connect(mFilt); mFilt.connect(mGain); mGain.connect(this.bgmGain);
          mOsc.start(now); mOsc.stop(now + 0.36);
        }
      }

      this.bgmStep++;
      this.bgmTimer = setTimeout(tickBgm, 166.6);
    };

    tickBgm();
  },

  stopBgm() {
    this.bgmRunning = false;
    if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
  },

  playTick(pitch = 720) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, this.ctx.currentTime + 0.035);
      gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(); osc.stop(this.ctx.currentTime + 0.045);
    } catch (e) {}
  },

  playLanding(rarity) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const freqs = rarity === 'Mítico' ? [261.6, 329.6, 392.0, 523.2, 659.2]
        : rarity === 'Lendário' ? [293.7, 369.9, 440.0, 587.3]
        : rarity === 'Épico' ? [261.6, 311.1, 392.0] : [220, 277.2];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
        osc.type = rarity === 'Mítico' || rarity === 'Lendário' ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        gain.gain.setValueAtTime(0.001, now + idx * 0.055);
        gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.45);
        osc.connect(gain); gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.055); osc.stop(now + idx * 0.055 + 0.5);
      });
    } catch (e) {}
  },

  playFartSound() {
    if (!this.ctx) return;
    this.duckBgm(1800);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.9);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(32, now);
    lfo.frequency.linearRampToValueAtTime(16, now + 0.9);
    lfoGain.gain.setValueAtTime(38, now);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(780, now);
    filt.frequency.exponentialRampToValueAtTime(380, now + 0.9);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.85, now + 0.04);
    gain.gain.setValueAtTime(0.75, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(filt); filt.connect(gain); gain.connect(this.ctx.destination);
    osc.start(now); lfo.start(now);
    osc.stop(now + 0.98); lfo.stop(now + 0.98);

    if (this.noiseBuffer) {
      const ns = this.ctx.createBufferSource();
      ns.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.setValueAtTime(520, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.45, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      ns.connect(nf); nf.connect(ng); ng.connect(this.ctx.destination);
      ns.start(now); ns.stop(now + 0.8);
    }
  },

  playPhonkDrop() {
    if (!this.ctx) return;
    this.duckBgm(4600);
    const now = this.ctx.currentTime;
    const stepSec = 0.111;
    const cowbellNotes = [
      523.25, 0, 523.25, 622.25, 587.33, 0, 523.25, 0,
      783.99, 0, 622.25, 0, 587.33, 523.25, 466.16, 0,
      523.25, 0, 523.25, 622.25, 587.33, 0, 783.99, 0,
      932.33, 0, 783.99, 622.25, 587.33, 0, 523.25, 0
    ];

    for (let i = 0; i < 32; i++) {
      const t = now + i * stepSec;
      if ([0, 6, 8, 14, 16, 22, 24, 30].includes(i)) {
        const k = this.ctx.createOscillator(), kg = this.ctx.createGain();
        k.type = 'sine';
        k.frequency.setValueAtTime(160, t);
        k.frequency.exponentialRampToValueAtTime(40, t + 0.16);
        kg.gain.setValueAtTime(0.42, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        k.connect(kg); kg.connect(this.ctx.destination);
        k.start(t); k.stop(t + 0.24);
      }
      if ([4, 12, 20, 28].includes(i) && this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'highpass'; f.frequency.setValueAtTime(1200, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        src.connect(f); f.connect(g); g.connect(this.ctx.destination);
        src.start(t); src.stop(t + 0.15);
      }
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'highpass'; f.frequency.setValueAtTime(8500, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.06, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
        src.connect(f); f.connect(g); g.connect(this.ctx.destination);
        src.start(t); src.stop(t + 0.045);
      }
      const note = cowbellNotes[i];
      if (note > 0) {
        [1, 1.48].forEach((mult) => {
          const c = this.ctx.createOscillator(), cf = this.ctx.createBiquadFilter(), cg = this.ctx.createGain();
          c.type = 'square';
          c.frequency.setValueAtTime(note * mult, t);
          cf.type = 'bandpass'; cf.frequency.setValueAtTime(1150, t); cf.Q.setValueAtTime(2.5, t);
          cg.gain.setValueAtTime(0.14, t);
          cg.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
          c.connect(cf); cf.connect(cg); cg.connect(this.ctx.destination);
          c.start(t); c.stop(t + 0.21);
        });
      }
    }
  },

  playRankTheme(rank) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      if (rank === 'F') {
        this.playFartSound();
      } else if (rank === 'SSS') {
        this.playPhonkDrop();
      } else if (rank === 'D' || rank === 'C') {
        this.duckBgm(1800);
        [311.1, 293.7, 277.2, 246.9].forEach((f, idx) => {
          const o = this.ctx.createOscillator(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, now + idx * 0.24);
          if (idx === 3) o.frequency.exponentialRampToValueAtTime(210, now + idx * 0.24 + 0.45);
          fl.type = 'lowpass'; fl.frequency.setValueAtTime(1400, now);
          g.gain.setValueAtTime(0.52, now + idx * 0.24);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.24 + (idx === 3 ? 0.5 : 0.26));
          o.connect(fl); fl.connect(g); g.connect(this.ctx.destination);
          o.start(now + idx * 0.24); o.stop(now + idx * 0.24 + 0.52);
        });
      } else if (rank === 'B' || rank === 'A') {
        this.duckBgm(2000);
        [392.0, 493.9, 587.3, 784.0].forEach((f, idx) => {
          const o = this.ctx.createOscillator(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, now + idx * 0.1);
          fl.type = 'lowpass'; fl.frequency.setValueAtTime(2400, now);
          g.gain.setValueAtTime(0.52, now + idx * 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.65);
          o.connect(fl); fl.connect(g); g.connect(this.ctx.destination);
          o.start(now + idx * 0.1); o.stop(now + idx * 0.1 + 0.7);
        });
      } else {
        this.duckBgm(2600);
        [293.7, 369.9, 440.0, 587.3, 739.9, 880.0].forEach((f, idx) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, now + idx * 0.085);
          const fl = this.ctx.createBiquadFilter();
          fl.type = 'lowpass'; fl.frequency.setValueAtTime(2600, now);
          g.gain.setValueAtTime(0.55, now + idx * 0.085);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.8);
          o.connect(fl); fl.connect(g); g.connect(this.ctx.destination);
          o.start(now + idx * 0.085); o.stop(now + idx * 0.085 + 0.85);
        });
      }
    } catch (e) {}
  }
};
