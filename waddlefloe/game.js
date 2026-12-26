// Waddlefloe — Storybook Winter Canvas Renderer & Interactive Controller
(function () {
  'use strict';

  const {
    DIRS,
    DR,
    DC,
    parseLevel,
    cloneState,
    simulateMove,
    solveFromState,
  } = window.FrostyEngine;
  const { WORLDS, LEVELS } = window.FrostyLevels;
  const Daily = window.FrostyDaily;
  const Portal = window.PortalAdapter;
  const AudioFX = window.FrostyAudio;

  const STORAGE_KEY = 'frosty_pip_progress_v1';

  // DOM references
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const stageWrap = document.getElementById('stage-wrap');

  const hudLevel = document.getElementById('hud-level');
  const hudWorld = document.getElementById('hud-world');
  const hudName = document.getElementById('hud-name');
  const hudMoves = document.getElementById('hud-moves');
  const hudFishPill = document.getElementById('hud-fish-pill');
  const hudFish = document.getElementById('hud-fish');
  const tipStrip = document.getElementById('tip-strip');

  const overlayTitle = document.getElementById('overlay-title');
  const overlayWin = document.getElementById('overlay-win');
  const overlayMap = document.getElementById('overlay-map');
  const titleProgress = document.getElementById('title-progress');
  const winHeading = document.getElementById('win-heading');
  const winStars = document.getElementById('win-stars');
  const winBadge = document.getElementById('win-badge');
  const winStreak = document.getElementById('win-streak');
  const winStats = document.getElementById('win-stats');
  const mapContent = document.getElementById('map-content');

  const btnStart = document.getElementById('btn-start');
  const btnDaily = document.getElementById('btn-daily');
  const btnDailyLabel = document.getElementById('btn-daily-label');
  const btnModeToggle = document.getElementById('btn-mode-toggle');
  const btnMapDaily = document.getElementById('btn-map-daily');
  const mapDailyTitle = document.getElementById('map-daily-title');
  const mapDailyStatus = document.getElementById('map-daily-status');
  const btnCopyResult = document.getElementById('btn-copy-result');
  const btnNext = document.getElementById('btn-next');
  const btnReplay = document.getElementById('btn-replay');
  const btnHint = document.getElementById('btn-hint');
  const btnUndo = document.getElementById('btn-undo');
  const btnReset = document.getElementById('btn-reset');
  const btnMute = document.getElementById('btn-mute');
  const btnLevels = document.getElementById('btn-levels');
  const btnCloseMap = document.getElementById('btn-close-map');

  // Sandbox-safe persistence
  function loadProgress() {
    let data = { stars: {}, lastLevel: 0, muted: false };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) data = JSON.parse(raw) || data;
    } catch (_) {}
    if (!data.stars || typeof data.stars !== 'object') data.stars = {};
    data.muted = Boolean(data.muted);
    if (!data.daily || typeof data.daily !== 'object') {
      data.daily = { completed: {}, streak: 0, bestStreak: 0, lastCompletedDate: null };
    }
    if (!data.daily.completed || typeof data.daily.completed !== 'object') {
      data.daily.completed = {};
    }
    return data;
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function getDailyUrlRequest() {
    try {
      const params = new URLSearchParams(window.location.search);
      if (!params.has('daily')) return null;
      const raw = (params.get('daily') || '').trim();
      if (!raw || /^(today|1|true)$/i.test(raw)) {
        return Daily.getTodayDateStr();
      }
      if (Daily.parseDateStr(raw)) return raw;
      return Daily.getTodayDateStr();
    } catch (_) {
      return null;
    }
  }

  function resolveDailyDate() {
    return getDailyUrlRequest() || Daily.getTodayDateStr();
  }

  const reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let prefersReducedMotion = !!(reducedMotionQuery && reducedMotionQuery.matches);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = !!e.matches;
    });
  }

  const progress = loadProgress();

  // Inline SVG icons (zero emojis / zero tofu boxes)
  const SVG_SOUND_ON =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>';
  const SVG_SOUND_OFF =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const SVG_CALENDAR =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  const SVG_CAMPAIGN =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

  function starSvg(filled, size) {
    const fill = filled ? '#F7B924' : '#D2DFE9';
    const stroke = filled ? '#C8840D' : '#A9BCCC';
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2 6.2 20.3l1.1-6.5L2.6 9.2l6.5-.9L12 2.4z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  }

  const TIP_ICONS = {
    slide: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
    thin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l-3 6 4 3-3 9"/></svg>',
    snowball: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8"/></svg>',
    bumper: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="5" y1="19" x2="19" y2="5"/></svg>',
    fish: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M19 12c-2.8-3.8-7.2-5-10.8-3.4L4 6.5v11l4.2-2.1C11.8 17 16.2 15.8 19 12z"/></svg>',
    warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><circle cx="12" cy="16" r="1" fill="currentColor"/></svg>',
  };

  const INTRO_CALLOUTS = {
    1: { icon: TIP_ICONS.slide, text: 'NEW: Swipe, press Arrows, or tap beside Pip to slide into the Igloo' },
    7: { icon: TIP_ICONS.thin, text: 'NEW: Cracked Ice breaks into water behind Pip — use it as a stopper!' },
    13: { icon: TIP_ICONS.snowball, text: 'NEW: Push Snowballs across the ice to create new stoppers!' },
    19: { icon: TIP_ICONS.bumper, text: 'NEW: Crystal Bumpers bounce Pip 90 degrees mid-slide!' },
    25: { icon: TIP_ICONS.fish, text: 'NEW: Collect every Golden Fish to unlock the cozy Igloo!' },
  };

  const WORLD_TIPS = {
    1: { icon: TIP_ICONS.slide, text: 'Slide across the ice and stop against snow-pines to reach the Igloo' },
    2: { icon: TIP_ICONS.thin, text: 'Cracked Ice opens into water once Pip leaves — plan your stops!' },
    3: { icon: TIP_ICONS.snowball, text: 'Slide up to a Snowball, then swipe into it again to shove it!' },
    4: { icon: TIP_ICONS.bumper, text: 'Bounce off angled Crystal Bumpers to zip around corners!' },
    5: { icon: TIP_ICONS.fish, text: 'Master Glacier — gather all Golden Fish before entering the Igloo!' },
  };

  // Game state
  let currentIdx = Math.min(progress.lastLevel || 0, LEVELS.length - 1);
  let isDailyMode = false;
  let dailyDateStr = resolveDailyDate();
  let lastEarnedStars = 3;
  let copyResetTimer = null;
  let level = LEVELS[currentIdx];
  let parsed = parseLevel(level);
  let state = cloneState(parsed.initialState);
  let displayState = cloneState(parsed.initialState);
  let levelPar = 1;
  let moves = 0;
  let history = [];
  let won = false;
  let winTimer = null;
  let hintDir = null;
  let level1FirstDir = null;
  let queuedDir = null;
  let levelsCompletedSinceAd = 0;

  // Animation state
  let anim = null;
  let pipVisR = 0;
  let pipVisC = 0;
  let pipScaleX = 1;
  let pipScaleY = 1;
  let pipFacingDir = DIRS.RIGHT;
  let pipBounceTime = 0;
  let pipWobble = { x: 0, y: 0, t: 0 };
  let lockedGoalShake = 0;
  let bumperPulse = new Map(); // "r,c" -> pulse energy 0..1
  let particles = [];
  let confetti = [];
  let sparkles = [];
  let snowflakes = [];
  let chimneyPuffs = [];
  let clock = 0;
  let nextBlinkAt = 2.4;
  let blinkAmount = 0;

  // Layout metrics
  let cellSize = 60;
  let boardX = 0;
  let boardY = 0;
  let boardW = 360;
  let boardH = 300;
  let canvasW = 600;
  let canvasH = 480;

  // Pointer / Swipe state
  let pointerActive = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let swipeTriggered = false;

  function worldFor(wId) {
    return WORLDS.find((w) => w.id === wId) || WORLDS[0];
  }

  function setTip(icon, text, variant) {
    tipStrip.classList.remove('intro-pill', 'warn-pill');
    if (variant === 'intro') tipStrip.classList.add('intro-pill');
    if (variant === 'warn') tipStrip.classList.add('warn-pill');
    tipStrip.innerHTML = `<span class="tip-badge" aria-hidden="true">${icon}</span><span class="tip-text">${text}</span>`;
  }

  function applyWorldTheme(wId, lvlId) {
    const w = worldFor(wId);
    document.documentElement.style.setProperty('--bg-top', w.bgTop);
    document.documentElement.style.setProperty('--bg-bot', w.bgBot);
    if (isDailyMode) {
      const shortDate = Daily.formatShortDate(dailyDateStr);
      const tipText = parsed.totalFish > 0
        ? `Daily · ${shortDate} — Gather every Golden Fish & glide into the Igloo!`
        : `Daily · ${shortDate} — Slide Pip into the cozy Igloo!`;
      setTip(TIP_ICONS.fish, tipText, null);
      return;
    }
    const intro = INTRO_CALLOUTS[lvlId];
    const tip = intro || WORLD_TIPS[wId] || WORLD_TIPS[1];
    setTip(tip.icon, tip.text, intro ? 'intro' : null);
  }

  function initAmbientSnow() {
    if (snowflakes.length > 0) return;
    for (let i = 0; i < 24; i++) {
      snowflakes.push({
        nx: (i * 0.173 + 0.05) % 1,
        ny: (i * 0.291 + 0.09) % 1,
        vy: 0.00028 + (i % 5) * 0.00009,
        vx: ((i % 3) - 1) * 0.00012,
        r: 1.5 + (i % 3) * 0.9,
        phase: i * 1.1,
        alpha: 0.35 + (i % 4) * 0.14,
      });
    }
  }

  function tileCenter(r, c) {
    return {
      x: boardX + (c + 0.5) * cellSize,
      y: boardY + (r + 0.5) * cellSize,
    };
  }

  function spawnBurst(cx, cy, color, count = 12, speed = 2.6) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.85);
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        r: 2.6 + Math.random() * 3.2,
        color,
        life: 1,
        decay: 0.025 + Math.random() * 0.018,
      });
    }
  }

  function spawnCelebrationConfetti() {
    if (prefersReducedMotion) return;
    const palette = ['#FFD54F', '#64D2FF', '#FF6B8B', '#A78BFA', '#52D68A', '#FFFFFF'];
    for (let i = 0; i < 42; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
      const spd = 2.5 + Math.random() * 4.1;
      confetti.push({
        x: boardX + boardW * (0.2 + Math.random() * 0.6),
        y: boardY + boardH * (0.25 + Math.random() * 0.25),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.3,
        w: 5 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        phase: Math.random() * Math.PI * 2,
        star: i % 4 === 0,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.011 + Math.random() * 0.008,
      });
    }
  }

  function spawnIceSparkle(cx, cy) {
    sparkles.push({
      x: cx + (Math.random() - 0.5) * cellSize * 0.26,
      y: cy + (Math.random() - 0.5) * cellSize * 0.26,
      r: 2.2 + Math.random() * 2.5,
      life: 1,
      decay: 0.045 + Math.random() * 0.02,
    });
  }

  function clearStuckPulses() {
    btnUndo.classList.remove('btn-pulse');
    btnReset.classList.remove('btn-pulse');
  }

  function updateUndoButton() {
    btnUndo.disabled = history.length === 0 || won;
  }

  function countBits(mask) {
    let n = 0;
    let m = mask;
    while (m) {
      n += m & 1;
      m >>= 1;
    }
    return n;
  }

  function updateHUD() {
    if (isDailyMode) {
      const shortDate = Daily.formatShortDate(dailyDateStr);
      const streak = Daily.getActiveStreak(progress.daily, dailyDateStr);
      hudLevel.textContent = 'Daily';
      hudWorld.textContent = `Daily · ${shortDate}`;
      hudName.textContent = streak > 0 ? `Streak: ${streak}` : 'Daily Puzzle';
    } else {
      const w = worldFor(level.world);
      hudLevel.textContent = `${level.id}/${LEVELS.length}`;
      hudWorld.textContent = w.name;
      hudName.textContent = level.name;
    }
    hudMoves.innerHTML = `${moves}/${levelPar}<span class="hide-xs"> par</span>`;

    if (parsed.totalFish > 0) {
      hudFishPill.style.display = 'inline-flex';
      hudFish.textContent = `${countBits(displayState.fishMask)}/${parsed.totalFish}`;
    } else {
      hudFishPill.style.display = 'none';
    }
    updateModeToggleButton();
  }

  function updateModeToggleButton() {
    if (!btnModeToggle) return;
    btnModeToggle.classList.toggle('is-daily', isDailyMode);
    if (isDailyMode) {
      btnModeToggle.innerHTML = `${SVG_CAMPAIGN}<span class="hide-xs">Campaign</span>`;
      btnModeToggle.setAttribute('aria-label', 'Switch to Campaign Levels');
      btnModeToggle.setAttribute('title', 'Back to Campaign Levels');
    } else {
      const doneToday = !!progress.daily.completed[Daily.getTodayDateStr()];
      btnModeToggle.innerHTML = `${SVG_CALENDAR}<span class="hide-xs">${doneToday ? 'Daily Done' : 'Daily'}</span>`;
      btnModeToggle.setAttribute('aria-label', "Play Today's Daily Puzzle");
      btnModeToggle.setAttribute('title', `Play Today's Daily (${Daily.formatShortDate(Daily.getTodayDateStr())})`);
    }
  }

  function initLoadedLevel(keepGameplayRunning) {
    parsed = parseLevel(level);

    state = cloneState(parsed.initialState);
    displayState = cloneState(parsed.initialState);
    pipVisR = state.pr;
    pipVisC = state.pc;
    pipScaleX = 1;
    pipScaleY = 1;
    pipFacingDir = DIRS.RIGHT;
    pipWobble = { x: 0, y: 0, t: 0 };
    lockedGoalShake = 0;
    anim = null;
    queuedDir = null;
    hintDir = null;
    moves = 0;
    history = [];
    won = false;
    particles = [];
    confetti = [];
    sparkles = [];
    chimneyPuffs = [];
    bumperPulse.clear();
    clearStuckPulses();

    level1FirstDir = null;
    if (isDailyMode && typeof level.par === 'number' && level.par >= 1) {
      levelPar = level.par;
    } else {
      const sol = solveFromState(parsed, parsed.initialState);
      levelPar = sol.solvable ? sol.par : 1;
      if (!isDailyMode && level.id === 1 && sol.solvable && sol.firstDir !== null) {
        level1FirstDir = sol.firstDir;
      }
    }

    initAmbientSnow();
    applyWorldTheme(level.world, isDailyMode ? 0 : level.id);
    overlayWin.classList.add('hidden');
    overlayMap.classList.add('hidden');
    resizeCanvas();
    updateHUD();
    updateUndoButton();

    if (keepGameplayRunning && overlayTitle.classList.contains('hidden')) {
      Portal.gameplayStart();
    }
  }

  function loadLevel(idx, keepGameplayRunning = true) {
    if (winTimer) {
      clearTimeout(winTimer);
      winTimer = null;
    }
    isDailyMode = false;
    currentIdx = Math.max(0, Math.min(idx, LEVELS.length - 1));
    level = LEVELS[currentIdx];
    progress.lastLevel = currentIdx;
    saveProgress();
    initLoadedLevel(keepGameplayRunning);
  }

  function loadDailyLevel(dateStr, keepGameplayRunning = true) {
    if (winTimer) {
      clearTimeout(winTimer);
      winTimer = null;
    }
    isDailyMode = true;
    dailyDateStr = dateStr && Daily.parseDateStr(dateStr) ? dateStr : resolveDailyDate();
    level = Daily.generateDailyLevel(dailyDateStr);
    initLoadedLevel(keepGameplayRunning);
  }

  function commitAnimationImmediate() {
    if (!anim) return;
    const finished = anim;
    anim = null;
    displayState = cloneState(state);
    pipVisR = state.pr;
    pipVisC = state.pc;
    updateHUD();
    if (finished.res.won) {
      triggerWin();
    }
  }

  function attemptMove(dir) {
    if (won) return;
    if (!overlayTitle.classList.contains('hidden') || !overlayMap.classList.contains('hidden')) return;

    AudioFX.unlock();

    if (anim) {
      queuedDir = dir;
      return;
    }

    const res = simulateMove(parsed, state, dir);
    pipFacingDir = dir;

    if (!res.changed) {
      // Cute blocked bump feedback
      pipWobble = { x: DC[dir] * 0.16, y: DR[dir] * 0.16, t: 1 };
      pipScaleX = dir === DIRS.LEFT || dir === DIRS.RIGHT ? 0.86 : 1.12;
      pipScaleY = dir === DIRS.LEFT || dir === DIRS.RIGHT ? 1.12 : 0.86;
      AudioFX.playBlocked();
      return;
    }

    // Save snapshot for 1-Tap Undo
    history.push(cloneState(state));
    state = cloneState(res.nextState);
    moves++;
    hintDir = null;
    clearStuckPulses();
    applyWorldTheme(level.world, level.id);
    updateUndoButton();

    if (res.kind === 'push') {
      const sb = res.pushedSnowball;
      const dur = Math.min(0.32, Math.max(0.12, sb.steps * 0.055));
      pipWobble = { x: DC[dir] * 0.26, y: DR[dir] * 0.26, t: 1 };
      pipScaleX = dir === DIRS.LEFT || dir === DIRS.RIGHT ? 1.2 : 0.88;
      pipScaleY = dir === DIRS.LEFT || dir === DIRS.RIGHT ? 0.88 : 1.2;
      AudioFX.playPush();

      anim = {
        kind: 'push',
        res,
        t: 0,
        duration: dur,
        fromIdx: sb.fromR * parsed.cols + sb.fromC,
        fromR: sb.fromR,
        fromC: sb.fromC,
        toR: sb.toR,
        toC: sb.toC,
        dir,
      };
      updateHUD();
      return;
    }

    // Slide animation along res.path
    const totalSteps = Math.max(1, res.path.length - 1);
    const stepDur = Math.min(0.068, Math.max(0.04, 0.26 / Math.max(1, totalSteps)));
    AudioFX.playSlide();

    // Index cracks/fish/bounces by pathIndex so they fire at the exact frame Pip passes them!
    const crackByIdx = new Map();
    for (const cr of res.crackedTiles) {
      crackByIdx.set(cr.pathIndex, cr);
    }
    const fishByIdx = new Map();
    for (const fi of res.collectedFish) {
      fishByIdx.set(fi.pathIndex, fi);
    }
    const bounceByIdx = new Map();
    for (const b of res.bounces) {
      bounceByIdx.set(b.pathIndex, b);
    }

    anim = {
      kind: 'slide',
      res,
      path: res.path,
      stepDur,
      elapsed: 0,
      lastStepFired: 0,
      crackByIdx,
      fishByIdx,
      bounceByIdx,
      bounceCount: 0,
      fishCount: 0,
    };
    updateHUD();
  }

  function undoLastMove() {
    if (history.length === 0 || won) return;
    AudioFX.unlock();
    anim = null;
    queuedDir = null;
    hintDir = null;
    clearStuckPulses();

    const prev = history.pop();
    state = cloneState(prev);
    displayState = cloneState(prev);
    pipVisR = state.pr;
    pipVisC = state.pc;
    pipScaleX = 0.9;
    pipScaleY = 1.1;
    moves = Math.max(0, moves - 1);

    AudioFX.playUndo();
    applyWorldTheme(level.world, level.id);
    updateHUD();
    updateUndoButton();
  }

  function triggerWin() {
    if (won) return;
    won = true;
    queuedDir = null;
    hintDir = null;
    clearStuckPulses();
    updateUndoButton();
    Portal.gameplayStop();
    Portal.happytime();

    const p = tileCenter(parsed.goal.r, parsed.goal.c);
    spawnBurst(p.x, p.y, '#FFD54F', 24, 3.6);
    spawnBurst(p.x, p.y, '#64D2FF', 16, 2.8);
    spawnCelebrationConfetti();
    AudioFX.playWin();

    const stars = moves <= levelPar ? 3 : moves <= levelPar + 2 ? 2 : 1;
    lastEarnedStars = stars;
    if (isDailyMode) {
      Daily.recordDailyCompletion(progress.daily, dailyDateStr, stars, moves, levelPar);
      saveProgress();
      updateHUD();
      updateTitleProgress();
    } else {
      const prevBest = progress.stars[level.id] || 0;
      if (stars > prevBest) {
        progress.stars[level.id] = stars;
        saveProgress();
      }
      levelsCompletedSinceAd++;
    }

    winTimer = setTimeout(() => {
      winStars.innerHTML = [1, 2, 3]
        .map((n) => starSvg(n <= stars, 40))
        .join('');
      if (winBadge) {
        winBadge.textContent = stars === 3
          ? (isDailyMode ? 'Daily Perfect Par!' : 'Perfect Par!')
          : stars === 2
            ? 'Smooth Slide!'
            : 'Cozy Finish!';
      }
      winStats.textContent = `Solved in ${moves} ${moves === 1 ? 'slide' : 'slides'} (Par ${levelPar})`;

      if (isDailyMode) {
        const shortDate = Daily.formatShortDate(dailyDateStr);
        const streak = Daily.getActiveStreak(progress.daily, dailyDateStr) || progress.daily.streak || 1;
        const shareText = Daily.buildShareText(dailyDateStr, stars, moves, levelPar, streak);
        winHeading.textContent = `Daily · ${shortDate} Complete!`;
        winStreak.textContent = `Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`;
        winStreak.style.display = 'block';
        btnCopyResult.style.display = 'inline-flex';
        btnCopyResult.textContent = 'Copy Result';
        btnCopyResult.dataset.shareText = shareText;
        btnNext.textContent = 'Play Campaign';
      } else {
        winHeading.textContent =
          currentIdx === LEVELS.length - 1 ? 'Glacier Master!' : 'Cozy Landing!';
        winStreak.style.display = 'none';
        btnCopyResult.style.display = 'none';
        btnNext.textContent =
          currentIdx === LEVELS.length - 1 ? 'Play Again' : 'Next Level';
      }
      overlayWin.classList.remove('hidden');
    }, 520);
  }

  function copyShareText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (_) {}
    }
    btnCopyResult.textContent = 'Copied!';
    if (copyResetTimer) clearTimeout(copyResetTimer);
    copyResetTimer = setTimeout(() => {
      btnCopyResult.textContent = 'Copy Result';
    }, 1800);
  }

  async function requestHint() {
    if (won) return;
    AudioFX.unlock();
    if (anim) commitAnimationImmediate();

    const granted = await Portal.requestRewardedAd(
      () => AudioFX.setPortalMuted(true),
      () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
    );
    if (!granted) return;

    const sol = solveFromState(parsed, state);
    if (sol.solvable && sol.firstDir !== null) {
      hintDir = sol.firstDir;
      clearStuckPulses();
      AudioFX.playHint(false);
    } else {
      hintDir = null;
      AudioFX.playHint(true);
      setTip(
        TIP_ICONS.warn,
        history.length > 0
          ? 'No path left from here — tap Undo (Z) or Restart (R)!'
          : 'Tap Restart (R) to reset the pond!',
        'warn'
      );
      if (history.length > 0) {
        btnUndo.classList.add('btn-pulse');
      } else {
        btnReset.classList.add('btn-pulse');
      }
    }
  }

  function renderMap() {
    const todayStr = resolveDailyDate();
    const shortDate = Daily.formatShortDate(todayStr);
    const todayRec = progress.daily.completed[todayStr];
    const streak = Daily.getActiveStreak(progress.daily, todayStr);
    if (mapDailyTitle) mapDailyTitle.textContent = `Daily · ${shortDate}`;
    if (mapDailyStatus) {
      if (todayRec) {
        const starStr = '★'.repeat(todayRec.stars) + '☆'.repeat(3 - todayRec.stars);
        mapDailyStatus.textContent = `${starStr} · Streak: ${streak || 1}`;
      } else if (streak > 0) {
        mapDailyStatus.textContent = `Play · Streak: ${streak}`;
      } else {
        mapDailyStatus.textContent = 'Play';
      }
    }
    if (btnMapDaily) btnMapDaily.classList.toggle('current', isDailyMode);

    const html = WORLDS.map((w) => {
      const worldLevels = LEVELS.filter((l) => l.world === w.id);
      const btns = worldLevels
        .map((l) => {
          const st = progress.stars[l.id] || 0;
          const starsHtml = [1, 2, 3].map((n) => starSvg(n <= st, 11)).join('');
          const cur = !isDailyMode && l.id === level.id ? ' current' : '';
          return `<button class="lvl-btn${cur}" data-idx="${l.id - 1}">
            <span>${l.id}</span>
            <span class="lvl-stars">${starsHtml}</span>
          </button>`;
        })
        .join('');
      return `<div class="world-block">
        <div class="world-title"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${w.accent};"></span>World ${w.id}: ${w.name}</div>
        <div class="level-grid">${btns}</div>
      </div>`;
    }).join('');

    mapContent.innerHTML = html;
    mapContent.querySelectorAll('.lvl-btn').forEach((el) => {
      el.addEventListener('click', () => {
        AudioFX.unlock();
        const idx = parseInt(el.getAttribute('data-idx'), 10);
        loadLevel(idx, true);
      });
    });
  }

  function updateTitleProgress() {
    const solvedCount = Object.keys(progress.stars).length;
    const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
    const todayStr = resolveDailyDate();
    const todayRec = progress.daily.completed[todayStr];
    const streak = Daily.getActiveStreak(progress.daily, todayStr);
    const baseText = solvedCount > 0
      ? `${solvedCount}/${LEVELS.length} ponds cleared · ${totalStars}/${LEVELS.length * 3} stars`
      : '30 winter puzzles · 5 frosty worlds';
    titleProgress.textContent = streak > 0
      ? `${baseText} · Daily Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`
      : baseText;
    btnStart.textContent = solvedCount > 0 ? (solvedCount >= LEVELS.length ? 'Play Again' : 'Continue') : 'Play';
    if (btnDailyLabel) {
      btnDailyLabel.textContent = todayRec ? 'Daily ★' : 'Play Daily';
    }
  }

  function updateMuteIcon() {
    btnMute.innerHTML = AudioFX.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
  }

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const availW = Math.max(240, rect.width);
    const availH = Math.max(200, rect.height);
    const pad = 20;

    cellSize = Math.floor(
      Math.min((availW - pad * 2) / parsed.cols, (availH - pad * 2) / parsed.rows, 84)
    );
    cellSize = Math.max(32, cellSize);

    boardW = cellSize * parsed.cols;
    boardH = cellSize * parsed.rows;
    canvasW = boardW + pad * 2;
    canvasH = boardH + pad * 2;
    boardX = pad;
    boardY = pad;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ==================== INPUT HANDLING ====================

  function canvasCoords(evt) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: evt.clientX - rect.left,
      y: evt.clientY - rect.top,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    AudioFX.unlock();
    const pt = canvasCoords(e);
    pointerActive = true;
    pointerId = e.pointerId;
    pointerStartX = pt.x;
    pointerStartY = pt.y;
    swipeTriggered = false;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerActive || e.pointerId !== pointerId || swipeTriggered) return;
    const pt = canvasCoords(e);
    const dx = pt.x - pointerStartX;
    const dy = pt.y - pointerStartY;
    const dist = Math.hypot(dx, dy);
    if (dist >= 18) {
      swipeTriggered = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        attemptMove(dx > 0 ? DIRS.RIGHT : DIRS.LEFT);
      } else {
        attemptMove(dy > 0 ? DIRS.DOWN : DIRS.UP);
      }
    }
  });

  function finishPointer(e) {
    if (!pointerActive || (e.pointerId !== undefined && e.pointerId !== pointerId)) return;
    if (!swipeTriggered) {
      // Tap/click relative to Pip -> intuitive 1-tap directional control!
      const pt = canvasCoords(e);
      const pipPt = tileCenter(pipVisR, pipVisC);
      const dx = pt.x - pipPt.x;
      const dy = pt.y - pipPt.y;
      if (Math.hypot(dx, dy) >= cellSize * 0.28) {
        if (Math.abs(dx) > Math.abs(dy)) {
          attemptMove(dx > 0 ? DIRS.RIGHT : DIRS.LEFT);
        } else {
          attemptMove(dy > 0 ? DIRS.DOWN : DIRS.UP);
        }
      }
    }
    pointerActive = false;
    pointerId = null;
    swipeTriggered = false;
  }

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', () => {
    pointerActive = false;
    pointerId = null;
    swipeTriggered = false;
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key;
    if (!overlayTitle.classList.contains('hidden')) {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        btnStart.click();
      }
      return;
    }
    if (!overlayWin.classList.contains('hidden')) {
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        btnNext.click();
      }
      return;
    }
    if (!overlayMap.classList.contains('hidden')) {
      if (key === 'Escape') {
        overlayMap.classList.add('hidden');
        Portal.gameplayStart();
      }
      return;
    }

    if (key === 'ArrowUp' || key === 'w' || key === 'W') {
      e.preventDefault();
      attemptMove(DIRS.UP);
    } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
      e.preventDefault();
      attemptMove(DIRS.RIGHT);
    } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
      e.preventDefault();
      attemptMove(DIRS.DOWN);
    } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
      e.preventDefault();
      attemptMove(DIRS.LEFT);
    } else if (key === 'z' || key === 'Z' || key === 'Backspace') {
      e.preventDefault();
      undoLastMove();
    } else if (key === 'r' || key === 'R') {
      e.preventDefault();
      if (isDailyMode) loadDailyLevel(dailyDateStr, true);
      else loadLevel(currentIdx, true);
    } else if (key === 'h' || key === 'H') {
      e.preventDefault();
      requestHint();
    }
  });

  // Button bindings
  btnStart.addEventListener('click', () => {
    AudioFX.unlock();
    overlayTitle.classList.add('hidden');
    loadLevel(currentIdx, true);
  });

  if (btnDaily) {
    btnDaily.addEventListener('click', () => {
      AudioFX.unlock();
      overlayTitle.classList.add('hidden');
      loadDailyLevel(resolveDailyDate(), true);
    });
  }

  if (btnMapDaily) {
    btnMapDaily.addEventListener('click', () => {
      AudioFX.unlock();
      loadDailyLevel(resolveDailyDate(), true);
    });
  }

  if (btnModeToggle) {
    btnModeToggle.addEventListener('click', () => {
      AudioFX.unlock();
      overlayTitle.classList.add('hidden');
      overlayWin.classList.add('hidden');
      overlayMap.classList.add('hidden');
      if (isDailyMode) {
        loadLevel(currentIdx, true);
      } else {
        loadDailyLevel(Daily.getTodayDateStr(), true);
      }
    });
  }

  if (btnCopyResult) {
    btnCopyResult.addEventListener('click', () => {
      AudioFX.unlock();
      const streak = Daily.getActiveStreak(progress.daily, dailyDateStr) || progress.daily.streak || 1;
      const text = Daily.buildShareText(dailyDateStr, lastEarnedStars, moves, levelPar, streak);
      btnCopyResult.dataset.shareText = text;
      copyShareText(text);
    });
  }

  btnNext.addEventListener('click', async () => {
    AudioFX.unlock();
    overlayWin.classList.add('hidden');
    if (isDailyMode) {
      loadLevel(currentIdx, true);
      return;
    }
    if (levelsCompletedSinceAd >= 3) {
      levelsCompletedSinceAd = 0;
      await Portal.requestMidgameAd(
        () => AudioFX.setPortalMuted(true),
        () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
      );
    }
    const nextIdx = currentIdx === LEVELS.length - 1 ? 0 : currentIdx + 1;
    loadLevel(nextIdx, true);
  });

  btnReplay.addEventListener('click', () => {
    AudioFX.unlock();
    overlayWin.classList.add('hidden');
    if (isDailyMode) loadDailyLevel(dailyDateStr, true);
    else loadLevel(currentIdx, true);
  });

  btnHint.addEventListener('click', () => {
    requestHint();
  });

  btnUndo.addEventListener('click', () => {
    undoLastMove();
  });

  btnReset.addEventListener('click', () => {
    AudioFX.unlock();
    if (isDailyMode) loadDailyLevel(dailyDateStr, true);
    else loadLevel(currentIdx, true);
  });

  btnMute.addEventListener('click', () => {
    AudioFX.unlock();
    const nextMuted = !AudioFX.isUserMuted();
    AudioFX.setUserMuted(nextMuted);
    progress.muted = nextMuted;
    saveProgress();
    updateMuteIcon();
  });

  btnLevels.addEventListener('click', () => {
    AudioFX.unlock();
    Portal.gameplayStop();
    renderMap();
    overlayMap.classList.remove('hidden');
  });

  btnCloseMap.addEventListener('click', () => {
    overlayMap.classList.add('hidden');
    if (overlayTitle.classList.contains('hidden') && !won) {
      Portal.gameplayStart();
    }
  });

  overlayMap.addEventListener('click', (e) => {
    if (e.target === overlayMap) {
      overlayMap.classList.add('hidden');
      if (overlayTitle.classList.contains('hidden') && !won) {
        Portal.gameplayStart();
      }
    }
  });

  window.addEventListener('resize', resizeCanvas);

  // ==================== UPDATE LOOP ====================

  function stepAnimation(dt) {
    clock += dt;

    // Blink cycle
    if (clock >= nextBlinkAt) {
      const bPhase = (clock - nextBlinkAt) / 0.14;
      if (bPhase < 1) {
        blinkAmount = Math.sin(bPhase * Math.PI);
      } else {
        blinkAmount = 0;
        nextBlinkAt = clock + 2.4 + Math.random() * 2.6;
      }
    }

    // Spring-back Pip squash/stretch
    pipScaleX += (1 - pipScaleX) * Math.min(1, dt * 14);
    pipScaleY += (1 - pipScaleY) * Math.min(1, dt * 14);

    if (pipWobble.t > 0) {
      pipWobble.t = Math.max(0, pipWobble.t - dt * 6.5);
    }
    if (lockedGoalShake > 0) {
      lockedGoalShake = Math.max(0, lockedGoalShake - dt * 4.2);
    }
    if (pipBounceTime > 0) {
      pipBounceTime = Math.max(0, pipBounceTime - dt * 4.5);
    }

    for (const [k, val] of bumperPulse.entries()) {
      const nv = val - dt * 3.8;
      if (nv <= 0) bumperPulse.delete(k);
      else bumperPulse.set(k, nv);
    }

    // Update snow ambient
    for (const f of snowflakes) {
      f.ny += f.vy * (dt * 60);
      f.nx += (f.vx + Math.sin(clock * 0.9 + f.phase) * 0.00012) * (dt * 60);
      if (f.ny > 1.04) {
        f.ny = -0.04;
        f.nx = (f.nx + 0.37) % 1;
      }
      if (f.nx < -0.04) f.nx = 1.04;
      if (f.nx > 1.04) f.nx = -0.04;
    }

    // Chimney smoke puffs from unlocked Igloo
    if (displayState.fishMask === parsed.allFishMask && Math.random() < dt * 2.5) {
      const gp = tileCenter(parsed.goal.r, parsed.goal.c);
      chimneyPuffs.push({
        x: gp.x + cellSize * 0.16,
        y: gp.y - cellSize * 0.28,
        vx: (Math.random() - 0.3) * 0.25,
        vy: -0.45 - Math.random() * 0.25,
        r: 2.5 + Math.random() * 2.2,
        life: 1,
      });
    }
    for (let i = chimneyPuffs.length - 1; i >= 0; i--) {
      const pf = chimneyPuffs[i];
      pf.x += pf.vx * (dt * 60);
      pf.y += pf.vy * (dt * 60);
      pf.r += 0.05 * (dt * 60);
      pf.life -= 0.016 * (dt * 60);
      if (pf.life <= 0) chimneyPuffs.splice(i, 1);
    }

    // Active move animation
    if (anim) {
      if (anim.kind === 'push') {
        anim.t += dt / anim.duration;
        if (anim.t >= 1) {
          const toP = tileCenter(anim.toR, anim.toC);
          spawnBurst(toP.x, toP.y, '#FFFFFF', 10, 2.0);
          AudioFX.playStop();
          displayState = cloneState(state);
          const finished = anim;
          anim = null;
          updateHUD();
          if (finished.res.won) {
            triggerWin();
          } else if (queuedDir !== null) {
            const nextD = queuedDir;
            queuedDir = null;
            attemptMove(nextD);
          }
        }
      } else if (anim.kind === 'slide') {
        anim.elapsed += dt;
        const progressSteps = anim.elapsed / anim.stepDur;
        const totalSteps = anim.path.length - 1;
        const curStepIdx = Math.min(totalSteps, Math.floor(progressSteps));

        // Fire per-step events (cracks, fish, bounces, locked goal)
        while (anim.lastStepFired < curStepIdx) {
          anim.lastStepFired++;
          const idx = anim.lastStepFired;
          const wp = anim.path[idx];
          pipFacingDir = wp.dir;

          if (anim.crackByIdx.has(idx)) {
            const cr = anim.crackByIdx.get(idx);
            const bit = parsed.thinIndex.get(`${cr.r},${cr.c}`);
            displayState.brokenMask |= (1 << bit);
            const cp = tileCenter(cr.r, cr.c);
            spawnBurst(cp.x, cp.y, '#7FE3FF', 10, 2.2);
            AudioFX.playCrack();
          }
          if (anim.bounceByIdx.has(idx)) {
            const b = anim.bounceByIdx.get(idx);
            bumperPulse.set(`${b.r},${b.c}`, 1);
            const bp = tileCenter(b.r, b.c);
            spawnBurst(bp.x, bp.y, '#B794FF', 10, 2.6);
            pipScaleX = 1.24;
            pipScaleY = 0.78;
            pipBounceTime = 1;
            AudioFX.playBoing(anim.bounceCount++);
          }
          if (anim.fishByIdx.has(idx)) {
            const fi = anim.fishByIdx.get(idx);
            const bit = parsed.fishIndex.get(`${fi.r},${fi.c}`);
            displayState.fishMask |= (1 << bit);
            const fp = tileCenter(fi.r, fi.c);
            spawnBurst(fp.x, fp.y, '#FFD24C', 14, 3.0);
            AudioFX.playFish(anim.fishCount++);
            updateHUD();
          }
          if (wp.event === 'locked_goal') {
            lockedGoalShake = 1;
            AudioFX.playLockedGoal();
          }
        }

        if (progressSteps >= totalSteps) {
          const endWp = anim.path[totalSteps];
          pipVisR = endWp.r;
          pipVisC = endWp.c;
          const horiz = endWp.dir === DIRS.LEFT || endWp.dir === DIRS.RIGHT;
          pipScaleX = horiz ? 0.78 : 1.22;
          pipScaleY = horiz ? 1.22 : 0.78;

          const ep = tileCenter(pipVisR, pipVisC);
          spawnBurst(ep.x, ep.y, '#E8F7FF', 8, 1.8);

          const finished = anim;
          anim = null;
          displayState = cloneState(state);
          updateHUD();

          if (finished.res.won) {
            triggerWin();
          } else {
            AudioFX.playStop();
            if (queuedDir !== null) {
              const nextD = queuedDir;
              queuedDir = null;
              attemptMove(nextD);
            }
          }
        } else {
          const seg = Math.floor(progressSteps);
          const frac = progressSteps - seg;
          const a = anim.path[seg];
          const b = anim.path[seg + 1];
          pipVisR = a.r + (b.r - a.r) * frac;
          pipVisC = a.c + (b.c - a.c) * frac;
          const horiz = Math.abs(b.c - a.c) > Math.abs(b.r - a.r);
          pipScaleX = horiz ? 1.14 : 0.9;
          pipScaleY = horiz ? 0.9 : 1.14;

          if (Math.random() < dt * 42) {
            const pp = tileCenter(pipVisR, pipVisC);
            spawnIceSparkle(pp.x, pp.y);
          }
        }
      }
    } else {
      pipVisR = state.pr;
      pipVisC = state.pc;
    }

    // Update particles & sparkles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * (dt * 60);
      pt.y += pt.vy * (dt * 60);
      pt.vy += 0.06 * (dt * 60);
      pt.life -= pt.decay * (dt * 60);
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.life -= sp.decay * (dt * 60);
      if (sp.life <= 0) sparkles.splice(i, 1);
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * (dt * 60);
      c.y += c.vy * (dt * 60);
      c.vx *= Math.pow(0.985, dt * 60);
      c.vy += 0.085 * (dt * 60);
      c.rot += c.vrot * (dt * 60);
      c.phase += 0.16 * (dt * 60);
      c.life -= c.decay * (dt * 60);
      if (c.life <= 0 || c.y > canvasH + 20) confetti.splice(i, 1);
    }
  }

  // ==================== STORYBOOK RENDERING ====================

  function roundRectPath(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawBoardFrame(world) {
    // Soft outer glacier frame
    ctx.save();
    ctx.shadowColor = 'rgba(24, 62, 96, 0.22)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    roundRectPath(boardX - 10, boardY - 10, boardW + 20, boardH + 20, 22);
    const frameGrad = ctx.createLinearGradient(boardX, boardY - 10, boardX, boardY + boardH + 10);
    frameGrad.addColorStop(0, '#FFFFFF');
    frameGrad.addColorStop(1, world.frame);
    ctx.fillStyle = frameGrad;
    ctx.fill();
    ctx.restore();

    // Inner ice basin
    ctx.save();
    roundRectPath(boardX, boardY, boardW, boardH, 14);
    ctx.clip();

    for (let r = 0; r < parsed.rows; r++) {
      for (let c = 0; c < parsed.cols; c++) {
        const x = boardX + c * cellSize;
        const y = boardY + r * cellSize;
        ctx.fillStyle = (r + c) % 2 === 0 ? world.iceA : world.iceB;
        ctx.fillRect(x, y, cellSize, cellSize);

        // Subtle crystalline ice sheen diagonal
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.moveTo(x + cellSize * 0.12, y + cellSize * 0.14);
        ctx.lineTo(x + cellSize * 0.42, y + cellSize * 0.14);
        ctx.lineTo(x + cellSize * 0.12, y + cellSize * 0.44);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crisp faint grid seams
    ctx.strokeStyle = 'rgba(92, 152, 196, 0.16)';
    ctx.lineWidth = 1;
    for (let r = 1; r < parsed.rows; r++) {
      ctx.beginPath();
      ctx.moveTo(boardX, boardY + r * cellSize);
      ctx.lineTo(boardX + boardW, boardY + r * cellSize);
      ctx.stroke();
    }
    for (let c = 1; c < parsed.cols; c++) {
      ctx.beginPath();
      ctx.moveTo(boardX + c * cellSize, boardY);
      ctx.lineTo(boardX + c * cellSize, boardY + boardH);
      ctx.stroke();
    }

    ctx.restore();

    // Crisp rim stroke
    roundRectPath(boardX, boardY, boardW, boardH, 14);
    ctx.strokeStyle = 'rgba(46, 108, 152, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawWallTile(r, c) {
    const x = boardX + c * cellSize;
    const y = boardY + r * cellSize;
    const cx = x + cellSize * 0.5;
    const cy = y + cellSize * 0.5;
    const isBorder = r === 0 || r === parsed.rows - 1 || c === 0 || c === parsed.cols - 1;
    const seed = (r * 31 + c * 17 + level.id * 13) % 10;

    // Snowy bank base
    roundRectPath(x + 2, y + 2, cellSize - 4, cellSize - 4, cellSize * 0.2);
    const bankGrad = ctx.createLinearGradient(x, y, x, y + cellSize);
    bankGrad.addColorStop(0, '#E8F6FF');
    bankGrad.addColorStop(1, '#BDD9EE');
    ctx.fillStyle = bankGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 122, 162, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (!isBorder && seed % 3 === 0) {
      // Cute frost-capped Alpine Boulder
      ctx.save();
      ctx.fillStyle = 'rgba(30, 62, 92, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + cellSize * 0.24, cellSize * 0.34, cellSize * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#738EA8';
      ctx.beginPath();
      ctx.moveTo(cx - cellSize * 0.32, cy + cellSize * 0.22);
      ctx.quadraticCurveTo(cx - cellSize * 0.3, cy - cellSize * 0.24, cx - cellSize * 0.04, cy - cellSize * 0.26);
      ctx.quadraticCurveTo(cx + cellSize * 0.3, cy - cellSize * 0.22, cx + cellSize * 0.33, cy + cellSize * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4B657E';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Snow cap
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(cx - cellSize * 0.22, cy - cellSize * 0.04);
      ctx.quadraticCurveTo(cx - cellSize * 0.16, cy - cellSize * 0.27, cx, cy - cellSize * 0.26);
      ctx.quadraticCurveTo(cx + cellSize * 0.2, cy - cellSize * 0.24, cx + cellSize * 0.22, cy - cellSize * 0.03);
      ctx.quadraticCurveTo(cx + cellSize * 0.08, cy + cellSize * 0.05, cx, cy - cellSize * 0.02);
      ctx.quadraticCurveTo(cx - cellSize * 0.1, cy + cellSize * 0.04, cx - cellSize * 0.22, cy - cellSize * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Storybook Snow-Pine Tree
      ctx.save();
      // Shadow
      ctx.fillStyle = 'rgba(28, 66, 94, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + cellSize * 0.29, cellSize * 0.28, cellSize * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#7A5438';
      ctx.fillRect(cx - cellSize * 0.06, cy + cellSize * 0.14, cellSize * 0.12, cellSize * 0.16);

      // Lower pine tier
      ctx.fillStyle = '#2E7D67';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellSize * 0.12);
      ctx.lineTo(cx + cellSize * 0.32, cy + cellSize * 0.2);
      ctx.lineTo(cx - cellSize * 0.32, cy + cellSize * 0.2);
      ctx.closePath();
      ctx.fill();

      // Upper pine tier
      ctx.fillStyle = '#3C9A7F';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellSize * 0.34);
      ctx.lineTo(cx + cellSize * 0.25, cy + cellSize * 0.02);
      ctx.lineTo(cx - cellSize * 0.25, cy + cellSize * 0.02);
      ctx.closePath();
      ctx.fill();

      // Snow crown
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(cx, cy - cellSize * 0.34);
      ctx.lineTo(cx + cellSize * 0.13, cy - cellSize * 0.14);
      ctx.quadraticCurveTo(cx, cy - cellSize * 0.09, cx - cellSize * 0.13, cy - cellSize * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawThinIceTile(r, c, broken) {
    const x = boardX + c * cellSize;
    const y = boardY + r * cellSize;
    const pad = Math.max(3, cellSize * 0.06);

    if (broken) {
      // Open Icy Water (blocks re-entry!)
      ctx.save();
      roundRectPath(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.16);
      const wg = ctx.createLinearGradient(x, y, x, y + cellSize);
      wg.addColorStop(0, '#1C79B8');
      wg.addColorStop(1, '#125388');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = '#8FD9FA';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Animated water ripples
      const cx = x + cellSize * 0.5;
      const cy = y + cellSize * 0.5;
      const pulse = (clock * 0.7 + (r + c) * 0.3) % 1;
      ctx.strokeStyle = `rgba(175, 234, 255, ${(1 - pulse) * 0.6})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cellSize * (0.1 + pulse * 0.22), cellSize * (0.06 + pulse * 0.14), 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny floating ice chips
      ctx.fillStyle = 'rgba(232, 249, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(x + cellSize * 0.26, y + cellSize * 0.3, cellSize * 0.055, 0, Math.PI * 2);
      ctx.arc(x + cellSize * 0.74, y + cellSize * 0.72, cellSize * 0.045, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Intact Cracked Ice
      ctx.save();
      roundRectPath(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.14);
      ctx.fillStyle = '#C9F1FC';
      ctx.fill();
      ctx.strokeStyle = '#48A9CA';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Distinct crisp fracture lines
      ctx.strokeStyle = '#1E7EA0';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x + cellSize * 0.2, y + cellSize * 0.24);
      ctx.lineTo(x + cellSize * 0.48, y + cellSize * 0.44);
      ctx.lineTo(x + cellSize * 0.78, y + cellSize * 0.28);
      ctx.moveTo(x + cellSize * 0.48, y + cellSize * 0.44);
      ctx.lineTo(x + cellSize * 0.38, y + cellSize * 0.76);
      ctx.moveTo(x + cellSize * 0.48, y + cellSize * 0.44);
      ctx.lineTo(x + cellSize * 0.74, y + cellSize * 0.74);
      ctx.stroke();

      // Subtle shimmer if Pip is currently standing on it
      if (state.pr === r && state.pc === c && !anim) {
        const glow = 0.2 + 0.2 * Math.sin(clock * 7);
        roundRectPath(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.14);
        ctx.strokeStyle = `rgba(255, 168, 42, ${0.45 + glow})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawBumperTile(r, c, type) {
    const cx = boardX + (c + 0.5) * cellSize;
    const cy = boardY + (r + 0.5) * cellSize;
    const pulse = bumperPulse.get(`${r},${c}`) || 0;
    const scale = 1 + Math.sin(pulse * Math.PI) * 0.2;
    const half = cellSize * 0.36;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Subtle frosty pad under bumper
    ctx.fillStyle = 'rgba(128, 108, 224, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.38, 0, Math.PI * 2);
    ctx.fill();

    // Rotate 45 deg or -45 deg to match '/' or '\'
    ctx.rotate(type === '/' ? -Math.PI / 4 : Math.PI / 4);

    // Spring bumper bar
    const bw = half * 2.15;
    const bh = cellSize * 0.24;
    ctx.shadowColor = 'rgba(92, 62, 196, 0.28)';
    ctx.shadowBlur = 8;
    roundRectPath(-bw / 2, -bh / 2, bw, bh, bh / 2);
    const bg = ctx.createLinearGradient(0, -bh / 2, 0, bh / 2);
    bg.addColorStop(0, '#B593FF');
    bg.addColorStop(0.5, '#7F5AF0');
    bg.addColorStop(1, '#5834B8');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Specular glossy stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    roundRectPath(-bw * 0.36, -bh * 0.28, bw * 0.72, bh * 0.24, 4);
    ctx.fill();

    // End crystal caps
    ctx.fillStyle = '#E6DCFF';
    ctx.beginPath();
    ctx.arc(-bw / 2 + bh * 0.45, 0, bh * 0.24, 0, Math.PI * 2);
    ctx.arc(bw / 2 - bh * 0.45, 0, bh * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawIglooTile(r, c) {
    const cx = boardX + (c + 0.5) * cellSize;
    const cy = boardY + (r + 0.5) * cellSize;
    const unlocked = displayState.fishMask === parsed.allFishMask;
    const shakeX = lockedGoalShake > 0 ? Math.sin(lockedGoalShake * 32) * 3.5 : 0;

    ctx.save();
    ctx.translate(cx + shakeX, cy);

    // Warm golden aura when unlocked!
    if (unlocked) {
      const pulse = 0.85 + 0.15 * Math.sin(clock * 3.6);
      const aura = ctx.createRadialGradient(0, 2, cellSize * 0.1, 0, 2, cellSize * 0.56 * pulse);
      aura.addColorStop(0, 'rgba(255, 208, 86, 0.48)');
      aura.addColorStop(1, 'rgba(255, 208, 86, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 2, cellSize * 0.56 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = 'rgba(28, 66, 98, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, cellSize * 0.27, cellSize * 0.38, cellSize * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Igloo dome
    const domeR = cellSize * 0.36;
    ctx.beginPath();
    ctx.arc(0, cellSize * 0.24, domeR, Math.PI, 0, false);
    ctx.closePath();
    const dg = ctx.createLinearGradient(0, -domeR, 0, cellSize * 0.24);
    dg.addColorStop(0, '#FFFFFF');
    dg.addColorStop(1, '#D3ECFA');
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#4B91C2' : '#7CA2BE';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ice-block brick seams
    ctx.strokeStyle = 'rgba(116, 174, 214, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-domeR * 0.88, cellSize * 0.06);
    ctx.quadraticCurveTo(0, -cellSize * 0.01, domeR * 0.88, cellSize * 0.06);
    ctx.moveTo(-domeR * 0.35, -cellSize * 0.1);
    ctx.lineTo(-domeR * 0.35, cellSize * 0.04);
    ctx.moveTo(domeR * 0.35, -cellSize * 0.1);
    ctx.lineTo(domeR * 0.35, cellSize * 0.04);
    ctx.stroke();

    // Arched doorway
    ctx.beginPath();
    ctx.arc(0, cellSize * 0.24, cellSize * 0.14, Math.PI, 0, false);
    ctx.closePath();
    if (unlocked) {
      const hg = ctx.createRadialGradient(0, cellSize * 0.18, 2, 0, cellSize * 0.2, cellSize * 0.16);
      hg.addColorStop(0, '#FFF5B8');
      hg.addColorStop(0.65, '#FFB833');
      hg.addColorStop(1, '#E08214');
      ctx.fillStyle = hg;
    } else {
      ctx.fillStyle = '#8FB2CE';
    }
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#C97B14' : '#567894';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // If locked (fish remain), draw tiny bobbing golden fish badge above dome
    if (!unlocked) {
      const bob = Math.sin(clock * 4) * 2;
      ctx.save();
      ctx.translate(0, -cellSize * 0.26 + bob);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E5A824';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tiny golden fish silhouette
      ctx.fillStyle = '#F5B427';
      ctx.beginPath();
      ctx.ellipse(1.5, 0, cellSize * 0.08, cellSize * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-cellSize * 0.05, 0);
      ctx.lineTo(-cellSize * 0.1, -cellSize * 0.05);
      ctx.lineTo(-cellSize * 0.1, cellSize * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFishTile(r, c) {
    const cx = boardX + (c + 0.5) * cellSize;
    const cy = boardY + (r + 0.5) * cellSize;
    const bob = Math.sin(clock * 3.6 + r * 1.3 + c) * 3;
    const wag = Math.sin(clock * 7 + c) * 0.16;

    ctx.save();
    ctx.translate(cx, cy + bob);

    // Warm golden halo
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, cellSize * 0.38);
    glow.addColorStop(0, 'rgba(255, 215, 72, 0.42)');
    glow.addColorStop(1, 'rgba(255, 215, 72, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(wag);
    const fw = cellSize * 0.24;
    const fh = cellSize * 0.15;

    // Tail fin
    ctx.fillStyle = '#F29C14';
    ctx.beginPath();
    ctx.moveTo(-fw * 0.65, 0);
    ctx.lineTo(-fw * 1.35, -fh * 0.85);
    ctx.lineTo(-fw * 1.35, fh * 0.85);
    ctx.closePath();
    ctx.fill();

    // Golden fish body
    const fg = ctx.createLinearGradient(0, -fh, 0, fh);
    fg.addColorStop(0, '#FFE87A');
    fg.addColorStop(0.55, '#FFBF2E');
    fg.addColorStop(1, '#E08A0B');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(fw * 0.1, 0, fw, fh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#B86C06';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cute eye & highlight
    ctx.fillStyle = '#3B2200';
    ctx.beginPath();
    ctx.arc(fw * 0.52, -fh * 0.18, cellSize * 0.032, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(fw * 0.58, -fh * 0.24, cellSize * 0.013, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSnowball(r, c) {
    const cx = boardX + (c + 0.5) * cellSize;
    const cy = boardY + (r + 0.5) * cellSize;
    const rad = cellSize * 0.34;

    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(30, 68, 102, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + rad * 0.85, rad * 0.88, rad * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D fluffy sphere
    const sg = ctx.createRadialGradient(cx - rad * 0.32, cy - rad * 0.34, rad * 0.1, cx, cy, rad);
    sg.addColorStop(0, '#FFFFFF');
    sg.addColorStop(0.68, '#EAF5FF');
    sg.addColorStop(1, '#B8D7F0');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7AAAD0';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glossy snow highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - rad * 0.3, cy - rad * 0.3, rad * 0.22, rad * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDirectionAffordances() {
    if (anim || won) return;

    const pc = tileCenter(state.pr, state.pc);

    // Subtle move-affordance dots/chevrons for kids on Level 1-2 (plus crisp Level 1 onboarding cue!)
    if (!isDailyMode && level.id <= 2 && moves === 0 && hintDir === null) {
      const pulse = prefersReducedMotion ? 0.72 : 0.55 + 0.35 * Math.sin(clock * 4.5);

      if (level.id === 1) {
        // Warm golden ring around Pip
        ctx.save();
        ctx.beginPath();
        ctx.arc(pc.x, pc.y, cellSize * (0.43 + (prefersReducedMotion ? 0.03 : 0.06 * Math.sin(clock * 5.2))), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 171, 40, ${0.55 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      for (let d = 0; d < 4; d++) {
        const test = simulateMove(parsed, state, d);
        if (!test.changed) continue;
        const isBest = level.id === 1 && level1FirstDir === d;
        const bounce = isBest && !prefersReducedMotion ? Math.sin(clock * 6) * cellSize * 0.07 : 0;
        const dist = cellSize * (isBest ? 0.66 : 0.6) + bounce;
        const ax = pc.x + DC[d] * dist;
        const ay = pc.y + DR[d] * dist;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate([-Math.PI / 2, 0, Math.PI / 2, Math.PI][d]);
        if (isBest) {
          ctx.fillStyle = '#FFD147';
          ctx.strokeStyle = '#9C5E04';
          ctx.lineWidth = 2;
          ctx.lineJoin = 'round';
          const s = cellSize * 0.2;
          ctx.beginPath();
          ctx.moveTo(s, 0);
          ctx.lineTo(-s * 0.3, -s * 0.8);
          ctx.lineTo(-s * 0.1, 0);
          ctx.lineTo(-s * 0.3, s * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(36, 136, 216, ${pulse * 0.6})`;
          ctx.beginPath();
          ctx.moveTo(cellSize * 0.13, 0);
          ctx.lineTo(-cellSize * 0.08, -cellSize * 0.11);
          ctx.lineTo(-cellSize * 0.03, 0);
          ctx.lineTo(-cellSize * 0.08, cellSize * 0.11);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Live Exact BFS Golden Hint Arrow!
    if (hintDir !== null) {
      const bounce = Math.sin(clock * 6.5) * cellSize * 0.08;
      const dist = cellSize * 0.66 + bounce;
      const ax = pc.x + DC[hintDir] * dist;
      const ay = pc.y + DR[hintDir] * dist;
      const ang = [-Math.PI / 2, 0, Math.PI / 2, Math.PI][hintDir];

      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);

      // Golden glow
      ctx.shadowColor = 'rgba(245, 174, 24, 0.78)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#FFD147';
      ctx.strokeStyle = '#9C5E04';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';

      const s = cellSize * 0.25;
      ctx.beginPath();
      ctx.moveTo(s, 0);
      ctx.lineTo(-s * 0.2, -s * 0.85);
      ctx.lineTo(-s * 0.2, -s * 0.38);
      ctx.lineTo(-s * 0.95, -s * 0.38);
      ctx.lineTo(-s * 0.95, s * 0.38);
      ctx.lineTo(-s * 0.2, s * 0.38);
      ctx.lineTo(-s * 0.2, s * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPip() {
    const cx = boardX + (pipVisC + 0.5) * cellSize + pipWobble.x * cellSize * pipWobble.t;
    const cy = boardY + (pipVisR + 0.5) * cellSize + pipWobble.y * cellSize * pipWobble.t;
    const idleBob = anim ? 0 : Math.sin(clock * 3.4) * cellSize * 0.028;
    const s = cellSize * 0.42;

    ctx.save();
    ctx.translate(cx, cy + idleBob);

    // Shadow on ice
    ctx.fillStyle = 'rgba(24, 58, 92, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.84 - idleBob * 0.5, s * 0.72, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(pipScaleX, pipScaleY);

    // Little orange webbed feet
    ctx.fillStyle = '#FF9824';
    ctx.strokeStyle = '#C46408';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-s * 0.28, s * 0.74, s * 0.23, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(s * 0.28, s * 0.74, s * 0.23, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flapping flippers!
    const flap = anim
      ? Math.sin(clock * 28) * 0.35 + 0.42
      : Math.sin(clock * 3.4) * 0.12;
    ctx.fillStyle = '#233C54';
    ctx.save();
    ctx.translate(-s * 0.66, s * 0.1);
    ctx.rotate(0.4 + flap);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.22, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(s * 0.66, s * 0.1);
    ctx.rotate(-0.4 - flap);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.22, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Round penguin body
    ctx.fillStyle = '#294661';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.14, s * 0.66, s * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    // White belly
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.24, s * 0.45, s * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#294661';
    ctx.beginPath();
    ctx.arc(0, -s * 0.34, s * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Soft white face mask
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-s * 0.18, -s * 0.3, s * 0.24, 0, Math.PI * 2);
    ctx.arc(s * 0.18, -s * 0.3, s * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Expressive eyes (look slightly toward facing dir)
    const lookX = DC[pipFacingDir] * s * 0.06;
    const lookY = DR[pipFacingDir] * s * 0.05;

    if (won) {
      // Happy ^ ^ arcs!
      ctx.strokeStyle = '#172736';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.32, s * 0.11, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.2, -s * 0.32, s * 0.11, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else if (blinkAmount > 0.55) {
      // Blinking!
      ctx.strokeStyle = '#172736';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.29, -s * 0.34);
      ctx.lineTo(-s * 0.11, -s * 0.34);
      ctx.moveTo(s * 0.11, -s * 0.34);
      ctx.lineTo(s * 0.29, -s * 0.34);
      ctx.stroke();
    } else {
      const eyeR = pipBounceTime > 0 ? s * 0.125 : s * 0.105;
      ctx.fillStyle = '#162535';
      ctx.beginPath();
      ctx.arc(-s * 0.2 + lookX, -s * 0.34 + lookY, eyeR, 0, Math.PI * 2);
      ctx.arc(s * 0.2 + lookX, -s * 0.34 + lookY, eyeR, 0, Math.PI * 2);
      ctx.fill();

      // Sparkle catchlights
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-s * 0.17 + lookX, -s * 0.38 + lookY, eyeR * 0.36, 0, Math.PI * 2);
      ctx.arc(s * 0.23 + lookX, -s * 0.38 + lookY, eyeR * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 145, 168, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.19, s * 0.1, s * 0.065, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.34, -s * 0.19, s * 0.1, s * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute orange beak
    ctx.fillStyle = '#FF9F29';
    ctx.strokeStyle = '#C46308';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.23);
    ctx.lineTo(s * 0.12, -s * 0.23);
    ctx.lineTo(0, -s * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cozy Red Scarf + fluttering tail
    const scarfWave = anim ? -DC[pipFacingDir] * s * 0.18 : Math.sin(clock * 3) * s * 0.05;
    ctx.fillStyle = '#E84558';
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.02);
    ctx.quadraticCurveTo(0, s * 0.15, s * 0.45, -s * 0.02);
    ctx.lineTo(s * 0.42, s * 0.15);
    ctx.quadraticCurveTo(0, s * 0.3, -s * 0.42, s * 0.15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#CC3044';
    ctx.beginPath();
    ctx.moveTo(s * 0.16, s * 0.08);
    ctx.lineTo(s * 0.38 + scarfWave, s * 0.36);
    ctx.lineTo(s * 0.22 + scarfWave, s * 0.43);
    ctx.lineTo(s * 0.04, s * 0.14);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, canvasW, canvasH);
    const world = worldFor(level.world);

    drawBoardFrame(world);

    // Render static & dynamic tiles
    for (let r = 0; r < parsed.rows; r++) {
      for (let c = 0; c < parsed.cols; c++) {
        const cell = parsed.cells[r][c];
        if (cell === '#') {
          drawWallTile(r, c);
        } else if (cell === 'C') {
          const bit = parsed.thinIndex.get(`${r},${c}`);
          const broken = (displayState.brokenMask & (1 << bit)) !== 0;
          drawThinIceTile(r, c, broken);
        } else if (cell === '/' || cell === '\\') {
          drawBumperTile(r, c, cell);
        } else if (cell === 'G') {
          drawIglooTile(r, c);
        } else if (cell === 'F') {
          const bit = parsed.fishIndex.get(`${r},${c}`);
          if ((displayState.fishMask & (1 << bit)) === 0) {
            drawFishTile(r, c);
          }
        }
      }
    }

    // Chimney puffs
    for (const pf of chimneyPuffs) {
      ctx.fillStyle = `rgba(255, 255, 255, ${pf.life * 0.65})`;
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Icy sparkle trail behind Pip
    for (const sp of sparkles) {
      ctx.save();
      ctx.globalAlpha = sp.life * 0.85;
      ctx.fillStyle = '#FFFFFF';
      ctx.translate(sp.x, sp.y);
      const r = sp.r * sp.life;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.4);
      ctx.lineTo(r * 0.45, -r * 0.45);
      ctx.lineTo(r * 1.4, 0);
      ctx.lineTo(r * 0.45, r * 0.45);
      ctx.lineTo(0, r * 1.4);
      ctx.lineTo(-r * 0.45, r * 0.45);
      ctx.lineTo(-r * 1.4, 0);
      ctx.lineTo(-r * 0.45, -r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Pushable Snowballs (interpolating the actively shoved one if pushing)
    for (let i = 0; i < displayState.snowballs.length; i++) {
      const idx = displayState.snowballs[i];
      if (anim && anim.kind === 'push' && idx === anim.fromIdx) {
        const ease = 1 - Math.pow(1 - Math.min(1, anim.t), 2);
        const rr = anim.fromR + (anim.toR - anim.fromR) * ease;
        const cc = anim.fromC + (anim.toC - anim.fromC) * ease;
        drawSnowball(rr, cc);
      } else {
        drawSnowball(Math.floor(idx / parsed.cols), idx % parsed.cols);
      }
    }

    // Direction affordances & Golden BFS Hint arrow
    drawDirectionAffordances();

    // Little Pip!
    drawPip();

    // Crisp Level 1 floating onboarding pill (disappears after first slide)
    if (!isDailyMode && level.id === 1 && moves === 0 && !won && !anim) {
      const pc = tileCenter(state.pr, state.pc);
      const bob = prefersReducedMotion ? 0 : Math.sin(clock * 4.5) * 3.5;
      const label = 'SWIPE OR TAP';
      const fontSize = Math.max(11, Math.min(13, Math.round(cellSize * 0.19)));
      ctx.save();
      ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      const textW = ctx.measureText(label).width;
      const pillW = textW + 20;
      const pillH = fontSize + 13;
      const showBelow = state.pr <= 1;
      const px = Math.max(8, Math.min(canvasW - pillW - 8, pc.x - pillW / 2));
      const py = showBelow
        ? Math.min(canvasH - pillH - 6, pc.y + cellSize * 0.56 + 4 + bob)
        : Math.max(6, pc.y - cellSize * 0.56 - pillH - 4 + bob);

      ctx.shadowColor = 'rgba(24, 62, 96, 0.24)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      roundRectPath(px, py, pillW, pillH, pillH / 2);
      ctx.fillStyle = '#FFE484';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#C97F0E';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#4B2E04';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);
      ctx.restore();
    }

    // Burst particles & celebration confetti
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const c of confetti) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life * 1.4);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      if (c.star) {
        const s = c.w * 0.65;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? s : s * 0.38;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(c.phase))));
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      }
      ctx.restore();
    }

    // Subtle drifting ambient snow
    ctx.save();
    for (const f of snowflakes) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.nx * canvasW, f.ny * canvasH, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Main animation loop
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepAnimation(dt);
    render();
    requestAnimationFrame(frame);
  }

  // Boot
  if (progress.muted) AudioFX.setUserMuted(true);
  Portal.onMuteChange((m) => {
    AudioFX.setPortalMuted(m);
    updateMuteIcon();
  });

  const forcedDaily = getDailyUrlRequest();
  updateMuteIcon();
  updateTitleProgress();
  if (forcedDaily) {
    overlayTitle.classList.add('hidden');
    loadDailyLevel(forcedDaily, true);
  } else {
    loadLevel(currentIdx, false);
  }

  Portal.init().finally(() => {
    Portal.loadingFinished();
    if (forcedDaily) Portal.gameplayStart();
  });

  requestAnimationFrame(frame);
})();
