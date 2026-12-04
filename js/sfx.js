// Lightweight Web Audio API Synthesizer for arcade SFX (zero external audio files needed)
window.SFX = (() => {
  let ctx = null;
  let enabled = true;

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

  function beep({ freq = 440, endFreq = null, type = 'square', duration = 0.08, gain = 0.08, delay = 0 }) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  return {
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    shoot() {
      beep({ freq: 520, endFreq: 240, type: 'triangle', duration: 0.045, gain: 0.04 });
    },
    hit() {
      beep({ freq: 220, endFreq: 110, type: 'sawtooth', duration: 0.05, gain: 0.045 });
    },
    good() {
      beep({ freq: 523, endFreq: 784, type: 'sine', duration: 0.12, gain: 0.08 });
    },
    bad() {
      beep({ freq: 210, endFreq: 95, type: 'sawtooth', duration: 0.16, gain: 0.08 });
    },
    coin() {
      beep({ freq: 880, type: 'sine', duration: 0.06, gain: 0.06 });
      beep({ freq: 1320, type: 'sine', duration: 0.09, gain: 0.06, delay: 0.05 });
    },
    levelUp() {
      [523, 659, 784, 1046].forEach((f, i) => {
        beep({ freq: f, type: 'triangle', duration: 0.11, gain: 0.07, delay: i * 0.06 });
      });
    },
    gacha() {
      [440, 554, 659, 880, 1108].forEach((f, i) => {
        beep({ freq: f, type: 'sine', duration: 0.12, gain: 0.08, delay: i * 0.055 });
      });
    },
    boom() {
      beep({ freq: 140, endFreq: 35, type: 'sawtooth', duration: 0.25, gain: 0.1 });
    }
  };
})();
