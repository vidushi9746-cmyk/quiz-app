// Pure Web Audio API sound synthesizer — zero external assets required
const SoundFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('qb_muted') === 'true';

  function getCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.12, delay = 0) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('qb_muted', String(muted));
      if (!muted) this.click();
      return muted;
    },
    click() {
      tone(540, 0.06, 'triangle', 0.08);
    },
    join() {
      tone(523.25, 0.11, 'sine', 0.09, 0);
      tone(659.25, 0.14, 'sine', 0.09, 0.07);
    },
    ready() {
      tone(440, 0.09, 'triangle', 0.08, 0);
      tone(554.37, 0.09, 'triangle', 0.08, 0.1);
      tone(659.25, 0.16, 'triangle', 0.1, 0.2);
    },
    tick(urgent = false) {
      tone(urgent ? 880 : 620, urgent ? 0.08 : 0.045, urgent ? 'square' : 'sine', urgent ? 0.06 : 0.04);
    },
    lock() {
      tone(493.88, 0.07, 'triangle', 0.09, 0);
      tone(739.99, 0.12, 'triangle', 0.08, 0.05);
    },
    correct(streak = 1) {
      const boost = Math.min(streak - 1, 4) * 35;
      tone(523.25 + boost, 0.12, 'triangle', 0.11, 0);
      tone(659.25 + boost, 0.14, 'triangle', 0.11, 0.08);
      tone(783.99 + boost, 0.22, 'triangle', 0.12, 0.16);
    },
    wrong() {
      tone(240, 0.14, 'sawtooth', 0.07, 0);
      tone(185, 0.22, 'sawtooth', 0.07, 0.1);
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, 0.28, 'triangle', 0.11, i * 0.11));
      tone(1046.5, 0.55, 'sine', 0.1, 0.48);
    },
  };
})();
