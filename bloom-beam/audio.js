// Bloom Beam — Procedural WebAudio Garden Sound Engine
// Strictly unlocks AudioContext ONLY on first user gesture (Poki / Safari compliant).

(function (root) {
  'use strict';

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66]; // C5..D6

  let ctx = null;
  let userMuted = false;
  let portalMuted = false;

  function ensureContext() {
    if (userMuted || portalMuted) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (_) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, gainPeak, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const BloomAudio = {
    unlock() {
      ensureContext();
    },

    setUserMuted(m) {
      userMuted = !!m;
    },

    isUserMuted() {
      return userMuted;
    },

    setPortalMuted(m) {
      portalMuted = !!m;
    },

    isMuted() {
      return userMuted || portalMuted;
    },

    playRotate(isSplitter) {
      if (isSplitter) {
        tone(880, 0.09, 'sine', 0.11, 0);
        tone(1318.5, 0.11, 'triangle', 0.07, 0.02);
      } else {
        tone(340, 0.07, 'triangle', 0.14, 0);
        tone(510, 0.06, 'sine', 0.08, 0.015);
      }
    },

    playBloom(comboIndex = 0) {
      const f = PENTATONIC[Math.min(comboIndex, PENTATONIC.length - 1)];
      tone(f, 0.28, 'sine', 0.16, 0);
      tone(f * 2, 0.18, 'triangle', 0.06, 0.02);
    },

    playBell() {
      tone(987.77, 0.35, 'sine', 0.12, 0);
      tone(1479.98, 0.28, 'sine', 0.07, 0.03);
    },

    playHint() {
      tone(659.25, 0.14, 'sine', 0.1, 0);
      tone(783.99, 0.18, 'sine', 0.1, 0.08);
    },

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((n, idx) => {
        tone(n, 0.34, 'sine', 0.15, idx * 0.075);
        tone(n * 1.5, 0.22, 'triangle', 0.05, idx * 0.075 + 0.02);
      });
    },
  };

  root.BloomAudio = BloomAudio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
