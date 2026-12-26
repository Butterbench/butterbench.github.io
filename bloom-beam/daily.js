// Bloom Beam — Deterministic Daily Puzzle Generator & Streak Helpers
// Zero dependencies, zero network requests. Works in browser (window.BloomDaily) and Node.js.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'));
  } else {
    root.BloomDaily = factory(root.BloomEngine);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (defaultEngine) {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const PRIMARY_COLORS = [1, 2, 4]; // Yellow, Red, Blue

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function getTodayDateStr(now) {
    const d = now instanceof Date ? now : new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateStr(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
    if (!m) return null;
    const year = parseInt(m[1], 10);
    const month = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { year, month, day };
  }

  function formatShortDate(dateStr) {
    const p = parseDateStr(dateStr);
    if (!p) return String(dateStr || '');
    return `${MONTHS[p.month - 1]} ${p.day}`;
  }

  function prevDateStr(dateStr) {
    const p = parseDateStr(dateStr);
    if (!p) return '';
    const dt = new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0));
    dt.setUTCDate(dt.getUTCDate() - 1);
    return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
  }

  function dayOfWeekUTC(dateStr) {
    const p = parseDateStr(dateStr);
    if (!p) return 1;
    return new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0)).getUTCDay();
  }

  function hashDateStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function shuffleInPlace(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function rotForTurn(engine, inDir, outDir) {
    if (engine.reflect(inDir, 0) === outDir) return 0;
    if (engine.reflect(inDir, 1) === outDir) return 1;
    return -1;
  }

  function buildCandidate(rng, engine, isWeekend, strictTheme) {
    const { DR, DC } = engine;
    const rows = 6;
    const cols = rng() < 0.5 ? 6 : 7;

    const occ = new Map();
    const tiles = [];

    function place(tile) {
      const k = `${tile.r},${tile.c}`;
      if (occ.has(k)) return false;
      occ.set(k, tile);
      tiles.push(tile);
      return true;
    }

    function inBounds(r, c) {
      return r >= 0 && r < rows && c >= 0 && c < cols;
    }

    // Collect uninterrupted empty cells starting 1 step from (r, c) in direction dir
    function emptyRay(r, c, dir) {
      const cells = [];
      let nr = r + DR[dir];
      let nc = c + DC[dir];
      while (inBounds(nr, nc)) {
        if (occ.has(`${nr},${nc}`)) break;
        cells.push({ r: nr, c: nc });
        nr += DR[dir];
        nc += DC[dir];
      }
      return cells;
    }

    // Place Sun on an outer edge facing inward
    const edge = randInt(rng, 0, 3);
    let sr, sc, sdir;
    if (edge === 0) {
      sr = 0; sc = randInt(rng, 1, cols - 2); sdir = 2; // S
    } else if (edge === 1) {
      sr = rows - 1; sc = randInt(rng, 1, cols - 2); sdir = 0; // N
    } else if (edge === 2) {
      sr = randInt(rng, 1, rows - 2); sc = 0; sdir = 1; // E
    } else {
      sr = randInt(rng, 1, rows - 2); sc = cols - 1; sdir = 3; // W
    }
    place({ type: 'sun', r: sr, c: sc, dir: sdir, color: 0 });

    const maxSplitters = rng() < 0.45 ? 2 : 1;
    const targetRot = randInt(rng, 5, 7);
    let splittersPlaced = 0;
    let rotPlaced = 0;

    // Queue of open rays to extend: { r, c, dir, depth, branchId }
    const queue = [{ r: sr, c: sc, dir: sdir, depth: 0, branchId: 0 }];
    const terminalSegments = []; // { cells: [{r,c}...], branchId }
    const allOpenSegments = [];  // empty cells strictly between placed optical nodes
    let nextBranchId = 1;

    while (queue.length > 0) {
      const cur = queue.shift();
      const ray = emptyRay(cur.r, cur.c, cur.dir);
      if (ray.length === 0) continue;

      const canAddRot = rotPlaced < targetRot && cur.depth < 4;
      const wantMoreBranches = terminalSegments.length + queue.length < 3;

      // Try placing a splitter if needed and space exists
      let placedNode = false;
      if (canAddRot && splittersPlaced < maxSplitters && ray.length >= 2 && (cur.depth <= 2)) {
        const candidates = [];
        for (let i = 0; i < ray.length - 1; i++) {
          const cell = ray[i];
          const perpDirs = [(cur.dir + 1) % 4, (cur.dir + 3) % 4];
          for (const pd of perpDirs) {
            const sideRay = emptyRay(cell.r, cell.c, pd);
            if (sideRay.length >= 2) {
              candidates.push({ idx: i, cell, pd });
            }
          }
        }
        if (candidates.length > 0 && (splittersPlaced === 0 || rng() < 0.55)) {
          const pick = candidates[Math.floor(rng() * candidates.length)];
          const rot = rotForTurn(engine, cur.dir, pick.pd);
          if (rot !== -1 && place({ type: 'splitter', r: pick.cell.r, c: pick.cell.c, rot })) {
            if (pick.idx > 0) {
              allOpenSegments.push({ cells: ray.slice(0, pick.idx), branchId: cur.branchId });
            }
            splittersPlaced++;
            rotPlaced++;
            placedNode = true;
            queue.push({ r: pick.cell.r, c: pick.cell.c, dir: cur.dir, depth: cur.depth + 1, branchId: cur.branchId });
            queue.push({ r: pick.cell.r, c: pick.cell.c, dir: pick.pd, depth: cur.depth + 1, branchId: nextBranchId++ });
          }
        }
      }

      // Otherwise try placing a mirror turn
      if (!placedNode && canAddRot && (rotPlaced < 4 || (wantMoreBranches && rng() < 0.65) || rng() < 0.6)) {
        const candidates = [];
        for (let i = 0; i < ray.length; i++) {
          const cell = ray[i];
          const perpDirs = [(cur.dir + 1) % 4, (cur.dir + 3) % 4];
          for (const pd of perpDirs) {
            const sideRay = emptyRay(cell.r, cell.c, pd);
            if (sideRay.length >= 2) {
              candidates.push({ idx: i, cell, pd });
            }
          }
        }
        if (candidates.length > 0) {
          const pick = candidates[Math.floor(rng() * candidates.length)];
          const rot = rotForTurn(engine, cur.dir, pick.pd);
          if (rot !== -1 && place({ type: 'mirror', r: pick.cell.r, c: pick.cell.c, rot })) {
            if (pick.idx > 0) {
              allOpenSegments.push({ cells: ray.slice(0, pick.idx), branchId: cur.branchId });
            }
            rotPlaced++;
            placedNode = true;
            queue.push({ r: pick.cell.r, c: pick.cell.c, dir: pick.pd, depth: cur.depth + 1, branchId: cur.branchId });
          }
        }
      }

      // Terminal segment -> candidate for flower
      if (!placedNode) {
        terminalSegments.push({ cells: ray, branchId: cur.branchId });
      }
    }

    if (rotPlaced < 4 || rotPlaced > 8 || splittersPlaced < 1 || terminalSegments.length < 2) {
      return null;
    }

    // Place 2-3 flowers at distinct terminal rays
    const flowers = [];
    const maxFlowers = Math.min(3, terminalSegments.length);
    const chosenTerms = terminalSegments.slice(0, maxFlowers);
    const branchPreFlowerCells = [];

    for (const seg of chosenTerms) {
      // Refresh uninterrupted cells in case earlier placement touched one
      const avail = seg.cells.filter((c) => !occ.has(`${c.r},${c.c}`));
      if (avail.length === 0) continue;
      // Prefer placing flower towards the far end of the ray so filters/clouds fit before it
      const fIdx = avail.length === 1 ? 0 : randInt(rng, Math.floor(avail.length / 2), avail.length - 1);
      const fc = avail[fIdx];
      const flw = { type: 'flower', r: fc.r, c: fc.c, need: 0 };
      if (place(flw)) {
        flowers.push(flw);
        if (fIdx > 0) {
          branchPreFlowerCells.push({ branchId: seg.branchId, cells: avail.slice(0, fIdx) });
        }
      }
    }

    if (flowers.length < 2) return null;

    // Gather empty cells along active beam paths for Dewdrops / Bell / Cloud
    const filterPool = [];
    for (const s of allOpenSegments) {
      for (const c of s.cells) {
        if (!occ.has(`${c.r},${c.c}`)) filterPool.push(c);
      }
    }
    for (const b of branchPreFlowerCells) {
      for (const c of b.cells) {
        if (!occ.has(`${c.r},${c.c}`)) filterPool.push(c);
      }
    }

    // Weekend feature: Sun-Bell + Raincloud on two different branches!
    let hasBellCloud = false;
    if (isWeekend && branchPreFlowerCells.length >= 2) {
      const bA = branchPreFlowerCells[0];
      const bB = branchPreFlowerCells[1];
      const bellCell = bA.cells.find((c) => !occ.has(`${c.r},${c.c}`));
      const cloudCell = bB.cells.find((c) => !occ.has(`${c.r},${c.c}`));
      if (bellCell && cloudCell) {
        place({ type: 'bell', r: bellCell.r, c: bellCell.c, channel: 1 });
        place({ type: 'cloud', r: cloudCell.r, c: cloudCell.c, channel: 1 });
        hasBellCloud = true;
      }
    }

    // Place 1-2 Color Dewdrops on remaining open beam cells
    const openForFilter = filterPool.filter((c) => !occ.has(`${c.r},${c.c}`));
    shuffleInPlace(rng, openForFilter);
    const numFilters = isWeekend ? (rng() < 0.5 ? 1 : 0) : randInt(rng, 1, 2);
    const palette = shuffleInPlace(rng, PRIMARY_COLORS.slice());
    let filtersPlaced = 0;
    for (let i = 0; i < openForFilter.length && filtersPlaced < numFilters; i++) {
      const c = openForFilter[i];
      const col = palette[filtersPlaced % palette.length];
      if (place({ type: 'filter', r: c.r, c: c.c, color: col })) {
        filtersPlaced++;
      }
    }

    // Trace solved layout to assign exact matching flower colors & verify Bell opens Cloud
    const candidate = { id: 0, world: 2, name: '', rows, cols, tiles };
    const solvedTrace = engine.traceLevel(candidate);

    if (hasBellCloud && !solvedTrace.openChannels.has(1)) {
      return null;
    }

    let coloredFlowers = 0;
    for (const fState of solvedTrace.flowers) {
      if (!fState.hit) return null;
      const tile = occ.get(fState.key);
      if (!tile) return null;
      tile.need = fState.received;
      if (tile.need > 0) coloredFlowers++;
    }

    if (strictTheme) {
      if (isWeekend && !hasBellCloud) return null;
      if (!isWeekend && coloredFlowers === 0) return null;
    }

    const checkSolved = engine.traceLevel(candidate);
    if (!checkSolved.solved) return null;

    // Collect every cell touched by solved beams so rocks never block the solution
    const beamTouched = new Set();
    for (const seg of checkSolved.segments) {
      beamTouched.add(`${Math.round(seg.r1)},${Math.round(seg.c1)}`);
      if (!seg.edge) {
        beamTouched.add(`${Math.round(seg.r2)},${Math.round(seg.c2)}`);
      }
    }

    const emptyNonBeam = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = `${r},${c}`;
        if (!occ.has(k) && !beamTouched.has(k)) {
          emptyNonBeam.push({ r, c });
        }
      }
    }
    shuffleInPlace(rng, emptyNonBeam);
    const numRocks = Math.min(emptyNonBeam.length, randInt(rng, 2, 4));
    for (let i = 0; i < numRocks; i++) {
      place({ type: 'rock', r: emptyNonBeam[i].r, c: emptyNonBeam[i].c });
    }

    // Save solved rotations and test deterministic scrambles for exact BFS par in [3..9]
    const rotTiles = tiles.filter((t) => t.type === 'mirror' || t.type === 'splitter');
    const solvedRots = rotTiles.map((t) => t.rot);

    // Scramble patterns: all flipped, then subsets of size n-1..3
    const patterns = [];
    patterns.push(rotTiles.map(() => 1)); // flip every rotatable tile
    for (let s = 0; s < 3; s++) {
      const idxOrder = rotTiles.map((_, i) => i);
      shuffleInPlace(rng, idxOrder);
      const flipN = randInt(rng, Math.min(3, rotTiles.length), rotTiles.length);
      const mask = rotTiles.map(() => 0);
      for (let k = 0; k < flipN; k++) mask[idxOrder[k]] = 1;
      patterns.push(mask);
    }

    for (const pat of patterns) {
      for (let i = 0; i < rotTiles.length; i++) {
        rotTiles[i].rot = solvedRots[i] ^ pat[i];
      }
      if (engine.traceLevel(candidate).solved) continue;
      const sol = engine.solveLevel(candidate);
      if (sol.solvable && sol.par >= 3 && sol.par <= 9) {
        const world = hasBellCloud
          ? (coloredFlowers > 0 ? 5 : 4)
          : (coloredFlowers > 0 ? 3 : 2);
        return {
          level: {
            id: 0,
            world,
            name: '',
            rows,
            cols,
            tiles,
          },
          par: sol.par,
          hasBellCloud,
          coloredFlowers,
        };
      }
    }

    return null;
  }

  function generateDailyLevel(dateStr, engineOpt) {
    const engine = engineOpt || defaultEngine;
    const cleanDate = parseDateStr(dateStr) ? String(dateStr).trim() : getTodayDateStr();
    const p = parseDateStr(cleanDate);
    const numericId = p.year * 10000 + p.month * 100 + p.day;
    const shortDate = formatShortDate(cleanDate);
    const dow = dayOfWeekUTC(cleanDate);
    const isWeekend = dow === 0 || dow === 6;

    const baseSeed = hashDateStr(`bloom-beam-daily-v1:${cleanDate}`);

    for (let attempt = 0; attempt < 400; attempt++) {
      const rng = mulberry32((baseSeed + Math.imul(attempt, 0x9e3779b9)) >>> 0);
      const strictTheme = attempt < 120;
      const built = buildCandidate(rng, engine, isWeekend, strictTheme);
      if (built) {
        built.level.id = numericId;
        built.level.dateStr = cleanDate;
        built.level.shortDate = shortDate;
        built.level.daily = true;
        built.level.par = built.par;
        built.level.name = `Daily · ${shortDate}`;
        return built.level;
      }
    }

    // Deterministic guaranteed fallback (par=3, 6x6 splitter + color puzzle)
    return {
      id: numericId,
      world: 3,
      name: `Daily · ${shortDate}`,
      dateStr: cleanDate,
      shortDate,
      daily: true,
      par: 3,
      rows: 6,
      cols: 6,
      tiles: [
        { type: 'sun', r: 0, c: 1, dir: 2, color: 0 },
        { type: 'filter', r: 1, c: 1, color: 2 },
        { type: 'splitter', r: 3, c: 1, rot: 0 },
        { type: 'mirror', r: 5, c: 1, rot: 0 },
        { type: 'filter', r: 5, c: 3, color: 4 },
        { type: 'flower', r: 5, c: 5, need: 6 },
        { type: 'mirror', r: 3, c: 4, rot: 1 },
        { type: 'mirror', r: 1, c: 4, rot: 1 },
        { type: 'flower', r: 1, c: 2, need: 2 },
        { type: 'rock', r: 2, c: 3 },
        { type: 'rock', r: 4, c: 3 },
      ],
    };
  }

  function buildShareText(dateStr, stars, moves, par, streak) {
    const s = Math.max(1, Math.min(3, stars || 1));
    const starRow = '★'.repeat(s) + '☆'.repeat(3 - s);
    return `Bloom Beam Daily ${dateStr}\n${starRow} (${moves}/${par} par)\nStreak: ${streak}`;
  }

  function getActiveStreak(dailyState, todayStr) {
    if (!dailyState || !dailyState.lastCompletedDate || !dailyState.streak) return 0;
    const today = todayStr || getTodayDateStr();
    if (dailyState.lastCompletedDate === today || dailyState.lastCompletedDate === prevDateStr(today)) {
      return dailyState.streak;
    }
    return 0;
  }

  function recordDailyCompletion(dailyState, dateStr, stars, moves, par) {
    const state = dailyState && typeof dailyState === 'object' ? dailyState : {};
    if (!state.completed || typeof state.completed !== 'object') state.completed = {};
    const alreadyDone = !!state.completed[dateStr];
    const prevRec = state.completed[dateStr];

    if (!prevRec || stars > prevRec.stars || (stars === prevRec.stars && moves < prevRec.moves)) {
      state.completed[dateStr] = { stars, moves, par };
    }

    if (!alreadyDone) {
      const yest = prevDateStr(dateStr);
      if (state.lastCompletedDate === yest) {
        state.streak = (state.streak || 0) + 1;
      } else if (state.lastCompletedDate !== dateStr) {
        state.streak = 1;
      }
      state.lastCompletedDate = dateStr;
      state.bestStreak = Math.max(state.bestStreak || 0, state.streak);
    }

    return {
      dailyState: state,
      streak: state.streak || 1,
      bestStreak: state.bestStreak || state.streak || 1,
    };
  }

  return {
    getTodayDateStr,
    parseDateStr,
    formatShortDate,
    prevDateStr,
    hashDateStr,
    mulberry32,
    generateDailyLevel,
    buildShareText,
    getActiveStreak,
    recordDailyCompletion,
  };
});
