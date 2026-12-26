// Bloom Beam — Interactive Storybook Canvas Renderer & Game Controller
(function () {
  'use strict';

  const { COLORS, COLOR_HEX, DR, DC, cloneLevelState, traceLevel, solveLevel } = window.BloomEngine;
  const { WORLDS, LEVELS } = window.BloomLevels;
  const Daily = window.BloomDaily;
  const Portal = window.PortalAdapter;
  const AudioFX = window.BloomAudio;

  const STORAGE_KEY = 'bloom_beam_progress_v1';

  // DOM elements
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const stageWrap = document.getElementById('stage-wrap');

  const hudLevel = document.getElementById('hud-level');
  const hudWorld = document.getElementById('hud-world');
  const hudName = document.getElementById('hud-name');
  const hudFlowers = document.getElementById('hud-flowers');
  const hudMoves = document.getElementById('hud-moves');
  const tipStrip = document.getElementById('tip-strip');
  const mixStrip = document.getElementById('mix-strip');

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

  // Persistent progress (sandbox-safe)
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

  // Game state
  let currentIdx = Math.min(progress.lastLevel || 0, LEVELS.length - 1);
  let isDailyMode = false;
  let dailyDateStr = resolveDailyDate();
  let lastEarnedStars = 3;
  let copyResetTimer = null;
  let level = LEVELS[currentIdx];
  let rotMap = new Map();
  let visualAngles = new Map(); // Smoothly animated rotation angle per tile key
  let flowerScale = new Map();  // Spring pop animation per flower key
  let prevBloomed = new Set();
  let prevBells = new Set();
  let trace = null;
  let levelPar = 1;
  let moves = 0;
  let moveHistory = [];
  let won = false;
  let winTimer = null;
  let hintKey = null;
  let hoverKey = null;
  let particles = [];
  let confetti = [];
  let turfBlades = [];
  let pollenMotes = [];
  let impactPoints = [];
  let levelsCompletedSinceAd = 0;

  // Layout metrics
  let cellSize = 64;
  let boardX = 0;
  let boardY = 0;
  let boardW = 320;
  let boardH = 320;
  let canvasW = 600;
  let canvasH = 480;

  const TIP_ICONS = {
    mirror: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="5" y1="19" x2="19" y2="5"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg>',
    splitter: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><polygon points="12 3 21 12 12 21 3 12"/></svg>',
    dew: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5C12 2.5 5.5 10.2 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.2 12 2.5 12 2.5z"/></svg>',
    bell: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a6 6 0 0 0-6 6v4l-2 2.5h16L18 13V9a6 6 0 0 0-6-6zm0 18a2.3 2.3 0 0 0 2.2-1.8H9.8A2.3 2.3 0 0 0 12 21z"/></svg>',
    star: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6z"/></svg>',
  };

  const INTRO_CALLOUTS = {
    1: { icon: TIP_ICONS.mirror, text: 'NEW: Tap mirrors to bounce sunbeams onto every flower' },
    7: { icon: TIP_ICONS.splitter, text: 'NEW: Crystals split 1 beam straight + sideways' },
    13: { icon: TIP_ICONS.dew, text: 'NEW: Dewdrops tint & mix beam colors (Red + Blue = Purple)' },
    19: { icon: TIP_ICONS.bell, text: 'NEW: Light a Sun-Bell to clear matching rainclouds' },
  };

  const WORLD_TIPS = {
    1: { icon: TIP_ICONS.mirror, text: 'Tap mirrors to bounce sunbeams & bloom every flower' },
    2: { icon: TIP_ICONS.splitter, text: 'Crystals let light pass straight AND bounce sideways' },
    3: { icon: TIP_ICONS.dew, text: 'Guide beams through dewdrops to mix matching flower colors' },
    4: { icon: TIP_ICONS.bell, text: 'Light golden Sun-Bells to clear matching rainclouds' },
    5: { icon: TIP_ICONS.star, text: 'Master Garden — combine mirrors, crystals, colors & bells' },
  };

  function worldFor(wId) {
    return WORLDS.find((w) => w.id === wId) || WORLDS[0];
  }

  function applyWorldTheme(wId, lvlId) {
    const w = worldFor(wId);
    document.documentElement.style.setProperty('--bg-top', w.bgTop);
    document.documentElement.style.setProperty('--bg-bot', w.bgBot);
    if (isDailyMode) {
      const shortDate = Daily.formatShortDate(dailyDateStr);
      const hasColor = level.tiles.some((t) => t.type === 'filter' || (t.type === 'flower' && t.need > 0));
      const hasBell = level.tiles.some((t) => t.type === 'bell');
      const dailyTip = hasBell
        ? `Daily · ${shortDate} — Ring the Sun-Bell & bloom every flower!`
        : `Daily · ${shortDate} — Guide mirrors & crystals to bloom every flower!`;
      tipStrip.classList.remove('intro-pill');
      tipStrip.innerHTML = `<span class="tip-badge" aria-hidden="true">${TIP_ICONS.star}</span><span class="tip-text">${dailyTip}</span>`;
      mixStrip.style.display = hasColor ? 'inline-flex' : 'none';
      return;
    }
    const intro = INTRO_CALLOUTS[lvlId];
    const tip = intro || WORLD_TIPS[wId] || WORLD_TIPS[1];
    tipStrip.classList.toggle('intro-pill', !!intro);
    tipStrip.innerHTML = `<span class="tip-badge" aria-hidden="true">${tip.icon}</span><span class="tip-text">${tip.text}</span>`;
    mixStrip.style.display = wId >= 3 ? 'inline-flex' : 'none';
  }

  function initAmbientForLevel() {
    const occupied = new Set(level.tiles.map((t) => `${t.r},${t.c}`));
    turfBlades = [];
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (occupied.has(`${r},${c}`)) continue;
        const seed = (r * 37 + c * 19 + level.id * 11) % 97;
        const count = 1 + (seed % 2);
        for (let i = 0; i < count; i++) {
          const s = (seed + i * 29) % 100;
          turfBlades.push({
            r,
            c,
            rx: 0.2 + ((s * 7) % 60) / 100,
            ry: 0.34 + ((s * 13) % 52) / 100,
            h: 0.11 + (s % 5) * 0.015,
            lean: ((s % 7) - 3) * 0.025,
            phase: (s / 100) * Math.PI * 2,
            shade: i % 2 === 0 ? 'rgba(116, 174, 96, 0.42)' : 'rgba(138, 194, 112, 0.36)',
          });
        }
      }
    }

    if (pollenMotes.length === 0) {
      for (let i = 0; i < 18; i++) {
        pollenMotes.push({
          nx: (i * 0.193 + 0.07) % 1,
          ny: (i * 0.317 + 0.11) % 1,
          vx: 0.00018 + (i % 4) * 0.00007,
          vy: -0.00022 - (i % 5) * 0.00006,
          r: 1.4 + (i % 3) * 0.7,
          phase: i * 1.15,
          alpha: 0.32 + (i % 4) * 0.11,
        });
      }
    }
  }

  function computeImpactPoints() {
    impactPoints = [];
    if (!trace || !trace.segments.length) return;
    const tileMap = new Map();
    for (const t of level.tiles) {
      tileMap.set(`${t.r},${t.c}`, t);
    }
    const bloomedSet = new Set(trace.flowers.filter((f) => f.bloomed).map((f) => f.key));
    const seen = new Map();

    for (const seg of trace.segments) {
      if (seg.edge) continue;
      const key = `${seg.r2},${seg.c2}`;
      const tile = tileMap.get(key);
      if (!tile) continue;
      const isSparkTarget =
        tile.type === 'mirror' ||
        tile.type === 'splitter' ||
        tile.type === 'bell' ||
        (tile.type === 'flower' && bloomedSet.has(key));
      if (!isSparkTarget) continue;
      if (!seen.has(key)) {
        const entry = { r: seg.r2, c: seg.c2, color: seg.color, kind: tile.type };
        seen.set(key, entry);
        impactPoints.push(entry);
      } else {
        seen.get(key).color |= seg.color;
      }
    }
  }

  function updateUndoButton() {
    if (!btnUndo) return;
    btnUndo.disabled = moveHistory.length === 0 || won;
  }

  function spawnParticles(cx, cy, colorHex, count = 14) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 1.4 + Math.random() * 2.8;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        r: 3 + Math.random() * 3.5,
        color: colorHex,
        life: 1,
        decay: 0.022 + Math.random() * 0.015,
      });
    }
  }

  function spawnCelebrationConfetti() {
    if (prefersReducedMotion) return;
    const palette = ['#FFD147', '#56D67C', '#48BFE3', '#FF6B8B', '#A454FF', '#FF9F43'];
    for (let i = 0; i < 42; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
      const spd = 2.6 + Math.random() * 4.2;
      confetti.push({
        x: boardX + boardW * (0.2 + Math.random() * 0.6),
        y: boardY + boardH * (0.28 + Math.random() * 0.25),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.4,
        w: 5 + Math.random() * 5,
        h: 3 + Math.random() * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        phase: Math.random() * Math.PI * 2,
        star: i % 5 === 0,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.011 + Math.random() * 0.008,
      });
    }
  }

  function tileCenter(r, c) {
    return {
      x: boardX + (c + 0.5) * cellSize,
      y: boardY + (r + 0.5) * cellSize,
    };
  }

  function initLoadedLevel(keepGameplayRunning) {
    rotMap = cloneLevelState(level);
    visualAngles.clear();
    flowerScale.clear();
    for (const [k, rot] of rotMap.entries()) {
      visualAngles.set(k, rot === 0 ? -Math.PI / 4 : Math.PI / 4);
    }

    moves = 0;
    moveHistory = [];
    won = false;
    hintKey = null;
    particles = [];
    confetti = [];
    initAmbientForLevel();

    if (isDailyMode && typeof level.par === 'number' && level.par >= 1) {
      levelPar = level.par;
    } else {
      const sol = solveLevel(level);
      levelPar = sol.solvable ? sol.par : 1;
    }

    trace = traceLevel(level, rotMap);
    computeImpactPoints();
    prevBloomed = new Set(trace.flowers.filter((f) => f.bloomed).map((f) => f.key));
    prevBells = new Set(trace.hitBells);
    for (const f of trace.flowers) {
      flowerScale.set(f.key, f.bloomed ? 1 : 0);
    }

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
    hudFlowers.textContent = `${trace.bloomedCount}/${trace.totalFlowers}`;
    hudMoves.innerHTML = `${moves}/${levelPar}<span class="hide-xs"> par</span>`;
    updateModeToggleButton();
  }

  const SVG_CALENDAR = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  const SVG_CAMPAIGN = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';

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

  function recomputeTrace(playEffects) {
    trace = traceLevel(level, rotMap);
    computeImpactPoints();
    updateHUD();

    if (playEffects) {
      let combo = 0;
      for (const f of trace.flowers) {
        if (f.bloomed && !prevBloomed.has(f.key)) {
          const p = tileCenter(f.r, f.c);
          const col = (COLOR_HEX[f.need] || COLOR_HEX[0]).glow;
          spawnParticles(p.x, p.y, col, 16);
          AudioFX.playBloom(combo++);
        }
      }
      for (const ch of trace.hitBells) {
        if (!prevBells.has(ch)) {
          AudioFX.playBell();
        }
      }
    }

    prevBloomed = new Set(trace.flowers.filter((f) => f.bloomed).map((f) => f.key));
    prevBells = new Set(trace.hitBells);

    if (trace.solved && !won) {
      won = true;
      hintKey = null;
      updateUndoButton();
      Portal.gameplayStop();
      Portal.happytime();

      const earned = moves <= levelPar ? 3 : moves <= levelPar + 2 ? 2 : 1;
      lastEarnedStars = earned;
      if (isDailyMode) {
        Daily.recordDailyCompletion(progress.daily, dailyDateStr, earned, moves, levelPar);
        saveProgress();
        updateHUD();
        updateTitleProgress();
      } else {
        const prev = progress.stars[level.id] || 0;
        if (earned > prev) {
          progress.stars[level.id] = earned;
          saveProgress();
        }
      }

      // Celebratory confetti bursts on all flowers + festive ribbons
      for (const f of trace.flowers) {
        const p = tileCenter(f.r, f.c);
        spawnParticles(p.x, p.y, (COLOR_HEX[f.need] || COLOR_HEX[0]).glow, 22);
      }
      spawnCelebrationConfetti();
      AudioFX.playWin();

      winTimer = setTimeout(() => {
        showWinModal(earned);
      }, 650);
    }
  }

  function starSvg(filled, size = 38) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" class="${filled ? '' : 'star-off'}" aria-hidden="true"><path fill="#F4B41A" stroke="#C5820A" stroke-width="1.2" stroke-linejoin="round" d="M12 2.4l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.3l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"/></svg>`;
  }

  function showWinModal(earned) {
    winStars.innerHTML = [1, 2, 3].map((s) => starSvg(s <= earned, 38)).join('');
    if (winBadge) {
      winBadge.textContent = earned === 3
        ? (isDailyMode ? 'Daily Perfect Par!' : 'Perfect Par!')
        : earned === 2
          ? 'Great Bloom!'
          : 'Garden Bloomed!';
    }
    winStats.textContent = `Solved in ${moves} tap${moves === 1 ? '' : 's'} (Par ${levelPar})`;

    if (isDailyMode) {
      const shortDate = Daily.formatShortDate(dailyDateStr);
      const streak = Daily.getActiveStreak(progress.daily, dailyDateStr) || progress.daily.streak || 1;
      const shareText = Daily.buildShareText(dailyDateStr, earned, moves, levelPar, streak);
      winHeading.textContent = `Daily · ${shortDate} Complete!`;
      winStreak.textContent = `Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`;
      winStreak.style.display = 'block';
      btnCopyResult.style.display = 'inline-flex';
      btnCopyResult.textContent = 'Copy Result';
      btnCopyResult.dataset.shareText = shareText;
      btnNext.textContent = 'Play Campaign';
    } else {
      const isFinal = currentIdx >= LEVELS.length - 1;
      winHeading.textContent = isFinal ? 'All 30 Gardens Bloomed!' : `${level.name} Complete!`;
      winStreak.style.display = 'none';
      btnCopyResult.style.display = 'none';
      btnNext.textContent = isFinal ? 'Play Again' : 'Next Level';
    }
    overlayWin.classList.remove('hidden');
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

  function toggleTile(r, c) {
    if (won) return;
    const key = `${r},${c}`;
    if (!rotMap.has(key)) return;

    const tile = level.tiles.find((t) => t.r === r && t.c === c);
    if (!tile || tile.locked) return;

    AudioFX.unlock();
    const prevRot = rotMap.get(key);
    const nextRot = prevRot ? 0 : 1;
    moveHistory.push({ key, prevRot });
    rotMap.set(key, nextRot);
    moves++;
    if (hintKey === key) hintKey = null;
    updateUndoButton();

    AudioFX.playRotate(tile.type === 'splitter');
    const p = tileCenter(r, c);
    spawnParticles(p.x, p.y, tile.type === 'splitter' ? '#7CE8FF' : '#FFE27A', 6);
    recomputeTrace(true);
  }

  function undoMove() {
    if (won || moveHistory.length === 0) return;
    const last = moveHistory.pop();
    if (!rotMap.has(last.key)) {
      updateUndoButton();
      return;
    }
    AudioFX.unlock();
    rotMap.set(last.key, last.prevRot);
    moves = Math.max(0, moves - 1);
    hintKey = null;
    updateUndoButton();
    AudioFX.playRotate(false);
    recomputeTrace(false);
  }

  // Sizing
  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const availW = Math.max(240, Math.floor(rect.width));
    const availH = Math.max(200, Math.floor(rect.height));

    const pad = 26;
    const maxCellW = Math.floor((availW - pad * 2) / level.cols);
    const maxCellH = Math.floor((availH - pad * 2) / level.rows);
    cellSize = Math.max(36, Math.min(92, maxCellW, maxCellH));

    boardW = cellSize * level.cols;
    boardH = cellSize * level.rows;
    canvasW = boardW + pad * 2;
    canvasH = boardH + pad * 2;
    boardX = pad;
    boardY = pad;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvasW * dpr);
    canvas.height = Math.round(canvasH * dpr);
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pointerToCell(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvasW;
    const y = ((clientY - rect.top) / rect.height) * canvasH;
    const c = Math.floor((x - boardX) / cellSize);
    const r = Math.floor((y - boardY) / cellSize);
    if (r < 0 || r >= level.rows || c < 0 || c >= level.cols) return null;
    return { r, c };
  }

  // Drawing helpers
  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawBoardBackground(timeSec) {
    // Soft wooden tray shadow + frame
    ctx.save();
    ctx.shadowColor = 'rgba(42, 64, 42, 0.18)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    roundRect(boardX - 12, boardY - 12, boardW + 24, boardH + 24, 22);
    ctx.fillStyle = '#B98C5A';
    ctx.fill();
    ctx.restore();

    roundRect(boardX - 9, boardY - 9, boardW + 18, boardH + 18, 19);
    ctx.fillStyle = '#D5AB77';
    ctx.fill();

    // Inner garden turf tiles
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const x = boardX + c * cellSize;
        const y = boardY + r * cellSize;
        const even = (r + c) % 2 === 0;
        roundRect(x + 2, y + 2, cellSize - 4, cellSize - 4, 10);
        ctx.fillStyle = even ? '#EAF5DC' : '#DFF0CB';
        ctx.fill();

        const key = `${r},${c}`;
        if (rotMap.has(key)) {
          const isHover = hoverKey === key;
          const isHint = hintKey === key || (!isDailyMode && level.id === 1 && moves === 0 && !won);
          ctx.strokeStyle = isHint
            ? 'rgba(244, 165, 22, 0.92)'
            : isHover
              ? 'rgba(60, 148, 86, 0.55)'
              : 'rgba(122, 160, 102, 0.28)';
          ctx.lineWidth = isHint ? 3 : 1.5;
          ctx.stroke();
        }
      }
    }

    // Gentle swaying 2-blade grass tufts on empty turf cells
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.25, cellSize * 0.024);
    for (let i = 0; i < turfBlades.length; i++) {
      const b = turfBlades[i];
      const bx = boardX + (b.c + b.rx) * cellSize;
      const by = boardY + (b.r + b.ry) * cellSize;
      const bh = b.h * cellSize;
      const sway = Math.sin(timeSec * 1.9 + b.phase) * cellSize * 0.028;
      const spread = cellSize * 0.055;
      ctx.strokeStyle = b.shade;
      // Left curved blade
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - spread * 0.4 + sway * 0.4, by - bh * 0.55, bx - spread + sway, by - bh);
      ctx.stroke();
      // Right shorter curved blade from same root
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + spread * 0.45 + sway * 0.4, by - bh * 0.45, bx + spread * 0.9 + sway, by - bh * 0.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawColorSymbol(colorCode, cx, cy, s) {
    if (!colorCode || colorCode === 0) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = colorCode === 1 ? 'rgba(122, 82, 0, 0.72)' : 'rgba(28, 34, 42, 0.35)';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    if (colorCode === 1) {
      // Yellow: 4-point star
      const inner = s * 0.36;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? s : inner;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (colorCode === 2) {
      // Red: tiny heart
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(-s * 1.05, s * 0.12, -s * 0.92, -s * 0.85, 0, -s * 0.22);
      ctx.bezierCurveTo(s * 0.92, -s * 0.85, s * 1.05, s * 0.12, 0, s * 0.78);
      ctx.closePath();
    } else if (colorCode === 3) {
      // Orange: upward triangle
      ctx.moveTo(0, -s * 0.88);
      ctx.lineTo(s * 0.86, s * 0.68);
      ctx.lineTo(-s * 0.86, s * 0.68);
      ctx.closePath();
    } else if (colorCode === 4) {
      // Blue: diamond
      ctx.moveTo(0, -s * 0.94);
      ctx.lineTo(s * 0.74, 0);
      ctx.lineTo(0, s * 0.94);
      ctx.lineTo(-s * 0.74, 0);
      ctx.closePath();
    } else if (colorCode === 5) {
      // Green: pointed botanical leaf
      ctx.moveTo(-s * 0.72, s * 0.72);
      ctx.quadraticCurveTo(-s * 0.68, -s * 0.62, s * 0.76, -s * 0.76);
      ctx.quadraticCurveTo(s * 0.62, s * 0.68, -s * 0.72, s * 0.72);
      ctx.closePath();
    } else {
      // Purple (6) & fallback: crisp bold plus
      const t = s * 0.32;
      const l = s * 0.84;
      ctx.moveTo(-t, -l);
      ctx.lineTo(t, -l);
      ctx.lineTo(t, -t);
      ctx.lineTo(l, -t);
      ctx.lineTo(l, t);
      ctx.lineTo(t, t);
      ctx.lineTo(t, l);
      ctx.lineTo(-t, l);
      ctx.lineTo(-t, t);
      ctx.lineTo(-l, t);
      ctx.lineTo(-l, -t);
      ctx.lineTo(-t, -t);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawImpactGlints(timeSec) {
    if (!impactPoints.length) return;
    ctx.save();
    for (let i = 0; i < impactPoints.length; i++) {
      const pt = impactPoints[i];
      const { x, y } = tileCenter(pt.r, pt.c);
      const pal = COLOR_HEX[pt.color] || COLOR_HEX[0];
      const pulse = 0.72 + 0.28 * Math.sin(timeSec * 5.2 + i * 1.7);
      const gx = pt.kind === 'flower' ? x - cellSize * 0.24 : x;
      const gy = pt.kind === 'flower' ? y - cellSize * 0.24 : pt.kind === 'bell' ? y - cellSize * 0.08 : y;
      const outer = cellSize * (pt.kind === 'flower' ? 0.12 : 0.145) * pulse;
      const inner = outer * 0.28;

      ctx.save();
      ctx.translate(gx, gy);

      // Soft bloom halo
      ctx.fillStyle = pal.glow;
      ctx.globalAlpha = 0.28 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, outer * 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Crisp rotating 4-point star glint
      ctx.rotate(Math.sin(timeSec * 2.1 + i) * 0.25);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? outer : inner;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPollenMotes(timeSec) {
    ctx.save();
    for (let i = 0; i < pollenMotes.length; i++) {
      const m = pollenMotes[i];
      m.nx += m.vx + Math.sin(timeSec * 0.9 + m.phase) * 0.00014;
      m.ny += m.vy;
      if (m.nx > 1.03) m.nx = -0.03;
      if (m.nx < -0.03) m.nx = 1.03;
      if (m.ny < -0.03) m.ny = 1.03;

      const x = boardX + m.nx * boardW;
      const y = boardY + m.ny * boardH;
      const twinkle = 0.65 + 0.35 * Math.sin(timeSec * 2.6 + m.phase);
      ctx.globalAlpha = m.alpha * twinkle;
      ctx.fillStyle = '#FFE799';
      ctx.beginPath();
      ctx.arc(x, y, m.r * 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = Math.min(1, m.alpha * 1.45 * twinkle);
      ctx.fillStyle = '#FFFDF2';
      ctx.beginPath();
      ctx.arc(x, y, m.r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBeams(timeSec) {
    if (!trace || !trace.segments.length) return;
    ctx.save();
    ctx.lineCap = 'round';

    for (const seg of trace.segments) {
      const x1 = boardX + (seg.c1 + 0.5) * cellSize;
      const y1 = boardY + (seg.r1 + 0.5) * cellSize;
      const x2 = boardX + (seg.c2 + 0.5) * cellSize;
      const y2 = boardY + (seg.r2 + 0.5) * cellSize;
      const pal = COLOR_HEX[seg.color] || COLOR_HEX[0];

      // Outer luminous glow
      ctx.strokeStyle = pal.glow;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = cellSize * 0.34;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Main colored ray
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = cellSize * 0.14;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Bright core
      ctx.strokeStyle = pal.core;
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = cellSize * 0.055;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Flowing light mote
      const t = (timeSec * 1.45) % 1;
      const mx = x1 + (x2 - x1) * t;
      const my = y1 + (y2 - y1) * t;
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(mx, my, cellSize * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSun(tile, timeSec) {
    const { x, y } = tileCenter(tile.r, tile.c);
    const rad = cellSize * 0.34;
    const pal = COLOR_HEX[tile.color || 0] || COLOR_HEX[0];

    ctx.save();
    ctx.translate(x, y);

    // Direction nozzle
    const ang = [ -Math.PI / 2, 0, Math.PI / 2, Math.PI ][tile.dir];
    ctx.save();
    ctx.rotate(ang);
    roundRect(rad * 0.4, -rad * 0.34, rad * 0.72, rad * 0.68, 6);
    ctx.fillStyle = '#9C6B3B';
    ctx.fill();
    ctx.restore();

    // Rotating sun rays
    ctx.save();
    ctx.rotate(timeSec * 0.55);
    ctx.fillStyle = pal.glow;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(rad * 0.82, -rad * 0.16);
      ctx.lineTo(rad * 1.18, 0);
      ctx.lineTo(rad * 0.82, rad * 0.16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing orb
    const g = ctx.createRadialGradient(-rad * 0.2, -rad * 0.2, rad * 0.1, 0, 0, rad);
    g.addColorStop(0, '#FFFDF0');
    g.addColorStop(0.7, pal.glow);
    g.addColorStop(1, '#E09212');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.86, 0, Math.PI * 2);
    ctx.fill();

    // Cute warm face
    ctx.fillStyle = '#5E3B0A';
    ctx.beginPath();
    ctx.arc(-rad * 0.24, -rad * 0.06, rad * 0.09, 0, Math.PI * 2);
    ctx.arc(rad * 0.24, -rad * 0.06, rad * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5E3B0A';
    ctx.lineWidth = Math.max(1.8, cellSize * 0.032);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, rad * 0.04, rad * 0.22, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  function drawRock(tile) {
    const { x, y } = tileCenter(tile.r, tile.c);
    const r = cellSize * 0.36;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#7D8A82';
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.45);
    ctx.quadraticCurveTo(-r * 1.0, -r * 0.55, -r * 0.2, -r * 0.8);
    ctx.quadraticCurveTo(r * 0.75, -r * 0.9, r * 0.95, 0);
    ctx.quadraticCurveTo(r * 0.95, r * 0.75, 0, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.75, r * 0.72, -r * 0.9, r * 0.45);
    ctx.closePath();
    ctx.fill();

    // Moss cap
    ctx.fillStyle = '#6FB560';
    ctx.beginPath();
    ctx.ellipse(-r * 0.15, -r * 0.48, r * 0.5, r * 0.24, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMirrorOrSplitter(tile, timeSec) {
    const key = `${tile.r},${tile.c}`;
    const targetAng = rotMap.get(key) === 0 ? -Math.PI / 4 : Math.PI / 4;
    const curAng = visualAngles.has(key) ? visualAngles.get(key) : targetAng;
    const nextAng = curAng + (targetAng - curAng) * 0.28;
    visualAngles.set(key, Math.abs(targetAng - nextAng) < 0.004 ? targetAng : nextAng);

    const { x, y } = tileCenter(tile.r, tile.c);
    const isSplitter = tile.type === 'splitter';
    const isHint = hintKey === key || (!isDailyMode && level.id === 1 && moves === 0 && !won);

    ctx.save();
    ctx.translate(x, y);

    // Subtle tap pedestal ring
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = isSplitter ? 'rgba(92, 212, 245, 0.16)' : 'rgba(204, 159, 98, 0.16)';
    ctx.fill();

    if (isHint) {
      const pulse = prefersReducedMotion ? 0.55 : 0.5 + 0.5 * Math.sin(timeSec * 6.5);
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * (0.37 + pulse * 0.09), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(244, 165, 22, ${0.48 + pulse * 0.5})`;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }

    ctx.rotate(nextAng);
    const len = cellSize * 0.72;
    const thick = cellSize * (isSplitter ? 0.17 : 0.18);

    if (isSplitter) {
      // Translucent cyan crystal slab
      ctx.fillStyle = 'rgba(104, 224, 255, 0.72)';
      ctx.strokeStyle = '#1E8EB5';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(-len * 0.35, -thick * 0.65);
      ctx.lineTo(len * 0.35, -thick * 0.65);
      ctx.lineTo(len / 2, 0);
      ctx.lineTo(len * 0.35, thick * 0.65);
      ctx.lineTo(-len * 0.35, thick * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crystal glint
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-len * 0.3, -thick * 0.15);
      ctx.lineTo(len * 0.3, -thick * 0.15);
      ctx.stroke();
    } else {
      // Warm brass/wood mirror frame + reflective silver glass
      roundRect(-len / 2, -thick / 2, len, thick, thick / 2);
      ctx.fillStyle = '#9C6631';
      ctx.fill();

      roundRect(-len / 2 + 3, -thick / 2 + 2.5, len - 6, thick - 5, (thick - 5) / 2);
      const grad = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
      grad.addColorStop(0, '#D4F0FF');
      grad.addColorStop(0.5, '#FFFFFF');
      grad.addColorStop(1, '#9DD4F5');
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Center pivot pin
    ctx.fillStyle = isSplitter ? '#FFFFFF' : '#F4C152';
    ctx.strokeStyle = isSplitter ? '#1E8EB5' : '#7D4E1D';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, cellSize * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawFilter(tile, timeSec) {
    const { x, y } = tileCenter(tile.r, tile.c);
    const bob = Math.sin(timeSec * 3 + tile.r + tile.c) * 2.2;
    const pal = COLOR_HEX[tile.color] || COLOR_HEX[2];
    const r = cellSize * 0.25;

    ctx.save();
    ctx.translate(x, y + bob);

    // Dewdrop shape
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.bezierCurveTo(r * 1.1, -r * 0.1, r * 1.05, r * 1.05, 0, r * 1.05);
    ctx.bezierCurveTo(-r * 1.05, r * 1.05, -r * 1.1, -r * 0.1, 0, -r * 1.25);
    ctx.closePath();
    ctx.fillStyle = pal.glow;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.14, r * 0.14, r * 0.28, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Colorblind-accessible geometric symbol inside dewdrop
    drawColorSymbol(tile.color, 0, r * 0.24, r * 0.44);

    ctx.restore();
  }

  function drawBell(tile, timeSec) {
    const { x, y } = tileCenter(tile.r, tile.c);
    const active = trace && trace.hitBells.has(tile.channel || 1);
    const r = cellSize * 0.28;
    const chColor = tile.channel === 2 ? '#8B7BFF' : '#F4B942';

    ctx.save();
    ctx.translate(x, y);

    if (active) {
      const wave = (timeSec * 2.2) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.0 + wave * 0.9), 0, Math.PI * 2);
      ctx.strokeStyle = chColor;
      ctx.globalAlpha = 1 - wave;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.rotate(Math.sin(timeSec * 18) * 0.12);
    }

    // Bell dome
    ctx.fillStyle = chColor;
    ctx.strokeStyle = '#6B4D12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, r * 0.72, Math.PI, 0);
    ctx.lineTo(r * 0.95, r * 0.65);
    ctx.lineTo(-r * 0.95, r * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Clapper
    ctx.fillStyle = '#6B4D12';
    ctx.beginPath();
    ctx.arc(0, r * 0.78, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCloud(tile, timeSec) {
    const { x, y } = tileCenter(tile.r, tile.c);
    const open = trace && trace.openChannels.has(tile.channel || 1);
    const r = cellSize * 0.24;
    const drift = Math.sin(timeSec * 2 + tile.c) * 1.8;

    ctx.save();
    ctx.translate(x + drift, y);
    ctx.globalAlpha = open ? 0.22 : 0.96;

    ctx.fillStyle = open ? '#D7E8F7' : '#8FA3BA';
    ctx.beginPath();
    ctx.arc(-r * 0.75, r * 0.2, r * 0.65, 0, Math.PI * 2);
    ctx.arc(0, -r * 0.2, r * 0.85, 0, Math.PI * 2);
    ctx.arc(r * 0.8, r * 0.2, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Channel ribbon dot matching its Sun-Bell
    ctx.fillStyle = tile.channel === 2 ? '#8B7BFF' : '#F4B942';
    ctx.beginPath();
    ctx.arc(0, r * 0.18, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlower(flowerState, timeSec) {
    const { x, y } = tileCenter(flowerState.r, flowerState.c);
    const target = flowerState.bloomed ? 1 : 0;
    const cur = flowerScale.has(flowerState.key) ? flowerScale.get(flowerState.key) : target;
    const next = cur + (target - cur) * 0.18;
    flowerScale.set(flowerState.key, next);

    const pal = COLOR_HEX[flowerState.need] || COLOR_HEX[0];
    const petalColor = flowerState.need === 0 ? '#FFD147' : pal.glow;
    const wobble = flowerState.wrongColor ? Math.sin(timeSec * 28) * 3 : 0;
    const breathe = 1 + Math.sin(timeSec * 2.6 + flowerState.r) * 0.03;

    ctx.save();
    ctx.translate(x + wobble, y);
    ctx.scale(breathe, breathe);

    // Leaves underneath
    ctx.fillStyle = '#55B35E';
    ctx.beginPath();
    ctx.ellipse(-cellSize * 0.22, cellSize * 0.22, cellSize * 0.16, cellSize * 0.09, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cellSize * 0.22, cellSize * 0.22, cellSize * 0.16, cellSize * 0.09, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Petals (grow & fan out as flower blooms!)
    const petalCount = 8;
    const petalDist = cellSize * (0.14 + next * 0.14);
    const petalRad = cellSize * (0.11 + next * 0.075);

    ctx.save();
    ctx.rotate(next * 0.35 + (flowerState.bloomed ? Math.sin(timeSec * 2) * 0.05 : 0));
    for (let i = 0; i < petalCount; i++) {
      const a = (Math.PI * 2 * i) / petalCount;
      ctx.fillStyle = petalColor;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * petalDist, Math.sin(a) * petalDist, petalRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Flower center face
    const faceR = cellSize * (0.2 + next * 0.03);
    ctx.fillStyle = flowerState.bloomed ? '#FFF6D1' : '#F3E5B8';
    ctx.strokeStyle = '#9C6D24';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, faceR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#5B3D12';
    ctx.fillStyle = '#5B3D12';
    ctx.lineWidth = Math.max(1.7, cellSize * 0.03);
    ctx.lineCap = 'round';

    if (flowerState.bloomed) {
      // Sparkling happy eyes + rosy cheeks + smile
      ctx.beginPath();
      ctx.arc(-faceR * 0.34, -faceR * 0.12, faceR * 0.14, 0, Math.PI * 2);
      ctx.arc(faceR * 0.34, -faceR * 0.12, faceR * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-faceR * 0.38, -faceR * 0.17, faceR * 0.05, 0, Math.PI * 2);
      ctx.arc(faceR * 0.30, -faceR * 0.17, faceR * 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 118, 138, 0.55)';
      ctx.beginPath();
      ctx.arc(-faceR * 0.52, faceR * 0.12, faceR * 0.15, 0, Math.PI * 2);
      ctx.arc(faceR * 0.52, faceR * 0.12, faceR * 0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, faceR * 0.05, faceR * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (flowerState.wrongColor) {
      // Tiny puzzled face when hit by wrong color
      ctx.beginPath();
      ctx.arc(-faceR * 0.32, -faceR * 0.1, faceR * 0.11, 0, Math.PI * 2);
      ctx.arc(faceR * 0.32, -faceR * 0.1, faceR * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, faceR * 0.25, faceR * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Cute sleeping closed eyes (u _ u)
      ctx.beginPath();
      ctx.arc(-faceR * 0.34, -faceR * 0.05, faceR * 0.17, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(faceR * 0.34, -faceR * 0.05, faceR * 0.17, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    // Colorblind-accessible geometric badge on colored flowers
    if (flowerState.need !== 0) {
      const bx = cellSize * 0.27;
      const by = -cellSize * 0.27;
      const br = cellSize * 0.145;
      ctx.fillStyle = petalColor;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawColorSymbol(flowerState.need, bx, by, br * 0.62);
    }

    ctx.restore();
  }

  function drawLevel1Onboarding(timeSec) {
    if (isDailyMode || level.id !== 1 || moves > 0 || won) return;
    const firstKey = rotMap.keys().next().value;
    if (!firstKey) return;
    const [r, c] = firstKey.split(',').map(Number);
    const { x, y } = tileCenter(r, c);
    const bob = prefersReducedMotion ? 0 : Math.sin(timeSec * 4.5) * 4;

    ctx.save();
    // Crisp floating pill above the mirror
    const label = 'TAP TO TURN';
    const fontSize = Math.max(11, Math.min(13, Math.round(cellSize * 0.19)));
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const textW = ctx.measureText(label).width;
    const pillW = textW + 20;
    const pillH = fontSize + 13;
    const px = Math.max(8, Math.min(canvasW - pillW - 8, x - pillW / 2));
    const py = Math.max(6, y - cellSize * 0.52 - pillH - 4 + bob);

    ctx.shadowColor = 'rgba(130, 80, 6, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    roundRect(px, py, pillW, pillH, pillH / 2);
    ctx.fillStyle = '#FFE484';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#C97F0E';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small downward pointer triangle
    const tipX = Math.max(px + 12, Math.min(px + pillW - 12, x));
    ctx.fillStyle = '#FFE484';
    ctx.beginPath();
    ctx.moveTo(tipX - 6, py + pillH - 1);
    ctx.lineTo(tipX + 6, py + pillH - 1);
    ctx.lineTo(tipX, py + pillH + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C97F0E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tipX - 6, py + pillH);
    ctx.lineTo(tipX, py + pillH + 6);
    ctx.lineTo(tipX + 6, py + pillH);
    ctx.stroke();

    ctx.fillStyle = '#4B2E04';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);
    ctx.restore();
  }

  function drawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.05;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vx *= 0.985;
      c.vy += 0.085;
      c.rot += c.vrot;
      c.phase += 0.16;
      c.life -= c.decay;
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

  function render(ts) {
    const timeSec = ts / 1000;
    ctx.clearRect(0, 0, canvasW, canvasH);

    drawBoardBackground(timeSec);
    drawBeams(timeSec);

    // Draw non-flower tiles
    for (const t of level.tiles) {
      if (t.type === 'rock') drawRock(t);
      else if (t.type === 'filter') drawFilter(t, timeSec);
      else if (t.type === 'bell') drawBell(t, timeSec);
      else if (t.type === 'cloud') drawCloud(t, timeSec);
      else if (t.type === 'mirror' || t.type === 'splitter') drawMirrorOrSplitter(t, timeSec);
      else if (t.type === 'sun') drawSun(t, timeSec);
    }

    // Draw flowers on top of beams so smiling faces stay crisp
    if (trace) {
      for (const f of trace.flowers) {
        drawFlower(f, timeSec);
      }
    }

    drawImpactGlints(timeSec);
    drawPollenMotes(timeSec);
    drawLevel1Onboarding(timeSec);
    drawParticles();
    requestAnimationFrame(render);
  }

  function updateTitleProgress() {
    const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
    const todayStr = resolveDailyDate();
    const todayRec = progress.daily.completed[todayStr];
    const streak = Daily.getActiveStreak(progress.daily, todayStr);
    const parts = [];
    if (totalStars > 0) {
      parts.push(`★ ${totalStars} / ${LEVELS.length * 3} Stars`);
    }
    if (streak > 0) {
      parts.push(`Daily Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`);
    }
    titleProgress.textContent = parts.join('  ·  ');
    if (btnDailyLabel) {
      btnDailyLabel.textContent = todayRec ? 'Daily ★' : 'Play Daily';
    }
  }

  // Level map UI
  function renderLevelMap() {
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

    mapContent.innerHTML = '';
    for (const w of WORLDS) {
      const block = document.createElement('div');
      block.className = 'world-block';
      const title = document.createElement('div');
      title.className = 'world-title';
      title.innerHTML = `<span class="swatch" style="background:${w.accent}"></span> World ${w.id}: ${w.name}`;
      block.appendChild(title);

      const grid = document.createElement('div');
      grid.className = 'level-grid';
      const wLevels = LEVELS.filter((l) => l.world === w.id);
      for (const l of wLevels) {
        const idx = LEVELS.indexOf(l);
        const st = progress.stars[l.id] || 0;
        const b = document.createElement('button');
        b.className = `lvl-btn${!isDailyMode && idx === currentIdx ? ' current' : ''}`;
        const starsHtml = [1, 2, 3].map((n) => starSvg(n <= st, 12)).join('');
        b.innerHTML = `<span>${l.id}</span><span class="lvl-stars">${starsHtml}</span>`;
        b.addEventListener('click', () => {
          AudioFX.unlock();
          loadLevel(idx);
        });
        grid.appendChild(b);
      }
      block.appendChild(grid);
      mapContent.appendChild(block);
    }
  }

  const SVG_SOUND_ON = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>';
  const SVG_SOUND_OFF = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  function updateMuteIcon() {
    btnMute.innerHTML = AudioFX.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
  }

  // Events
  canvas.addEventListener('pointerdown', (e) => {
    const cell = pointerToCell(e.clientX, e.clientY);
    if (cell) toggleTile(cell.r, cell.c);
  });

  canvas.addEventListener('pointermove', (e) => {
    const cell = pointerToCell(e.clientX, e.clientY);
    hoverKey = cell ? `${cell.r},${cell.c}` : null;
    canvas.style.cursor = hoverKey && rotMap.has(hoverKey) ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerleave', () => {
    hoverKey = null;
  });

  btnStart.addEventListener('click', () => {
    AudioFX.unlock();
    overlayTitle.classList.add('hidden');
    if (isDailyMode) {
      loadLevel(currentIdx, true);
    } else {
      Portal.gameplayStart();
    }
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
    levelsCompletedSinceAd++;
    if (levelsCompletedSinceAd >= 3) {
      levelsCompletedSinceAd = 0;
      await Portal.requestMidgameAd(
        () => AudioFX.setPortalMuted(true),
        () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
      );
    }
    const nextIdx = currentIdx >= LEVELS.length - 1 ? 0 : currentIdx + 1;
    loadLevel(nextIdx);
  });

  btnReplay.addEventListener('click', () => {
    AudioFX.unlock();
    if (isDailyMode) loadDailyLevel(dailyDateStr, true);
    else loadLevel(currentIdx);
  });

  btnReset.addEventListener('click', () => {
    AudioFX.unlock();
    if (isDailyMode) loadDailyLevel(dailyDateStr, true);
    else loadLevel(currentIdx);
  });

  if (btnUndo) {
    btnUndo.addEventListener('click', () => {
      undoMove();
    });
  }

  btnHint.addEventListener('click', async () => {
    if (won) return;
    AudioFX.unlock();
    const granted = await Portal.requestRewardedAd(
      () => AudioFX.setPortalMuted(true),
      () => AudioFX.setPortalMuted(Portal.isMutedByPortal())
    );
    if (!granted) return;
    const sol = solveLevel(level, rotMap);
    if (sol.solvable && sol.hintTile) {
      hintKey = sol.hintTile.key;
      AudioFX.playHint();
    }
  });

  btnMute.addEventListener('click', () => {
    const nextMuted = !AudioFX.isUserMuted();
    AudioFX.setUserMuted(nextMuted);
    progress.muted = nextMuted;
    saveProgress();
    updateMuteIcon();
  });

  btnLevels.addEventListener('click', () => {
    AudioFX.unlock();
    renderLevelMap();
    overlayMap.classList.remove('hidden');
  });

  btnCloseMap.addEventListener('click', () => {
    overlayMap.classList.add('hidden');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !overlayMap.classList.contains('hidden')) {
      overlayMap.classList.add('hidden');
      return;
    }
    const modalOpen =
      !overlayTitle.classList.contains('hidden') ||
      !overlayWin.classList.contains('hidden') ||
      !overlayMap.classList.contains('hidden');
    if (modalOpen) return;

    if (!e.ctrlKey && !e.metaKey && (e.key === 'r' || e.key === 'R')) {
      if (isDailyMode) loadDailyLevel(dailyDateStr, true);
      else loadLevel(currentIdx);
    } else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') {
      if (e.key === 'Backspace' || e.ctrlKey || e.metaKey) e.preventDefault();
      undoMove();
    }
  });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });

  window.addEventListener('resize', resizeCanvas);

  Portal.onMuteChange((m) => {
    AudioFX.setPortalMuted(m);
    updateMuteIcon();
  });

  // Boot
  (async function boot() {
    if (progress.muted) AudioFX.setUserMuted(true);
    updateMuteIcon();
    await Portal.init();
    updateTitleProgress();
    const forcedDaily = getDailyUrlRequest();
    if (forcedDaily) {
      overlayTitle.classList.add('hidden');
      loadDailyLevel(forcedDaily, true);
    } else {
      loadLevel(currentIdx, false);
    }
    Portal.loadingFinished();
    requestAnimationFrame(render);
  })();
})();
