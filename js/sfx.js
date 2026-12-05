// Enhanced Web Audio API Synthesizer with pentatonic combo scaling, smash, pour, and fanfare
window.SFX = (() => {
  let ctx = null;
  let enabled = true;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  function getCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function beep({ freq = 440, endFreq = null, type = 'square', duration = 0.08, gain = 0.075, delay = 0 }) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  return {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    click() {
      beep({ freq: 660, endFreq: 880, type: 'sine', duration: 0.035, gain: 0.04 });
    },
    shoot() {
      beep({ freq: 540, endFreq: 240, type: 'triangle', duration: 0.045, gain: 0.04 });
    },
    hit() {
      beep({ freq: 230, endFreq: 105, type: 'sawtooth', duration: 0.05, gain: 0.045 });
    },
    good() {
      beep({ freq: 523, endFreq: 784, type: 'sine', duration: 0.11, gain: 0.075 });
    },
    bad() {
      beep({ freq: 210, endFreq: 90, type: 'sawtooth', duration: 0.16, gain: 0.08 });
    },
    coin() {
      beep({ freq: 880, type: 'sine', duration: 0.06, gain: 0.055 });
      beep({ freq: 1320, type: 'sine', duration: 0.09, gain: 0.055, delay: 0.05 });
    },
    combo(step = 1) {
      const f = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, step - 1))];
      beep({ freq: f, endFreq: f * 1.25, type: 'triangle', duration: 0.12, gain: 0.075 });
    },
    pour() {
      beep({ freq: 340, endFreq: 560, type: 'sine', duration: 0.09, gain: 0.05 });
      beep({ freq: 480, endFreq: 720, type: 'sine', duration: 0.09, gain: 0.05, delay: 0.06 });
    },
    smash() {
      beep({ freq: 260, endFreq: 55, type: 'sawtooth', duration: 0.18, gain: 0.09 });
      beep({ freq: 720, endFreq: 180, type: 'square', duration: 0.09, gain: 0.05, delay: 0.03 });
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        beep({ freq: f, type: 'triangle', duration: 0.11, gain: 0.07, delay: i * 0.055 });
      });
    },
    gacha() {
      [440, 554, 659, 880, 1108, 1318].forEach((f, i) => {
        beep({ freq: f, type: 'sine', duration: 0.12, gain: 0.075, delay: i * 0.05 });
      });
    },
    boom() {
      beep({ freq: 150, endFreq: 32, type: 'sawtooth', duration: 0.26, gain: 0.1 });
    }
  };
})();
