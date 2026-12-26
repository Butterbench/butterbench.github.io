// Frosty Pip — Deterministic Daily Puzzle Generator & Streak Helpers
// Zero dependencies, zero network requests. Works in browser (window.FrostyDaily) and Node.js.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'));
  } else {
    root.FrostyDaily = factory(root.FrostyEngine);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (defaultEngine) {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

  function probeReachability(engine, baseGrid, maxDepth, maxNodes) {
    // Parse with a dummy goal at (0,0) so we can run fast forward BFS
    const rows = baseGrid.length;
    const cols = baseGrid[0].length;
    const probeGrid = baseGrid.map((r) => r.join(''));
    // Temporarily put G at a walled corner? parseLevel checks G exists, but (0,0) is '#'
    // Better: find any '#' corner to hold G? No, parseLevel treats G as passable.
    // Instead construct a parsed struct directly or place G on an unreachable cell outside?
    // Even simpler: add 1 dummy row? No, just parse with a copy where (0,0) is not touched?
    // Actually if (0,0) is 'G' and (0,1)='#' and (1,0)='#', Pip can NEVER reach (0,0)!
    probeGrid[0] = 'G' + probeGrid[0].slice(1);

    const parsed = engine.parseLevel({ id: 0, world: 1, name: 'probe', grid: probeGrid });
    const startSt = parsed.initialState;
    const visited = new Set([engine.stateKey(startSt)]);
    const queue = [{ state: startSt, depth: 0 }];
    const minDepth = Array.from({ length: rows }, () => new Int8Array(cols).fill(-1));
    minDepth[startSt.pr][startSt.pc] = 0;

    let head = 0;
    while (head < queue.length && visited.size < maxNodes) {
      const node = queue[head++];
      if (node.depth >= maxDepth) continue;
      const nd = node.depth + 1;

      for (let d = 0; d < 4; d++) {
        const res = engine.simulateMove(parsed, node.state, d);
        if (!res.changed || res.loopBroken) continue;

        for (let i = 1; i < res.path.length; i++) {
          const wp = res.path[i];
          if (baseGrid[wp.r][wp.c] === '.' && minDepth[wp.r][wp.c] === -1) {
            minDepth[wp.r][wp.c] = nd;
          }
        }

        const k = engine.stateKey(res.nextState);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({ state: res.nextState, depth: nd });
        }
      }
    }

    return minDepth;
  }

  function buildCandidate(rng, engine, dow, strict) {
    const rows = 7;
    const cols = 8;
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(r === 0 || r === rows - 1 || c === 0 || c === cols - 1 ? '#' : '.');
      }
      grid.push(row);
    }

    // List all 30 interior cells
    const interior = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        interior.push({ r, c });
      }
    }
    shuffleInPlace(rng, interior);
    let ptr = 0;

    // Place Pip Start 'S'
    const sPos = interior[ptr++];
    grid[sPos.r][sPos.c] = 'S';

    // Place 5..8 interior rocks '#'
    const numRocks = randInt(rng, 5, 8);
    for (let i = 0; i < numRocks && ptr < interior.length; i++) {
      const p = interior[ptr++];
      grid[p.r][p.c] = '#';
    }

    // Daily mechanic profile by day-of-week + PRNG
    // Mix cracked ice ('C'), bumpers ('/', '\'), optional snowball ('O'), and 1-2 Golden Fish ('F')
    const wantSnowball = (dow === 3 || dow === 6 || dow === 0) ? (rng() < 0.55) : (rng() < 0.25);
    const numBumpers = wantSnowball ? randInt(rng, 0, 1) : randInt(rng, 1, 2);
    const numThin = randInt(rng, 1, 2);
    const numFish = randInt(rng, 1, 2);

    // Place bumpers (not adjacent to each other to avoid loops)
    const bumpers = [];
    for (let i = 0; i < numBumpers && ptr < interior.length; i++) {
      let chosen = null;
      while (ptr < interior.length) {
        const cand = interior[ptr++];
        const adj = bumpers.some((b) => Math.abs(b.r - cand.r) + Math.abs(b.c - cand.c) <= 1);
        if (!adj) {
          chosen = cand;
          break;
        }
      }
      if (chosen) {
        grid[chosen.r][chosen.c] = rng() < 0.5 ? '/' : '\\';
        bumpers.push(chosen);
      }
    }

    // Place cracked ice ('C')
    for (let i = 0; i < numThin && ptr < interior.length; i++) {
      const p = interior[ptr++];
      grid[p.r][p.c] = 'C';
    }

    // Optional pushable snowball ('O') placed away from outer corners so it can actually be pushed
    let hasSnowball = false;
    if (wantSnowball) {
      for (let k = ptr; k < interior.length; k++) {
        const p = interior[k];
        if (p.r >= 2 && p.r <= rows - 3 && p.c >= 2 && p.c <= cols - 3) {
          grid[p.r][p.c] = 'O';
          hasSnowball = true;
          break;
        }
      }
    }

    // Probe fast forward reachability from S
    const minDepth = probeReachability(engine, grid, 8, hasSnowball ? 320 : 240);

    const goalCands = [];
    const fishCands = [];
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        if (grid[r][c] !== '.') continue;
        const d = minDepth[r][c];
        if (d >= 3 && d <= 8) {
          goalCands.push({ r, c, d });
        }
        if (d >= 1 && d <= 7) {
          fishCands.push({ r, c, d });
        }
      }
    }

    if (goalCands.length === 0 || fishCands.length < numFish + 1) {
      return null;
    }

    // Prefer deeper goals (depth 4..8) first
    const deepGoals = goalCands.filter((g) => g.d >= 4);
    const gPool = deepGoals.length > 0 ? deepGoals : goalCands;
    const gPos = gPool[Math.floor(rng() * gPool.length)];
    grid[gPos.r][gPos.c] = 'G';

    // Pick 1..2 Golden Fish cells distinct from G, preferring depth >= 2
    const fAvail = fishCands.filter((f) => !(f.r === gPos.r && f.c === gPos.c));
    if (fAvail.length < numFish) return null;
    shuffleInPlace(rng, fAvail);
    fAvail.sort((a, b) => (b.d >= 2 ? 1 : 0) - (a.d >= 2 ? 1 : 0));
    for (let i = 0; i < numFish; i++) {
      grid[fAvail[i].r][fAvail[i].c] = 'F';
    }

    const levelObj = {
      id: 0,
      world: 5,
      name: '',
      grid: grid.map((r) => r.join('')),
    };

    const parsed = engine.parseLevel(levelObj);
    if (engine.isSolved(parsed, parsed.initialState)) return null;

    const sol = engine.solveFromState(parsed, parsed.initialState, hasSnowball ? 4500 : 3000);
    if (!sol.solvable || sol.par < 4 || sol.par > 9) return null;

    // Replay optimal path to confirm zero loops and track which mechanics were actually used!
    let st = parsed.initialState;
    let usedCrack = false;
    let usedBounce = false;
    let usedPush = false;
    for (const d of sol.moves) {
      const step = engine.simulateMove(parsed, st, d);
      if (!step.changed || step.loopBroken) return null;
      if (step.crackedTiles.length > 0) usedCrack = true;
      if (step.bounces.length > 0) usedBounce = true;
      if (step.kind === 'push') usedPush = true;
      st = step.nextState;
    }
    if (!engine.isSolved(parsed, st)) return null;

    if (strict && !usedCrack && !usedBounce && !usedPush && sol.par < 5) {
      return null;
    }

    // Pick cohesive visual world palette
    const world = usedPush
      ? 3
      : usedBounce
        ? 4
        : usedCrack
          ? 2
          : 5;

    levelObj.world = world;
    return {
      level: levelObj,
      par: sol.par,
      meta: { usedCrack, usedBounce, usedPush, totalFish: numFish },
    };
  }

  function generateDailyLevel(dateStr, engineOpt) {
    const engine = engineOpt || defaultEngine;
    const cleanDate = parseDateStr(dateStr) ? String(dateStr).trim() : getTodayDateStr();
    const p = parseDateStr(cleanDate);
    const numericId = p.year * 10000 + p.month * 100 + p.day;
    const shortDate = formatShortDate(cleanDate);
    const dow = dayOfWeekUTC(cleanDate);

    const baseSeed = hashDateStr(`frosty-pip-daily-v1:${cleanDate}`);

    for (let attempt = 0; attempt < 300; attempt++) {
      const rng = mulberry32((baseSeed + Math.imul(attempt, 0x9e3779b9)) >>> 0);
      const strict = attempt < 80;
      const built = buildCandidate(rng, engine, dow, strict);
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

    // Deterministic guaranteed 7x8 fallback (verified solvable, par=5)
    return {
      id: numericId,
      world: 5,
      name: `Daily · ${shortDate}`,
      dateStr: cleanDate,
      shortDate,
      daily: true,
      par: 5,
      grid: [
        '########',
        '#S..#..#',
        '#.C...F#',
        '#..#./.#',
        '#F..#..#',
        '#...G..#',
        '########',
      ],
    };
  }

  function buildShareText(dateStr, stars, moves, par, streak) {
    const s = Math.max(1, Math.min(3, stars || 1));
    const starRow = '★'.repeat(s) + '☆'.repeat(3 - s);
    return `Frosty Pip Daily ${dateStr}\n${starRow} (${moves}/${par} par)\nStreak: ${streak}`;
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
