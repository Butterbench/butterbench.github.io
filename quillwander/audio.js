// Quillwander — Procedural WebAudio Woodland Marimba / Kalimba Sound Engine
// Strictly unlocks AudioContext ONLY on first user gesture (Poki / Safari / iOS compliant).

(function (root) {
  'use strict';

  // Warm C-major pentatonic spanning two octaves for climbing marimba trail notes
  const SCALE = [
    261.63, 293.66, 329.63, 392.0, 440.0,
    523.25, 587.33, 659.25, 783.99, 880.0,
    1046.5, 1174.66, 1318.51,
  ];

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

  function marimbaNote(freq, duration, gainPeak, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;

    // Warm woody fundamental (sine) + crisp mallet overtone (triangle at 2x)
    const osc1 = ac.createOscillator();
    const g1 = ac.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc1.connect(g1);
    g1.connect(ac.destination);
    osc1.start(now);
    osc1.stop(now + duration + 0.02);

    const osc2 = ac.createOscillator();
    const g2 = ac.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.exponentialRampToValueAtTime(gainPeak * 0.22, now + 0.005);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.45);
    osc2.connect(g2);
    g2.connect(ac.destination);
    osc2.start(now);
    osc2.stop(now + duration * 0.5 + 0.02);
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
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const AcornAudio = {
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

    playStep(stepIndex = 0) {
      const idx = Math.max(0, stepIndex) % SCALE.length;
      marimbaNote(SCALE[idx], 0.16, 0.12, 0);
    },

    playNumber(num = 1) {
      const idx = Math.min(SCALE.length - 2, Math.max(3, num + 3));
      marimbaNote(SCALE[idx], 0.22, 0.14, 0);
      marimbaNote(SCALE[Math.min(SCALE.length - 1, idx + 2)], 0.22, 0.09, 0.055);
    },

    playTwin(completed = false) {
      if (completed) {
        marimbaNote(659.25, 0.18, 0.13, 0);
        marimbaNote(880.0, 0.22, 0.12, 0.05);
      } else {
        marimbaNote(523.25, 0.14, 0.11, 0);
        marimbaNote(587.33, 0.14, 0.08, 0.045);
      }
    },

    playBurrow() {
      tone(340, 210, 0.1, 'sine', 0.12, 0);
      tone(280, 620, 0.15, 'sine', 0.12, 0.07);
      marimbaNote(783.99, 0.16, 0.08, 0.11);
    },

    playBacktrack(stepIndex = 0) {
      const idx = Math.max(0, Math.min(SCALE.length - 1, stepIndex));
      const f = SCALE[idx];
      tone(f * 1.04, f * 0.78, 0.085, 'sine', 0.085, 0);
    },

    playBlocked() {
      tone(220, 155, 0.09, 'triangle', 0.09, 0);
    },

    playLockedGoal() {
      tone(392, 330, 0.09, 'triangle', 0.09, 0);
      tone(330, 293.66, 0.11, 'triangle', 0.08, 0.08);
    },

    playHint(stuck = false) {
      if (stuck) {
        tone(440, 349.23, 0.13, 'triangle', 0.09, 0);
        tone(349.23, 293.66, 0.16, 'triangle', 0.08, 0.09);
      } else {
        marimbaNote(659.25, 0.18, 0.11, 0);
        marimbaNote(880.0, 0.22, 0.12, 0.08);
      }
    },

    playWin() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      chord.forEach((f, idx) => {
        marimbaNote(f, 0.36, 0.14, idx * 0.07);
      });
    },
  };

  root.AcornAudio = AcornAudio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
