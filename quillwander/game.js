// Quillwander — Storybook Woodland Canvas Renderer & Interactive Controller
(function () {
  'use strict';

  const {
    DIRS,
    parseLevel,
    cloneState,
    applyStep,
    applyDirection,
    undoStep,
    solveFromState,
    findLastSolvablePrefix,
  } = window.AcornEngine;
  const { WORLDS, LEVELS } = window.AcornLevels;
  const Daily = window.AcornDaily;
  const Portal = window.PortalAdapter;
  const AudioFX = window.AcornAudio;

  const STORAGE_KEY = 'acorn_trail_progress_v1';

  // DOM references
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const stageWrap = document.getElementById('stage-wrap');

  const hudLevel = document.getElementById('hud-level');
  const hudWorld = document.getElementById('hud-world');
  const hudName = document.getElementById('hud-name');
  const hudTiles = document.getElementById('hud-tiles');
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

  // Crisp inline SVG icons (zero emojis / zero tofu boxes)
  const SVG_SOUND_ON =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>';
  const SVG_SOUND_OFF =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const SVG_CALENDAR =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  const SVG_CAMPAIGN =
    '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

  function starSvg(filled, size) {
    const fill = filled ? '#F7B924' : '#DDD2BE';
    const stroke = filled ? '#C8840D' : '#B5A58B';
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.2 6.2 20.3l1.1-6.5L2.6 9.2l6.5-.9L12 2.4z" fill="${fill}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  }

  const TIP_ICONS = {
    trail: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18 Q10 6 14 14 T21 6"/></svg>',
    number: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M11 8h2v8h-2z"/></svg>',
    twin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="9" cy="12" r="4.5"/><circle cx="15" cy="12" r="4.5"/></svg>',
    burrow: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>',
    master: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 6.5L21 10l-5.6 2.5L12 20l-3.4-7.5L3 10l6.6-1.5L12 2z"/></svg>',
    warn: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12.5"/><circle cx="12" cy="16" r="1" fill="currentColor"/></svg>',
  };

  const INTRO_CALLOUTS = {
    1: { icon: TIP_ICONS.trail, text: 'NEW: Drag, tap, or press Arrows to cover every grass tile to the Acorn Nest!' },
    7: { icon: TIP_ICONS.number, text: 'NEW: Pass through Numbered Stepping Stones (1, 2, 3...) in exact order!' },
    13: { icon: TIP_ICONS.twin, text: 'NEW: Twin Stones (x2) must be stepped on EXACTLY TWICE!' },
    19: { icon: TIP_ICONS.burrow, text: 'NEW: Step into a hollow Burrow Stump to pop out of its matching twin!' },
    25: { icon: TIP_ICONS.master, text: 'NEW: Master Woodland — combine Numbers, Twin Stones & Burrow Tunnels!' },
  };

  const WORLD_TIPS = {
    1: { icon: TIP_ICONS.trail, text: 'Cover every open grass tile in one unbroken trail ending at the Acorn Nest' },
    2: { icon: TIP_ICONS.number, text: 'Step onto Numbered Stones in order 1 -> 2 -> 3... along your trail!' },
    3: { icon: TIP_ICONS.twin, text: 'Cross every Twin Stone (x2) twice — drag back anytime to backtrack!' },
    4: { icon: TIP_ICONS.burrow, text: 'Enter either matching hollow stump to hop smoothly across the glade!' },
    5: { icon: TIP_ICONS.master, text: 'Master Woodland — weave through Numbers, Twin Stones & Burrows!' },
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
  let undosUsed = 0;
  let hintsUsed = 0;
  let won = false;
  let winTimer = null;
  let hintCell = null;      // { r, c, idx } next exact tile from current state
  let branchCell = null;    // { r, c, idx } last valid branch when stuck
  let level1FirstCell = null;
  let levelsCompletedSinceAd = 0;

  // Visual / Animation state
  let hazelVisR = 0;
  let hazelVisC = 0;
  let hazelTargetR = 0;
  let hazelTargetC = 0;
  let hazelFacingX = 1;
  let hazelFacingY = 0;
  let hazelHop = 0;
  let hazelScale = 1;
  let hazelWobble = { x: 0, y: 0, t: 0 };
  let goalShake = 0;
  let pulseTileIdx = -1;
  let pulseTileTimer = 0;
  let unvisitedPulseTimer = 0;
  let particles = [];
  let confetti = [];
  let ambientLeaves = [];
  let clock = 0;
  let nextBlinkAt = 2.2;
  let blinkAmount = 0;

  // Layout metrics
  let cellSize = 64;
  let boardX = 0;
  let boardY = 0;
  let boardW = 360;
  let boardH = 300;
  let canvasW = 600;
  let canvasH = 480;

  // Pointer drag state
  let dragging = false;
  let pointerId = null;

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
      const extras = [];
      if (parsed.twinCount > 0) extras.push('Twin Stone');
      if (parsed.burrowPairCount > 0) extras.push('Burrow');
      const extraText = extras.length > 0 ? ` + ${extras.join(' & ')}` : '';
      setTip(
        TIP_ICONS.master,
        `Daily · ${shortDate} — Follow 1..${parsed.maxNum}${extraText} to the Acorn Nest!`,
        null
      );
      return;
    }
    const intro = INTRO_CALLOUTS[lvlId];
    const tip = intro || WORLD_TIPS[wId] || WORLD_TIPS[1];
    setTip(tip.icon, tip.text, intro ? 'intro' : null);
  }

  function initAmbientLeaves() {
    if (ambientLeaves.length > 0) return;
    const colors = ['#e68a2e', '#d96b27', '#f0b840', '#7ca854', '#c95c32'];
    for (let i = 0; i < 16; i++) {
      ambientLeaves.push({
        nx: (i * 0.193 + 0.04) % 1,
        ny: (i * 0.271 + 0.08) % 1,
        vy: 0.00018 + (i % 4) * 0.00006,
        vx: ((i % 3) - 1) * 0.0001,
        size: 5 + (i % 3) * 2.5,
        rot: i * 0.9,
        vrot: (i % 2 === 0 ? 1 : -1) * (0.35 + (i % 3) * 0.15),
        phase: i * 1.3,
        color: colors[i % colors.length],
        alpha: 0.28 + (i % 3) * 0.09,
      });
    }
  }

  function tileCenter(r, c) {
    return {
      x: boardX + (c + 0.5) * cellSize,
      y: boardY + (r + 0.5) * cellSize,
    };
  }

  function spawnBurst(cx, cy, colors, count = 10, speed = 2.4) {
    if (prefersReducedMotion) return;
    const palette = Array.isArray(colors) ? colors : [colors];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.85);
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        r: 2.8 + Math.random() * 3.0,
        rot: Math.random() * Math.PI * 2,
        leaf: i % 3 === 0,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.024 + Math.random() * 0.018,
      });
    }
  }

  function spawnCelebrationConfetti() {
    if (prefersReducedMotion) return;
    const palette = ['#F7BA2A', '#E68A2E', '#62AB57', '#F5959E', '#A78BFA', '#FFF2B2'];
    for (let i = 0; i < 42; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
      const spd = 2.5 + Math.random() * 4.0;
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

  function clearHint() {
    hintCell = null;
    branchCell = null;
    btnUndo.classList.remove('btn-pulse');
  }

  function updateHud() {
    if (isDailyMode) {
      const shortDate = Daily.formatShortDate(dailyDateStr);
      hudLevel.textContent = 'Daily';
      hudWorld.textContent = `Daily · ${shortDate}`;
      hudName.textContent = `${parsed.rows}x${parsed.cols}`;
    } else {
      const w = worldFor(level.world);
      hudLevel.textContent = `${level.id}/${LEVELS.length}`;
      hudWorld.textContent = w.name;
      hudName.textContent = level.name;
    }

    hudTiles.textContent = `${state.visitedTotal}/${parsed.totalRequiredVisits}`;
    btnUndo.disabled = state.stepSizes.length === 0 || won;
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

  function updateTitleProgress() {
    let totalStars = 0;
    let cleared = 0;
    for (const lvl of LEVELS) {
      const s = progress.stars[lvl.id] || 0;
      if (s > 0) {
        cleared++;
        totalStars += s;
      }
    }

    const activeStreak = Daily.getActiveStreak(progress.daily, dailyDateStr);
    const todayRec = progress.daily.completed[dailyDateStr];
    if (todayRec) {
      btnDailyLabel.textContent = `Daily (${todayRec.stars}★)`;
    } else if (activeStreak > 0) {
      btnDailyLabel.textContent = `Daily · ${activeStreak}d`;
    } else {
      btnDailyLabel.textContent = 'Play Daily';
    }

    const parts = [];
    if (cleared > 0) {
      parts.push(`${cleared}/${LEVELS.length} trails · ${totalStars}/${LEVELS.length * 3} stars`);
    }
    if (activeStreak > 0) {
      parts.push(`Daily Streak: ${activeStreak} day${activeStreak === 1 ? '' : 's'}`);
    }
    titleProgress.textContent = parts.join('  ·  ');
  }

  function loadLevelCommon(lvlObj, dailyFlag) {
    if (winTimer) {
      clearTimeout(winTimer);
      winTimer = null;
    }
    isDailyMode = !!dailyFlag;
    level = lvlObj;
    parsed = parseLevel(level);
    state = cloneState(parsed.initialState);
    undosUsed = 0;
    hintsUsed = 0;
    won = false;
    dragging = false;
    clearHint();
    particles = [];
    confetti = [];
    level1FirstCell = null;
    if (!isDailyMode && level.id === 1) {
      const sol = solveFromState(parsed, parsed.initialState, 2000);
      if (sol.solvable && sol.nextCell) level1FirstCell = sol.nextCell;
    }
    goalShake = 0;
    pulseTileIdx = -1;
    pulseTileTimer = 0;
    unvisitedPulseTimer = 0;

    hazelVisR = parsed.startPos.r;
    hazelVisC = parsed.startPos.c;
    hazelTargetR = parsed.startPos.r;
    hazelTargetC = parsed.startPos.c;
    hazelFacingX = 1;
    hazelFacingY = 0;
    hazelHop = 0;
    hazelScale = 1;

    overlayWin.classList.add('hidden');
    applyWorldTheme(level.world, level.id);
    resizeBoard();
    updateHud();
  }

  function loadCampaignLevel(idx) {
    currentIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    progress.lastLevel = currentIdx;
    saveProgress();
    loadLevelCommon(LEVELS[currentIdx], false);
  }

  function loadDailyPuzzle(dateOverride) {
    dailyDateStr = dateOverride || resolveDailyDate();
    const dailyLvl = Daily.generateDailyLevel(dailyDateStr, window.AcornEngine);
    loadLevelCommon(dailyLvl, true);
  }

  function resizeBoard() {
    const rect = stageWrap.getBoundingClientRect();
    const availW = Math.max(240, rect.width);
    const availH = Math.max(200, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvasW = Math.floor(availW);
    canvasH = Math.floor(availH);
    canvas.width = Math.floor(canvasW * dpr);
    canvas.height = Math.floor(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = 24;
    const padY = 22;
    const maxTileW = (canvasW - padX * 2) / parsed.cols;
    const maxTileH = (canvasH - padY * 2) / parsed.rows;
    cellSize = Math.floor(Math.max(36, Math.min(88, maxTileW, maxTileH)));
    boardW = cellSize * parsed.cols;
    boardH = cellSize * parsed.rows;
    boardX = Math.floor((canvasW - boardW) / 2);
    boardY = Math.floor((canvasH - boardH) / 2);
  }

  function computeStars() {
    if (hintsUsed === 0 && undosUsed <= 4) return 3;
    if (hintsUsed <= 1) return 2;
    return 1;
  }

  function handleWin() {
    if (won) return;
    won = true;
    dragging = false;
    clearHint();
    updateHud();
    Portal.gameplayStop();
    Portal.happytime();
    AudioFX.playWin();

    const gc = tileCenter(parsed.goalPos.r, parsed.goalPos.c);
    spawnBurst(gc.x, gc.y, ['#f7ba2a', '#e68a2e', '#62ab57', '#fff2b2'], 28, 3.6);
    spawnCelebrationConfetti();

    const stars = computeStars();
    lastEarnedStars = stars;
    if (winBadge) {
      winBadge.textContent = stars === 3
        ? (isDailyMode ? 'Daily Flawless!' : 'Flawless Trail!')
        : stars === 2
          ? 'Clever Path!'
          : 'Acorn Collected!';
    }

    if (isDailyMode) {
      const rec = Daily.recordDailyCompletion(progress.daily, dailyDateStr, stars, undosUsed, hintsUsed);
      saveProgress();
      updateTitleProgress();

      const shortDate = Daily.formatShortDate(dailyDateStr);
      winHeading.textContent = `Daily · ${shortDate}`;
      winStars.innerHTML = [1, 2, 3].map((i) => starSvg(i <= stars, 36)).join('');
      winStreak.style.display = 'block';
      winStreak.textContent = `Streak: ${rec.streak} day${rec.streak === 1 ? '' : 's'} (Best: ${rec.bestStreak})`;
      winStats.textContent = hintsUsed > 0
        ? `${parsed.totalRequiredVisits} tiles traced · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}`
        : undosUsed === 0
          ? `${parsed.totalRequiredVisits} tiles traced · Flawless clean trail!`
          : `${parsed.totalRequiredVisits} tiles traced · ${undosUsed} backtrack${undosUsed === 1 ? '' : 's'}`;

      const shareText = Daily.buildShareText(
        dailyDateStr,
        stars,
        parsed.totalRequiredVisits,
        undosUsed,
        hintsUsed,
        rec.streak
      );
      btnCopyResult.style.display = 'inline-flex';
      btnCopyResult.textContent = 'Copy Result';
      btnCopyResult.setAttribute('data-share-text', shareText);
      btnNext.textContent = 'Play Campaign';
    } else {
      const prev = progress.stars[level.id] || 0;
      if (stars > prev) progress.stars[level.id] = stars;
      if (currentIdx + 1 < LEVELS.length) {
        progress.lastLevel = Math.max(progress.lastLevel || 0, currentIdx + 1);
      }
      saveProgress();
      updateTitleProgress();

      winHeading.textContent = currentIdx === LEVELS.length - 1 ? 'Woodland Master!' : 'Acorn Found!';
      winStars.innerHTML = [1, 2, 3].map((i) => starSvg(i <= stars, 36)).join('');
      winStreak.style.display = 'none';
      winStats.textContent = hintsUsed > 0
        ? `${parsed.totalRequiredVisits} tiles · ${hintsUsed} hint${hintsUsed === 1 ? '' : 's'}`
        : undosUsed === 0
          ? `${parsed.totalRequiredVisits} tiles · Clean unbroken trail!`
          : `${parsed.totalRequiredVisits} tiles · ${undosUsed} undo${undosUsed === 1 ? '' : 's'}`;

      btnCopyResult.style.display = 'none';
      btnNext.textContent = currentIdx === LEVELS.length - 1 ? 'Play Again' : 'Next Level';
    }

    winTimer = setTimeout(() => {
      overlayWin.classList.remove('hidden');
    }, 420);
  }

  function triggerBlockedFeedback(res, tr, tc) {
    const head = state.trail[state.trail.length - 1];
    const dx = Math.sign(tc - head.c);
    const dy = Math.sign(tr - head.r);
    hazelWobble = { x: dx * 5, y: dy * 5, t: 1 };

    if (res.reason === 'goal-locked') {
      goalShake = 1;
      unvisitedPulseTimer = 1.4;
      AudioFX.playLockedGoal();
      const remCount = parsed.totalRequiredVisits - state.visitedTotal - 1;
      setTip(
        TIP_ICONS.warn,
        remCount > 0
          ? `Cover ${remCount} more tile${remCount === 1 ? '' : 's'} before entering the Acorn Nest!`
          : 'Collect every Numbered Stone before entering the Acorn Nest!',
        'warn'
      );
    } else if (res.reason === 'wrong-number' && res.expectedNum) {
      const expIdx = parsed.numPositions.get(res.expectedNum);
      if (typeof expIdx === 'number') {
        pulseTileIdx = expIdx;
        pulseTileTimer = 1.5;
      }
      AudioFX.playLockedGoal();
      setTip(
        TIP_ICONS.warn,
        `Step on Stone ${res.expectedNum} before Stone ${parsed.numAt[res.targetIdx]}!`,
        'warn'
      );
    } else if (res.reason === 'blocked') {
      AudioFX.playBlocked();
    }
  }

  function handleStepResult(res, tr, tc, isDragMove) {
    if (!res.changed) {
      if (!isDragMove && (res.reason === 'goal-locked' || res.reason === 'wrong-number' || res.reason === 'blocked')) {
        triggerBlockedFeedback(res, tr, tc);
      } else if (isDragMove && (res.reason === 'goal-locked' || res.reason === 'wrong-number')) {
        if (hazelWobble.t <= 0.1) triggerBlockedFeedback(res, tr, tc);
      }
      return false;
    }

    clearHint();
    const prevHead = state.trail[state.trail.length - 1];
    state = res.nextState;
    const newHead = state.trail[state.trail.length - 1];

    if (res.kind === 'backtrack' || res.kind === 'backtrack-burrow') {
      undosUsed++;
      hazelTargetR = newHead.r;
      hazelTargetC = newHead.c;
      if (res.kind === 'backtrack-burrow') {
        hazelVisR = newHead.r;
        hazelVisC = newHead.c;
        hazelScale = 0.55;
      }
      AudioFX.playBacktrack(state.visitedTotal);
      updateHud();
      return true;
    }

    // Forward step
    if (res.kind === 'burrow') {
      const enterR = (res.enteredIdx / parsed.cols) | 0;
      const enterC = res.enteredIdx % parsed.cols;
      const p1 = tileCenter(enterR, enterC);
      const p2 = tileCenter(newHead.r, newHead.c);
      const burstColors = res.burrowType === 'B'
        ? ['#a78bfa', '#7c3aed', '#f3e8ff']
        : ['#fbbf24', '#d97706', '#fef3c7'];
      spawnBurst(p1.x, p1.y, burstColors, 10, 2.2);
      spawnBurst(p2.x, p2.y, burstColors, 14, 2.6);
      hazelVisR = newHead.r;
      hazelVisC = newHead.c;
      hazelTargetR = newHead.r;
      hazelTargetC = newHead.c;
      hazelScale = 0.35;
      hazelHop = 1;
      AudioFX.playBurrow();
    } else {
      const dx = newHead.c - prevHead.c;
      const dy = newHead.r - prevHead.r;
      if (dx !== 0 || dy !== 0) {
        hazelFacingX = dx;
        hazelFacingY = dy;
      }
      hazelTargetR = newHead.r;
      hazelTargetC = newHead.c;
      hazelHop = 1;

      const pt = tileCenter(newHead.r, newHead.c);
      if (res.collectedNum > 0) {
        spawnBurst(pt.x, pt.y, ['#f7ba2a', '#fde68a', '#e87a24'], 12, 2.4);
        AudioFX.playNumber(res.collectedNum);
      } else if (res.twinRemaining >= 0) {
        const done = res.twinRemaining === 0;
        spawnBurst(pt.x, pt.y, done ? ['#52b788', '#d8f3dc', '#f7ba2a'] : ['#f5a623', '#fef3c7'], 10, 2.1);
        AudioFX.playTwin(done);
      } else {
        spawnBurst(pt.x, pt.y, ['#f5c249', '#e68a2e', '#8db858'], 5, 1.5);
        AudioFX.playStep(state.visitedTotal - 2);
      }
    }

    updateHud();
    if (res.solved) {
      handleWin();
    }
    return true;
  }

  function stepToCell(tr, tc, isDragMove = false) {
    if (won) return false;
    AudioFX.unlock();
    const res = applyStep(parsed, state, tr, tc);
    return handleStepResult(res, tr, tc, isDragMove);
  }

  function stepDirection(dir) {
    if (won) return false;
    if (!overlayTitle.classList.contains('hidden') || !overlayWin.classList.contains('hidden') || !overlayMap.classList.contains('hidden')) {
      return false;
    }
    AudioFX.unlock();
    const head = state.trail[state.trail.length - 1];
    const res = applyDirection(parsed, state, dir);
    const tr = head.r + [-1, 0, 1, 0][dir];
    const tc = head.c + [0, 1, 0, -1][dir];
    return handleStepResult(res, tr, tc, false);
  }

  function performUndo() {
    if (won || state.stepSizes.length === 0) return;
    AudioFX.unlock();
    const u = undoStep(parsed, state);
    if (!u.changed) return;
    clearHint();
    undosUsed++;
    state = u.nextState;
    const head = state.trail[state.trail.length - 1];
    hazelTargetR = head.r;
    hazelTargetC = head.c;
    if (u.popped.length > 1) {
      hazelVisR = head.r;
      hazelVisC = head.c;
      hazelScale = 0.55;
    }
    AudioFX.playBacktrack(state.visitedTotal);
    updateHud();
  }

  function performRestart() {
    AudioFX.unlock();
    if (isDailyMode) {
      loadLevelCommon(level, true);
    } else {
      loadLevelCommon(LEVELS[currentIdx], false);
    }
    Portal.gameplayStart();
  }

  async function requestHint() {
    if (won) return;
    AudioFX.unlock();

    const allowed = await Portal.requestRewardedAd(
      () => AudioFX.setPortalMuted(true),
      () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
    );
    if (!allowed) return;

    const sol = solveFromState(parsed, state, 14000);
    if (sol.solvable && sol.nextCell) {
      hintsUsed++;
      hintCell = sol.nextCell;
      branchCell = null;
      btnUndo.classList.remove('btn-pulse');
      AudioFX.playHint(false);
      const pt = tileCenter(hintCell.r, hintCell.c);
      spawnBurst(pt.x, pt.y, ['#ffd762', '#fff7cc', '#f59e0b'], 10, 2.0);
      setTip(TIP_ICONS.master, 'Hint: Step onto the glowing golden ring!', 'intro');
      return;
    }

    // Dead end! Find the last valid branch & pulse Undo
    const back = findLastSolvablePrefix(parsed, state, 12000);
    hintsUsed++;
    hintCell = null;
    branchCell = back.found ? back.branchCell : null;
    btnUndo.classList.add('btn-pulse');
    AudioFX.playHint(true);
    setTip(
      TIP_ICONS.warn,
      back.found && back.undoCount > 0
        ? `Dead end! Undo ${back.undoCount} step${back.undoCount === 1 ? '' : 's'} back to the glowing tile.`
        : 'Dead end! Tap Undo or Restart to try another path.',
      'warn'
    );
  }

  // Hit testing for pointer drag/tap
  function pointerToCell(clientX, clientY, insetFrac = 0) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const colFloat = (x - boardX) / cellSize;
    const rowFloat = (y - boardY) / cellSize;
    const c = Math.floor(colFloat);
    const r = Math.floor(rowFloat);
    if (r < 0 || r >= parsed.rows || c < 0 || c >= parsed.cols) return null;
    if (insetFrac > 0) {
      const fx = colFloat - c;
      const fy = rowFloat - r;
      if (fx < insetFrac || fx > 1 - insetFrac || fy < insetFrac || fy > 1 - insetFrac) {
        return null;
      }
    }
    return { r, c };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (won) return;
    if (!overlayTitle.classList.contains('hidden') || !overlayWin.classList.contains('hidden') || !overlayMap.classList.contains('hidden')) {
      return;
    }
    AudioFX.unlock();
    const cell = pointerToCell(e.clientX, e.clientY, 0);
    if (!cell) return;

    const head = state.trail[state.trail.length - 1];
    if (cell.r === head.r && cell.c === head.c) {
      dragging = true;
      pointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    // Attempt adjacent step or backtrack (including paired burrow entrance backtrack)
    const stepped = stepToCell(cell.r, cell.c, false);
    if (stepped) {
      dragging = true;
      pointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }

    // If tapping a non-adjacent earlier tile on the trail that is already satisfied, smoothly rewind to it!
    const targetIdx = cell.r * parsed.cols + cell.c;
    if (state.visits[targetIdx] > 0 && state.visits[targetIdx] === parsed.reqVisits[targetIdx]) {
      const pos = state.trail.findIndex((n) => n.idx === targetIdx);
      if (pos >= 0 && pos < state.trail.length - 1) {
        while (state.trail.length - 1 > pos && state.stepSizes.length > 0) {
          const u = undoStep(parsed, state);
          if (!u.changed) break;
          state = u.nextState;
        }
        clearHint();
        undosUsed++;
        const newHead = state.trail[state.trail.length - 1];
        hazelTargetR = newHead.r;
        hazelTargetC = newHead.c;
        hazelVisR = newHead.r;
        hazelVisC = newHead.c;
        AudioFX.playBacktrack(state.visitedTotal);
        updateHud();
        dragging = true;
        pointerId = e.pointerId;
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId || won) return;
    // Slight 12% margin inset while dragging avoids accidental corner snags on diagonal sweeps
    const cell = pointerToCell(e.clientX, e.clientY, 0.1);
    if (!cell) return;

    const head = state.trail[state.trail.length - 1];
    if (cell.r === head.r && cell.c === head.c) return;

    const dr = cell.r - head.r;
    const dc = cell.c - head.c;
    const dist = Math.abs(dr) + Math.abs(dc);

    if (dist === 1) {
      stepToCell(cell.r, cell.c, true);
    } else if (dist === 2 && (dr === 0 || dc === 0)) {
      // Smooth 2-tile straight-line fast drag bridge
      const midR = head.r + Math.sign(dr);
      const midC = head.c + Math.sign(dc);
      if (stepToCell(midR, midC, true)) {
        stepToCell(cell.r, cell.c, true);
      }
    }
  });

  function endDrag(e) {
    if (e.pointerId === pointerId) {
      dragging = false;
      pointerId = null;
    }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      stepDirection(DIRS.UP);
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      stepDirection(DIRS.RIGHT);
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      stepDirection(DIRS.DOWN);
    } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      e.preventDefault();
      stepDirection(DIRS.LEFT);
    } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
      if (overlayTitle.classList.contains('hidden') && overlayWin.classList.contains('hidden') && overlayMap.classList.contains('hidden')) {
        e.preventDefault();
        performUndo();
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (overlayTitle.classList.contains('hidden') && overlayWin.classList.contains('hidden') && overlayMap.classList.contains('hidden')) {
        e.preventDefault();
        performRestart();
      }
    } else if (e.key === 'h' || e.key === 'H') {
      if (overlayTitle.classList.contains('hidden') && overlayWin.classList.contains('hidden') && overlayMap.classList.contains('hidden')) {
        e.preventDefault();
        requestHint();
      }
    }
  });

  // Woodland Map UI
  function buildWoodlandMap() {
    const shortDate = Daily.formatShortDate(dailyDateStr);
    const todayRec = progress.daily.completed[dailyDateStr];
    const activeStreak = Daily.getActiveStreak(progress.daily, dailyDateStr);

    mapDailyTitle.textContent = `Daily Puzzle · ${shortDate}`;
    if (todayRec) {
      mapDailyStatus.textContent = `${'★'.repeat(todayRec.stars)}${'☆'.repeat(3 - todayRec.stars)} · Streak ${activeStreak}d`;
    } else if (activeStreak > 0) {
      mapDailyStatus.textContent = `Play · Streak ${activeStreak}d`;
    } else {
      mapDailyStatus.textContent = 'Play';
    }
    btnMapDaily.classList.toggle('current', isDailyMode);

    mapContent.innerHTML = '';
    for (const w of WORLDS) {
      const block = document.createElement('div');
      block.className = 'world-block';

      const title = document.createElement('div');
      title.className = 'world-title';
      title.textContent = `World ${w.id} · ${w.name}`;
      block.appendChild(title);

      const grid = document.createElement('div');
      grid.className = 'level-grid';

      const wLevels = LEVELS.filter((l) => l.world === w.id);
      for (const l of wLevels) {
        const idx = LEVELS.findIndex((x) => x.id === l.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'lvl-btn' + (!isDailyMode && idx === currentIdx ? ' current' : '');

        const num = document.createElement('span');
        num.textContent = String(l.id);
        btn.appendChild(num);

        const st = document.createElement('span');
        st.className = 'lvl-stars';
        const earned = progress.stars[l.id] || 0;
        st.innerHTML = [1, 2, 3].map((i) => starSvg(i <= earned, 12)).join('');
        btn.appendChild(st);

        btn.addEventListener('click', () => {
          AudioFX.unlock();
          overlayMap.classList.add('hidden');
          loadCampaignLevel(idx);
          Portal.gameplayStart();
        });
        grid.appendChild(btn);
      }

      block.appendChild(grid);
      mapContent.appendChild(block);
    }
  }

  // Button wiring
  btnStart.addEventListener('click', () => {
    AudioFX.unlock();
    overlayTitle.classList.add('hidden');
    loadCampaignLevel(currentIdx);
    Portal.gameplayStart();
  });

  btnDaily.addEventListener('click', () => {
    AudioFX.unlock();
    overlayTitle.classList.add('hidden');
    loadDailyPuzzle();
    Portal.gameplayStart();
  });

  btnMapDaily.addEventListener('click', () => {
    AudioFX.unlock();
    overlayMap.classList.add('hidden');
    loadDailyPuzzle();
    Portal.gameplayStart();
  });

  if (btnModeToggle) {
    btnModeToggle.addEventListener('click', () => {
      AudioFX.unlock();
      overlayTitle.classList.add('hidden');
      overlayWin.classList.add('hidden');
      overlayMap.classList.add('hidden');
      if (isDailyMode) {
        loadCampaignLevel(currentIdx);
      } else {
        loadDailyPuzzle(Daily.getTodayDateStr());
      }
      Portal.gameplayStart();
    });
  }

  btnLevels.addEventListener('click', () => {
    AudioFX.unlock();
    Portal.gameplayStop();
    buildWoodlandMap();
    overlayMap.classList.remove('hidden');
  });

  btnCloseMap.addEventListener('click', () => {
    overlayMap.classList.add('hidden');
    if (!won) Portal.gameplayStart();
  });

  btnHint.addEventListener('click', () => {
    requestHint();
  });

  btnUndo.addEventListener('click', () => {
    performUndo();
  });

  btnReset.addEventListener('click', () => {
    performRestart();
  });

  btnMute.addEventListener('click', () => {
    AudioFX.unlock();
    const nextMuted = !AudioFX.isUserMuted();
    AudioFX.setUserMuted(nextMuted);
    progress.muted = nextMuted;
    saveProgress();
    btnMute.innerHTML = AudioFX.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  btnReplay.addEventListener('click', () => {
    AudioFX.unlock();
    overlayWin.classList.add('hidden');
    performRestart();
  });

  btnNext.addEventListener('click', async () => {
    AudioFX.unlock();
    overlayWin.classList.add('hidden');

    if (isDailyMode) {
      loadCampaignLevel(currentIdx);
      Portal.gameplayStart();
      return;
    }

    levelsCompletedSinceAd++;
    if (levelsCompletedSinceAd >= 3) {
      levelsCompletedSinceAd = 0;
      await Portal.requestMidgameAd(
        () => AudioFX.setPortalMuted(true),
        () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
      );
    }

    const nextIdx = currentIdx + 1 < LEVELS.length ? currentIdx + 1 : 0;
    loadCampaignLevel(nextIdx);
    Portal.gameplayStart();
  });

  btnCopyResult.addEventListener('click', () => {
    const text = btnCopyResult.getAttribute('data-share-text') || '';
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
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
  });

  window.addEventListener('resize', resizeBoard);

  // ===========================================================================
  // Canvas 2D Storybook Woodland Renderer
  // ===========================================================================

  function roundedRectPath(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawAmbientLeaves(dt) {
    for (const lf of ambientLeaves) {
      lf.ny += lf.vy * dt * 60;
      lf.nx += (lf.vx + Math.sin(clock * 0.9 + lf.phase) * 0.00014) * dt * 60;
      lf.rot += lf.vrot * dt;
      if (lf.ny > 1.08) {
        lf.ny = -0.06;
        lf.nx = (lf.nx + 0.37) % 1;
      }
      if (lf.nx < -0.05) lf.nx = 1.05;
      if (lf.nx > 1.05) lf.nx = -0.05;

      const x = lf.nx * canvasW;
      const y = lf.ny * canvasH;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(lf.rot);
      ctx.globalAlpha = lf.alpha;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.moveTo(0, -lf.size);
      ctx.quadraticCurveTo(lf.size * 0.85, 0, 0, lf.size);
      ctx.quadraticCurveTo(-lf.size * 0.85, 0, 0, -lf.size);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawObstacle(r, c, x, y, s) {
    const variant = (r * 7 + c * 13 + parsed.id) % 3;
    const cx = x + s * 0.5;
    const cy = y + s * 0.5;

    // Soft mossy ground under obstacle
    roundedRectPath(x + 2, y + 2, s - 4, s - 4, s * 0.22);
    ctx.fillStyle = '#5c7c42';
    ctx.fill();

    if (variant === 0) {
      // Cozy woodland pine / autumn bush tree
      ctx.fillStyle = 'rgba(42, 30, 14, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.27, s * 0.32, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Trunk
      ctx.fillStyle = '#734521';
      ctx.fillRect(cx - s * 0.08, cy + s * 0.06, s * 0.16, s * 0.22);

      // Foliage puffs
      const canopy = [
        { ox: -0.14, oy: 0.02, rad: 0.21, col: '#3d7438' },
        { ox: 0.15, oy: 0.03, rad: 0.2, col: '#4a8540' },
        { ox: 0, oy: -0.11, rad: 0.24, col: '#5b9a4b' },
      ];
      for (const puff of canopy) {
        ctx.fillStyle = puff.col;
        ctx.beginPath();
        ctx.arc(cx + puff.ox * s, cy + puff.oy * s, puff.rad * s, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tiny autumn berry accents
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(cx - s * 0.08, cy - s * 0.12, s * 0.045, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.1, cy - s * 0.02, s * 0.04, 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === 1) {
      // Mossy woodland boulder
      ctx.fillStyle = 'rgba(42, 30, 14, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.24, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8b8a7d';
      ctx.strokeStyle = '#626155';
      ctx.lineWidth = Math.max(1.5, s * 0.03);
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.32, cy + s * 0.18);
      ctx.quadraticCurveTo(cx - s * 0.34, cy - s * 0.14, cx - s * 0.08, cy - s * 0.25);
      ctx.quadraticCurveTo(cx + s * 0.24, cy - s * 0.26, cx + s * 0.33, cy + s * 0.14);
      ctx.quadraticCurveTo(cx + s * 0.12, cy + s * 0.26, cx - s * 0.32, cy + s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit moss cap
      ctx.fillStyle = '#7db151';
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.05, cy - s * 0.14, s * 0.17, s * 0.09, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Autumn maple bush with red/orange berries
      ctx.fillStyle = 'rgba(42, 30, 14, 0.2)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.25, s * 0.33, s * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      const puffs = [
        { ox: -0.15, oy: 0.06, rad: 0.19, col: '#b85322' },
        { ox: 0.16, oy: 0.06, rad: 0.18, col: '#cc6826' },
        { ox: 0, oy: -0.07, rad: 0.23, col: '#df832b' },
      ];
      for (const puff of puffs) {
        ctx.fillStyle = puff.col;
        ctx.beginPath();
        ctx.arc(cx + puff.ox * s, cy + puff.oy * s, puff.rad * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(cx - s * 0.07, cy - s * 0.1, s * 0.045, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.1, cy + s * 0.03, s * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStartMat(cx, cy, s) {
    ctx.save();
    ctx.fillStyle = 'rgba(130, 168, 86, 0.26)';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(104, 140, 62, 0.48)';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
  }

  function drawAcornNest(cx, cy, s, unlocked) {
    ctx.save();
    if (goalShake > 0) {
      ctx.translate(Math.sin(clock * 46) * 4 * goalShake, 0);
    }

    // Golden pulsing aura when unlocked & ready for final step!
    if (unlocked) {
      const pulse = 0.5 + 0.5 * Math.sin(clock * 5.2);
      const grad = ctx.createRadialGradient(cx, cy, s * 0.12, cx, cy, s * (0.48 + pulse * 0.08));
      grad.addColorStop(0, 'rgba(255, 224, 102, 0.72)');
      grad.addColorStop(1, 'rgba(255, 210, 64, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, s * (0.48 + pulse * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }

    // Woven twig nest
    ctx.fillStyle = '#8f5b2e';
    ctx.strokeStyle = '#5e3818';
    ctx.lineWidth = Math.max(1.5, s * 0.032);
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.14, s * 0.34, s * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c48d52';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.11, s * 0.26, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Plump Golden Acorn
    const bob = unlocked ? Math.sin(clock * 4.5) * s * 0.035 : 0;
    const ay = cy - s * 0.02 + bob;

    ctx.fillStyle = unlocked ? '#ffca2c' : '#e6a825';
    ctx.strokeStyle = '#8f550b';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.17, ay - s * 0.04);
    ctx.quadraticCurveTo(cx - s * 0.18, ay + s * 0.16, cx, ay + s * 0.22);
    ctx.quadraticCurveTo(cx + s * 0.18, ay + s * 0.16, cx + s * 0.17, ay - s * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Acorn Cap
    ctx.fillStyle = '#7e481e';
    ctx.strokeStyle = '#4e290d';
    ctx.beginPath();
    ctx.ellipse(cx, ay - s * 0.07, s * 0.2, s * 0.11, 0, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(cx, ay + s * 0.02, cx - s * 0.2, ay - s * 0.07);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stem
    ctx.beginPath();
    ctx.moveTo(cx, ay - s * 0.18);
    ctx.lineTo(cx + s * 0.02, ay - s * 0.25);
    ctx.strokeStyle = '#4e290d';
    ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = 'rgba(255, 250, 224, 0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - s * 0.06, ay + s * 0.06, s * 0.045, s * 0.065, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawNumberStone(cx, cy, s, num, visited, isNext, isPulsing) {
    ctx.save();
    const rad = s * 0.31;

    if (isNext && !visited) {
      const p = 0.5 + 0.5 * Math.sin(clock * 5.0);
      ctx.strokeStyle = `rgba(245, 166, 35, ${0.42 + p * 0.45})`;
      ctx.lineWidth = Math.max(2.5, s * 0.06);
      ctx.beginPath();
      ctx.arc(cx, cy, rad + s * (0.045 + p * 0.045), 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isPulsing) {
      const p = 0.5 + 0.5 * Math.sin(clock * 14);
      ctx.strokeStyle = `rgba(230, 82, 46, ${0.5 + p * 0.5})`;
      ctx.lineWidth = Math.max(3, s * 0.075);
      ctx.beginPath();
      ctx.arc(cx, cy, rad + s * 0.08, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Carved stone medallion
    ctx.fillStyle = visited
      ? '#4d9652'
      : isNext
        ? '#fff5d1'
        : '#f2ead9';
    ctx.strokeStyle = visited
      ? '#2d6832'
      : isNext
        ? '#d98414'
        : '#9c8666';
    ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bold numeral
    ctx.fillStyle = visited ? '#ffffff' : isNext ? '#592d06' : '#4a3621';
    ctx.font = `900 ${Math.round(s * 0.36)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), cx, cy + s * 0.015);
    ctx.restore();
  }

  function drawTwinStone(cx, cy, s, visitsDone) {
    ctx.save();
    const rem = 2 - visitsDone;
    const rad = s * 0.36;

    // Octagonal moss-rimmed stone slab
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI / 4) * i + Math.PI / 8;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = rem === 0 ? '#daf0d8' : rem === 1 ? '#fff0c2' : '#e6ebe0';
    ctx.strokeStyle = rem === 0 ? '#3f8a47' : rem === 1 ? '#d98212' : '#6d8a68';
    ctx.lineWidth = Math.max(2, s * 0.045);
    ctx.fill();
    ctx.stroke();

    // Inner ring
    ctx.strokeStyle = rem === 0 ? 'rgba(63, 138, 71, 0.35)' : rem === 1 ? 'rgba(217, 130, 18, 0.4)' : 'rgba(109, 138, 104, 0.35)';
    ctx.lineWidth = Math.max(1.2, s * 0.025);
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // Corner pip gems (top-right & top-left) so they stay legible even under the ribbon!
    const pipR = Math.max(3, s * 0.072);
    const pipOffsets = [
      { ox: -s * 0.24, oy: -s * 0.24 },
      { ox: s * 0.24, oy: -s * 0.24 },
    ];
    for (let i = 0; i < 2; i++) {
      const filled = i < rem;
      ctx.fillStyle = filled ? '#f59e0b' : '#4d9652';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, s * 0.028);
      ctx.beginPath();
      ctx.arc(cx + pipOffsets[i].ox, cy + pipOffsets[i].oy, pipR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Center badge text when still needing visits
    if (rem > 0) {
      ctx.fillStyle = rem === 1 ? '#8a4806' : '#3d5939';
      ctx.font = `900 ${Math.round(s * 0.25)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rem === 2 ? 'x2' : 'x1', cx, cy + s * 0.01);
    }

    ctx.restore();
  }

  function drawBurrowTile(cx, cy, s, bType, visited) {
    ctx.save();
    const isViolet = bType === 'B';
    const glowCol = isViolet ? '#8b5cf6' : '#f59e0b';
    const rimCol = isViolet ? '#6d28d9' : '#c26d0c';
    const lightCol = isViolet ? '#ddd6fe' : '#fde68a';

    // Subtle breathing glow ring
    const p = 0.5 + 0.5 * Math.sin(clock * 3.8 + (isViolet ? 2.1 : 0));
    const grad = ctx.createRadialGradient(cx, cy, s * 0.14, cx, cy, s * (0.43 + p * 0.04));
    grad.addColorStop(0, isViolet ? 'rgba(139, 92, 246, 0.35)' : 'rgba(245, 158, 11, 0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
    ctx.fill();

    // Hollow wooden tree-stump rim
    ctx.fillStyle = '#8b572e';
    ctx.strokeStyle = '#563115';
    ctx.lineWidth = Math.max(1.8, s * 0.036);
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Color-coded glowing inner ring
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = Math.max(2.6, s * 0.06);
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.27, 0, Math.PI * 2);
    ctx.stroke();

    // Cozy dark burrow center
    ctx.fillStyle = visited ? '#3a2a1d' : '#2a1a10';
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.21, 0, Math.PI * 2);
    ctx.fill();

    // Colorblind-friendly emblem inside burrow (circle/sun for A, diamond for B)
    ctx.fillStyle = lightCol;
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.2;
    if (isViolet) {
      const d = s * 0.11;
      ctx.beginPath();
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx + d, cy);
      ctx.lineTo(cx, cy + d);
      ctx.lineTo(cx - d, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawTrailRibbon(world) {
    const trail = state.trail;
    if (trail.length < 2) return;

    const ribbonW = Math.max(10, cellSize * 0.36);
    const borderW = ribbonW + Math.max(4, cellSize * 0.09);

    // Draw burrow magical dashed arcs for traversed burrow jumps
    for (let i = 1; i < trail.length; i++) {
      if (!trail[i].viaBurrow) continue;
      const a = tileCenter(trail[i - 1].r, trail[i - 1].c);
      const b = tileCenter(trail[i].r, trail[i].c);
      const bType = parsed.burrowType[trail[i].idx];
      ctx.save();
      ctx.strokeStyle = bType === 'B' ? 'rgba(139, 92, 246, 0.55)' : 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = Math.max(3, cellSize * 0.075);
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -clock * 28;
      ctx.beginPath();
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 - cellSize * 0.35;
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }

    // Partition contiguous non-burrow segments into base pass vs second-pass bridge crossings
    // so normal corners fuse seamlessly with zero internal seam lines, while Twin Stone crossings weave cleanly on top!
    const baseSegs = [];
    const bridgeSegs = [];
    const seenCount = new Uint8Array(parsed.size);
    seenCount[trail[0].idx] = 1;

    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i - 1];
      const cur = trail[i];
      if (cur.viaBurrow) {
        seenCount[cur.idx]++;
        continue;
      }
      const p1 = tileCenter(prev.r, prev.c);
      const p2 = tileCenter(cur.r, cur.c);
      const isSecondPass = seenCount[cur.idx] >= 1 || seenCount[prev.idx] >= 2;
      if (isSecondPass) bridgeSegs.push([p1, p2]);
      else baseSegs.push([p1, p2]);
      seenCount[cur.idx]++;
    }

    const strokeLayer = (segs, color, width) => {
      if (segs.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i < segs.length; i++) {
        ctx.moveTo(segs[i][0].x, segs[i][0].y);
        ctx.lineTo(segs[i][1].x, segs[i][1].y);
      }
      ctx.stroke();
      ctx.restore();
    };

    strokeLayer(baseSegs, world.ribbonEdge, borderW);
    strokeLayer(baseSegs, world.ribbon, ribbonW);
    strokeLayer(baseSegs, 'rgba(255, 249, 224, 0.58)', Math.max(3, ribbonW * 0.32));

    if (bridgeSegs.length > 0) {
      strokeLayer(bridgeSegs, 'rgba(84, 44, 8, 0.7)', borderW + 2);
      strokeLayer(bridgeSegs, world.ribbon, ribbonW);
      strokeLayer(bridgeSegs, 'rgba(255, 249, 224, 0.65)', Math.max(3, ribbonW * 0.32));
    }
  }

  function drawHazel() {
    const cx = boardX + (hazelVisC + 0.5) * cellSize + hazelWobble.x * hazelWobble.t;
    const hopOffset = Math.sin(hazelHop * Math.PI) * cellSize * 0.14;
    const cy = boardY + (hazelVisR + 0.5) * cellSize - hopOffset + hazelWobble.y * hazelWobble.t;
    const s = cellSize * hazelScale;

    ctx.save();
    ctx.translate(cx, cy);

    const idleBob = Math.sin(clock * 3.4) * s * 0.018;
    const squashX = 1 + Math.sin(hazelHop * Math.PI) * 0.08;
    const squashY = 1 - Math.sin(hazelHop * Math.PI) * 0.06;
    ctx.scale(squashX, squashY);

    // Ground shadow
    ctx.fillStyle = 'rgba(56, 34, 14, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.32 + hopOffset * 0.4, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, idleBob);

    // Spiky chestnut quill crown (adorable scalloped hedgehog silhouette)
    const quillR = s * 0.36;
    ctx.fillStyle = '#7d4924';
    ctx.strokeStyle = '#522c12';
    ctx.lineWidth = Math.max(1.5, s * 0.032);
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (Math.PI * i) / spikes - Math.PI / 2;
      const rad = i % 2 === 0 ? quillR * 1.12 : quillR * 0.88;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad - s * 0.02;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute round ears
    ctx.fillStyle = '#d4a074';
    ctx.strokeStyle = '#522c12';
    ctx.lineWidth = Math.max(1.2, s * 0.025);
    ctx.beginPath();
    ctx.arc(-s * 0.22, -s * 0.16, s * 0.085, 0, Math.PI * 2);
    ctx.arc(s * 0.22, -s * 0.16, s * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm cream face & belly
    ctx.fillStyle = '#fbe8cc';
    ctx.beginPath();
    ctx.ellipse(0, s * 0.06, s * 0.27, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Look offset toward facing direction
    const lx = hazelFacingX * s * 0.035;
    const ly = hazelFacingY * s * 0.025;

    // Blinking expressive eyes
    const eyeY = s * 0.01 + ly;
    const eyeSpread = s * 0.11;
    if (blinkAmount > 0.5) {
      ctx.strokeStyle = '#2a190d';
      ctx.lineWidth = Math.max(1.6, s * 0.035);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-eyeSpread - s * 0.04 + lx, eyeY);
      ctx.lineTo(-eyeSpread + s * 0.04 + lx, eyeY);
      ctx.moveTo(eyeSpread - s * 0.04 + lx, eyeY);
      ctx.lineTo(eyeSpread + s * 0.04 + lx, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#2a190d';
      ctx.beginPath();
      ctx.arc(-eyeSpread + lx, eyeY, s * 0.048, 0, Math.PI * 2);
      ctx.arc(eyeSpread + lx, eyeY, s * 0.048, 0, Math.PI * 2);
      ctx.fill();

      // Sparkle specular highlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-eyeSpread + lx + s * 0.016, eyeY - s * 0.018, s * 0.018, 0, Math.PI * 2);
      ctx.arc(eyeSpread + lx + s * 0.016, eyeY - s * 0.018, s * 0.018, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 142, 152, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.17 + lx * 0.5, s * 0.08 + ly * 0.5, s * 0.055, s * 0.034, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.17 + lx * 0.5, s * 0.08 + ly * 0.5, s * 0.055, s * 0.034, 0, 0, Math.PI * 2);
    ctx.fill();

    // Button nose & gentle smile
    ctx.fillStyle = '#3b2212';
    ctx.beginPath();
    ctx.ellipse(lx * 0.8, s * 0.09 + ly * 0.7, s * 0.05, s * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#573014';
    ctx.lineWidth = Math.max(1.4, s * 0.028);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.05 + lx * 0.6, s * 0.15 + ly * 0.6);
    ctx.quadraticCurveTo(lx * 0.6, s * 0.2 + ly * 0.6, s * 0.05 + lx * 0.6, s * 0.15 + ly * 0.6);
    ctx.stroke();

    // Cute little paws
    const pawWiggle = Math.sin(hazelHop * Math.PI) * s * 0.03;
    ctx.fillStyle = '#d4a074';
    ctx.strokeStyle = '#522c12';
    ctx.lineWidth = Math.max(1.2, s * 0.022);
    ctx.beginPath();
    ctx.ellipse(-s * 0.13, s * 0.27 - pawWiggle, s * 0.06, s * 0.04, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.13, s * 0.27 + pawWiggle, s * 0.06, s * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawHintOverlay() {
    if (hintCell) {
      const pt = tileCenter(hintCell.r, hintCell.c);
      const p = 0.5 + 0.5 * Math.sin(clock * 6.5);
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(3.5, cellSize * 0.08);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, cellSize * (0.34 + p * 0.07), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fff9db';
      ctx.lineWidth = Math.max(1.6, cellSize * 0.035);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, cellSize * (0.28 + p * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (branchCell) {
      const pt = tileCenter(branchCell.r, branchCell.c);
      const p = 0.5 + 0.5 * Math.sin(clock * 5.8);
      ctx.save();
      ctx.strokeStyle = `rgba(218, 82, 46, ${0.55 + p * 0.45})`;
      ctx.lineWidth = Math.max(3.5, cellSize * 0.08);
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, cellSize * (0.36 + p * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawLevel1Onboarding() {
    if (isDailyMode || level.id !== 1 || state.visitedTotal > 1 || won || hintCell) return;
    const head = state.trail[0];
    if (!head) return;
    const hc = tileCenter(head.r, head.c);
    const pulse = prefersReducedMotion ? 0.55 : 0.5 + 0.5 * Math.sin(clock * 5.2);

    ctx.save();
    // Pulsing golden ring around Hazel
    ctx.strokeStyle = `rgba(245, 166, 35, ${0.52 + pulse * 0.44})`;
    ctx.lineWidth = Math.max(2.6, cellSize * 0.055);
    ctx.beginPath();
    ctx.arc(hc.x, hc.y, cellSize * (0.4 + pulse * 0.07), 0, Math.PI * 2);
    ctx.stroke();

    // Target next tile ring + directional arrow
    if (level1FirstCell) {
      const nc = tileCenter(level1FirstCell.r, level1FirstCell.c);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.42 + pulse * 0.48})`;
      ctx.lineWidth = Math.max(2.5, cellSize * 0.05);
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(nc.x, nc.y, cellSize * (0.31 + pulse * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(nc.y - hc.y, nc.x - hc.x);
      const slide = prefersReducedMotion ? 0.52 : 0.46 + 0.14 * Math.sin(clock * 6);
      const ax = hc.x + (nc.x - hc.x) * slide;
      const ay = hc.y + (nc.y - hc.y) * slide;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = '#FFD147';
      ctx.strokeStyle = '#9C5E04';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      const s = cellSize * 0.17;
      ctx.beginPath();
      ctx.moveTo(s, 0);
      ctx.lineTo(-s * 0.35, -s * 0.78);
      ctx.lineTo(-s * 0.1, 0);
      ctx.lineTo(-s * 0.35, s * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crisp floating callout pill ("DRAG OR TAP")
    const bob = prefersReducedMotion ? 0 : Math.sin(clock * 4.5) * 3.5;
    const label = 'DRAG OR TAP';
    const fontSize = Math.max(11, Math.min(13, Math.round(cellSize * 0.19)));
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const textW = ctx.measureText(label).width;
    const pillW = textW + 20;
    const pillH = fontSize + 13;
    const showBelow = head.r === 0;
    const px = Math.max(8, Math.min(canvasW - pillW - 8, hc.x - pillW / 2));
    const py = showBelow
      ? Math.min(canvasH - pillH - 6, hc.y + cellSize * 0.56 + 4 + bob)
      : Math.max(6, hc.y - cellSize * 0.56 - pillH - 4 + bob);

    ctx.shadowColor = 'rgba(72, 45, 18, 0.25)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    roundedRectPath(px, py, pillW, pillH, pillH / 2);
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

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt * 60;
      pt.y += pt.vy * dt * 60;
      pt.vy += 0.06 * dt * 60;
      pt.rot += 0.08 * dt * 60;
      pt.life -= pt.decay * dt * 60;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.leaf) {
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r * 1.4, pt.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * dt * 60;
      c.y += c.vy * dt * 60;
      c.vx *= Math.pow(0.985, dt * 60);
      c.vy += 0.085 * dt * 60;
      c.rot += c.vrot * dt * 60;
      c.phase += 0.16 * dt * 60;
      c.life -= c.decay * dt * 60;
      if (c.life <= 0 || c.y > canvasH + 20) {
        confetti.splice(i, 1);
        continue;
      }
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
  }

  let lastFrame = performance.now();

  function renderFrame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    clock += dt;

    // Smooth Hazel motion
    const speed = Math.min(1, dt * 19);
    hazelVisR += (hazelTargetR - hazelVisR) * speed;
    hazelVisC += (hazelTargetC - hazelVisC) * speed;
    hazelScale += (1 - hazelScale) * Math.min(1, dt * 14);
    if (hazelHop > 0) hazelHop = Math.max(0, hazelHop - dt * 5.2);
    if (hazelWobble.t > 0) hazelWobble.t = Math.max(0, hazelWobble.t - dt * 4.5);
    if (goalShake > 0) goalShake = Math.max(0, goalShake - dt * 3.0);
    if (pulseTileTimer > 0) pulseTileTimer = Math.max(0, pulseTileTimer - dt);
    if (unvisitedPulseTimer > 0) unvisitedPulseTimer = Math.max(0, unvisitedPulseTimer - dt);

    // Periodic cute blink
    if (clock >= nextBlinkAt) {
      blinkAmount = 1;
      nextBlinkAt = clock + 2.6 + Math.random() * 2.8;
    } else if (blinkAmount > 0) {
      blinkAmount = Math.max(0, blinkAmount - dt * 6.5);
    }

    ctx.clearRect(0, 0, canvasW, canvasH);
    drawAmbientLeaves(dt);

    const world = worldFor(level.world);

    // Cozy oak wooden board frame
    const framePad = Math.max(10, Math.round(cellSize * 0.19));
    ctx.save();
    ctx.shadowColor = 'rgba(56, 34, 14, 0.22)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 9;
    roundedRectPath(
      boardX - framePad,
      boardY - framePad,
      boardW + framePad * 2,
      boardH + framePad * 2,
      Math.max(18, cellSize * 0.34)
    );
    ctx.fillStyle = world.boardFrame;
    ctx.fill();
    ctx.restore();

    // Inner mossy meadow recess
    const innerPad = Math.max(5, Math.round(cellSize * 0.08));
    roundedRectPath(
      boardX - innerPad,
      boardY - innerPad,
      boardW + innerPad * 2,
      boardH + innerPad * 2,
      Math.max(13, cellSize * 0.24)
    );
    ctx.fillStyle = world.boardInner;
    ctx.fill();

    // 1) Draw tiles (grass, obstacles, start mat, twin stones base)
    const goalUnlocked = state.visitedTotal + 1 === parsed.totalRequiredVisits && state.nextNum > parsed.maxNum;

    for (let r = 0; r < parsed.rows; r++) {
      for (let c = 0; c < parsed.cols; c++) {
        const idx = r * parsed.cols + c;
        const ch = parsed.tiles[idx];
        const x = boardX + c * cellSize;
        const y = boardY + r * cellSize;

        if (ch === '#') {
          drawObstacle(r, c, x, y, cellSize);
          continue;
        }

        const isAlt = (r + c) % 2 === 1;
        const vis = state.visits[idx];
        const req = parsed.reqVisits[idx];

        roundedRectPath(x + 2.5, y + 2.5, cellSize - 5, cellSize - 5, cellSize * 0.2);
        if (vis >= req) {
          ctx.fillStyle = isAlt ? '#f7efcd' : '#fbf4d8';
        } else {
          ctx.fillStyle = isAlt ? world.tileDark : world.tileLight;
        }
        ctx.fill();

        // Subtle grass clover tufts on unvisited plain grass tiles
        if (ch === '.' && vis === 0 && (r * 5 + c * 3) % 3 === 0) {
          ctx.fillStyle = 'rgba(107, 152, 74, 0.28)';
          ctx.beginPath();
          ctx.arc(x + cellSize * 0.28, y + cellSize * 0.72, cellSize * 0.045, 0, Math.PI * 2);
          ctx.arc(x + cellSize * 0.35, y + cellSize * 0.67, cellSize * 0.038, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gentle highlight on unvisited tiles when player bumps locked Acorn Nest
        if (unvisitedPulseTimer > 0 && vis < req && ch !== 'G') {
          const p = 0.5 + 0.5 * Math.sin(clock * 12);
          ctx.strokeStyle = `rgba(245, 166, 35, ${0.35 + p * 0.45})`;
          ctx.lineWidth = Math.max(2, cellSize * 0.05);
          ctx.stroke();
        }

        const cx = x + cellSize * 0.5;
        const cy = y + cellSize * 0.5;
        if (ch === 'S') drawStartMat(cx, cy, cellSize);
        if (ch === 'D') drawTwinStone(cx, cy, cellSize, vis);
        if (ch === 'A' || ch === 'B') drawBurrowTile(cx, cy, cellSize, ch, vis > 0);
      }
    }

    // 2) Draw glowing trail ribbon over tiles
    drawTrailRibbon(world);

    // 3) Draw foreground medallions (Numbered Stones, Twin Stone pips on top, Acorn Nest)
    for (let r = 0; r < parsed.rows; r++) {
      for (let c = 0; c < parsed.cols; c++) {
        const idx = r * parsed.cols + c;
        const ch = parsed.tiles[idx];
        const cx = boardX + (c + 0.5) * cellSize;
        const cy = boardY + (r + 0.5) * cellSize;
        const num = parsed.numAt[idx];

        if (num > 0) {
          drawNumberStone(
            cx,
            cy,
            cellSize,
            num,
            state.visits[idx] > 0,
            num === state.nextNum,
            pulseTileTimer > 0 && pulseTileIdx === idx
          );
        } else if (ch === 'D' && state.visits[idx] > 0) {
          // Keep Twin Stone pip counters crisp above the ribbon!
          const rem = 2 - state.visits[idx];
          const pipR = Math.max(3, cellSize * 0.072);
          const pipOffsets = [
            { ox: -cellSize * 0.24, oy: -cellSize * 0.24 },
            { ox: cellSize * 0.24, oy: -cellSize * 0.24 },
          ];
          for (let i = 0; i < 2; i++) {
            const filled = i < rem;
            ctx.fillStyle = filled ? '#f59e0b' : '#4d9652';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1.2, cellSize * 0.028);
            ctx.beginPath();
            ctx.arc(cx + pipOffsets[i].ox, cy + pipOffsets[i].oy, pipR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (ch === 'G') {
          drawAcornNest(cx, cy, cellSize, goalUnlocked);
        }
      }
    }

    // 4) Hint highlight ring
    drawHintOverlay();

    // 5) Hazel the Hedgehog hero
    drawHazel();

    // 5b) Level 1 kid-friendly onboarding cue
    drawLevel1Onboarding();

    // 6) Particles & leaf confetti
    drawParticles(dt);

    requestAnimationFrame(renderFrame);
  }

  // Boot sequence
  initAmbientLeaves();
  if (progress.muted) AudioFX.setUserMuted(true);
  btnMute.innerHTML = AudioFX.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
  Portal.onMuteChange((m) => {
    AudioFX.setPortalMuted(m);
    btnMute.innerHTML = AudioFX.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
  });

  const forcedDaily = getDailyUrlRequest();
  updateTitleProgress();
  if (forcedDaily) {
    overlayTitle.classList.add('hidden');
    loadDailyPuzzle(forcedDaily);
  } else {
    loadLevelCommon(LEVELS[currentIdx], false);
  }

  Portal.init().finally(() => {
    Portal.loadingFinished();
    if (forcedDaily) Portal.gameplayStart();
  });

  requestAnimationFrame(renderFrame);
})();
