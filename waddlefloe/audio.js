// Waddlefloe — Procedural WebAudio Winter Sound Engine
// Strictly unlocks AudioContext ONLY on first user gesture (Poki / Safari / iOS compliant).

(function (root) {
  'use strict';

  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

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

  function tone(freqStart, freqEnd, duration, type, gainPeak, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const FrostyAudio = {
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

    playSlide() {
      tone(620, 920, 0.11, 'sine', 0.08, 0);
      tone(1240, 1560, 0.09, 'triangle', 0.04, 0.015);
    },

    playStop() {
      tone(220, 110, 0.08, 'triangle', 0.13, 0);
      tone(340, 190, 0.05, 'sine', 0.06, 0);
    },

    playBlocked() {
      tone(190, 130, 0.09, 'triangle', 0.09, 0);
    },

    playPush() {
      tone(260, 420, 0.12, 'triangle', 0.12, 0);
      tone(520, 310, 0.11, 'sine', 0.07, 0.06);
    },

    playCrack() {
      tone(1180, 480, 0.08, 'triangle', 0.11, 0);
      tone(340, 560, 0.12, 'sine', 0.08, 0.045);
    },

    playBoing(bounceIdx = 0) {
      const base = PENTATONIC[Math.min(bounceIdx, PENTATONIC.length - 1)];
      tone(base * 0.65, base * 1.15, 0.14, 'sine', 0.15, 0);
      tone(base * 1.15, base * 0.95, 0.12, 'triangle', 0.07, 0.07);
    },

    playFish(comboIdx = 0) {
      const f = PENTATONIC[Math.min(comboIdx + 2, PENTATONIC.length - 1)];
      tone(f, f, 0.22, 'sine', 0.15, 0);
      tone(f * 1.5, f * 1.5, 0.18, 'triangle', 0.08, 0.045);
    },

    playLockedGoal() {
      tone(392, 330, 0.1, 'triangle', 0.1, 0);
      tone(330, 293.66, 0.12, 'triangle', 0.09, 0.09);
    },

    playUndo() {
      tone(480, 340, 0.09, 'sine', 0.09, 0);
    },

    playHint(stuck = false) {
      if (stuck) {
        tone(440, 349.23, 0.14, 'triangle', 0.1, 0);
        tone(349.23, 293.66, 0.18, 'triangle', 0.09, 0.1);
      } else {
        tone(659.25, 659.25, 0.13, 'sine', 0.1, 0);
        tone(880.0, 880.0, 0.18, 'sine', 0.1, 0.08);
      }
    },

    playWin() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, idx) => {
        tone(n, n, 0.3, 'sine', 0.14, idx * 0.075);
        tone(n * 1.5, n * 1.5, 0.2, 'triangle', 0.05, idx * 0.075 + 0.02);
      });
    },
  };

  root.FrostyAudio = FrostyAudio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
