// Quillwander — Deterministic Daily Puzzle Generator & Streak Helpers
// Zero dependencies, zero network requests. Works in browser (window.AcornDaily) and Node.js.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./engine.js'));
  } else {
    root.AcornDaily = factory(root.AcornEngine);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (defaultEngine) {
  'use strict';

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];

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

  // Constructively carve a rich woodland path on rows x cols with optional Twin Stone ('D') or Burrow ('A'),
  // then place Numbered Stepping Stones ('1'..'k') along the carved path and independently verify with exact solver.
  function buildCandidate(rng, engine, dow) {
    const isLarge = dow === 0 || dow === 3 || dow === 6; // Sun, Wed, Sat = 5x6; others = 5x5
    const rows = 5;
    const cols = isLarge ? 6 : 5;
    const size = rows * cols;

    // Pick daily twist: ~40% Pure Numbers (Zip style), ~30% Numbers + Twin Stone, ~30% Numbers + Burrow
    const roll = rng();
    const twist = roll < 0.36 ? 'numbers' : roll < 0.68 ? 'twin' : 'burrow';

    const targetOpen = isLarge ? randInt(rng, 22, 27) : randInt(rng, 19, 24);
    const visits = new Uint8Array(size);
    const path = []; // entries: { idx, isBurrowJump }

    const startR = randInt(rng, 0, rows - 1);
    const startC = randInt(rng, 0, cols - 1);
    const startIdx = startR * cols + startC;
    visits[startIdx] = 1;
    path.push({ idx: startIdx, isBurrowJump: false });

    let openCount = 1;
    let twinIdx = -1;
    let burrowA1 = -1;
    let burrowA2 = -1;

    const wantTwinAt = twist === 'twin' ? randInt(rng, Math.floor(targetOpen * 0.48), Math.floor(targetOpen * 0.78)) : -1;
    const wantBurrowAt = twist === 'burrow' ? randInt(rng, Math.floor(targetOpen * 0.35), Math.floor(targetOpen * 0.65)) : -1;

    function orthoNeighbors(idx) {
      const r = (idx / cols) | 0;
      const c = idx % cols;
      const out = [];
      for (let d = 0; d < 4; d++) {
        const nr = r + DR[d];
        const nc = c + DC[d];
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          out.push(nr * cols + nc);
        }
      }
      return out;
    }

    function unvisitedDeg(idx) {
      const nbs = orthoNeighbors(idx);
      let deg = 0;
      for (let i = 0; i < nbs.length; i++) {
        if (visits[nbs[i]] === 0) deg++;
      }
      return deg;
    }

    while (openCount < targetOpen) {
      const cur = path[path.length - 1].idx;
      const prev = path.length >= 2 ? path[path.length - 2].idx : -1;

      // Attempt a Burrow jump when scheduled
      if (twist === 'burrow' && burrowA1 === -1 && openCount >= wantBurrowAt && cur !== startIdx) {
        const cr = (cur / cols) | 0;
        const cc = cur % cols;
        const jumpCands = [];
        for (let idx = 0; idx < size; idx++) {
          if (visits[idx] !== 0) continue;
          const r = (idx / cols) | 0;
          const c = idx % cols;
          const dist = Math.abs(r - cr) + Math.abs(c - cc);
          if (dist >= 2 && unvisitedDeg(idx) >= 2) {
            jumpCands.push(idx);
          }
        }
        if (jumpCands.length > 0) {
          const dest = jumpCands[Math.floor(rng() * jumpCands.length)];
          burrowA1 = cur;
          burrowA2 = dest;
          visits[dest] = 1;
          openCount++;
          path.push({ idx: dest, isBurrowJump: true });
          continue;
        }
      }

      // Attempt a Twin Stone second crossing when scheduled
      if (twist === 'twin' && twinIdx === -1 && openCount >= wantTwinAt) {
        const nbs = orthoNeighbors(cur);
        shuffleInPlace(rng, nbs);
        let crossed = false;
        for (let i = 0; i < nbs.length; i++) {
          const cand = nbs[i];
          if (cand === prev || cand === startIdx) continue;
          if (visits[cand] === 1 && unvisitedDeg(cand) >= 1) {
            // Make sure cand was visited at least 4 steps ago so it forms a genuine loop
            const firstPos = path.findIndex((p) => p.idx === cand);
            if (firstPos >= 2 && path.length - firstPos >= 4) {
              twinIdx = cand;
              visits[cand] = 2;
              path.push({ idx: cand, isBurrowJump: false });
              crossed = true;
              break;
            }
          }
        }
        if (crossed) continue;
      }

      // Standard Warnsdorff-biased forward step onto unvisited tile
      const nbs = orthoNeighbors(cur).filter((n) => visits[n] === 0);
      if (nbs.length === 0) break;

      // Score by lowest onward degree + tiny randomness so paths fill rooms lushly instead of trapping early
      const scored = nbs.map((n) => ({
        idx: n,
        score: unvisitedDeg(n) + rng() * 1.15,
      }));
      scored.sort((a, b) => a.score - b.score);

      const pick = scored[0].idx;
      visits[pick] = 1;
      openCount++;
      path.push({ idx: pick, isBurrowJump: false });
    }

    const minOpen = isLarge ? 21 : 18;
    if (openCount < minOpen) return null;
    if (twist === 'twin' && twinIdx === -1) return null;
    if (twist === 'burrow' && burrowA1 === -1) return null;

    const goalIdx = path[path.length - 1].idx;
    if (goalIdx === startIdx || goalIdx === twinIdx || goalIdx === burrowA1 || goalIdx === burrowA2) {
      return null;
    }

    // Build grid characters
    const chars = new Array(size).fill('#');
    for (let i = 0; i < size; i++) {
      if (visits[i] > 0) chars[i] = '.';
    }
    chars[startIdx] = 'S';
    chars[goalIdx] = 'G';
    if (twinIdx >= 0) chars[twinIdx] = 'D';
    if (burrowA1 >= 0 && burrowA2 >= 0) {
      chars[burrowA1] = 'A';
      chars[burrowA2] = 'A';
    }

    // Check richness: enough branching (at least 40% of open cells have degree >= 3)
    let highDeg = 0;
    for (let i = 0; i < size; i++) {
      if (chars[i] === '#') continue;
      const deg = orthoNeighbors(i).filter((n) => chars[n] !== '#').length;
      if (deg >= 3) highDeg++;
    }
    if (highDeg < Math.floor(openCount * 0.4)) return null;

    // Place 3 to 5 Numbered Stepping Stones along interior waypoints of the solution path
    const numCount = isLarge ? randInt(rng, 4, 5) : randInt(rng, 3, 4);
    const eligiblePositions = [];
    for (let pi = 2; pi < path.length - 2; pi++) {
      const idx = path[pi].idx;
      if (chars[idx] === '.') {
        eligiblePositions.push({ pi, idx });
      }
    }
    if (eligiblePositions.length < numCount + 2) return null;

    const chosenNums = [];
    for (let k = 0; k < numCount; k++) {
      const frac = (k + 1) / (numCount + 1);
      const targetPi = Math.round(frac * (path.length - 1));
      // Pick closest eligible position with spacing >= 2 from previous
      let best = null;
      let bestDist = 999;
      for (const ep of eligiblePositions) {
        if (chosenNums.length > 0 && ep.pi <= chosenNums[chosenNums.length - 1].pi + 1) continue;
        const d = Math.abs(ep.pi - targetPi);
        if (d < bestDist) {
          bestDist = d;
          best = ep;
        }
      }
      if (!best) return null;
      chosenNums.push(best);
    }

    for (let k = 0; k < chosenNums.length; k++) {
      chars[chosenNums[k].idx] = String(k + 1);
    }

    const grid = [];
    for (let r = 0; r < rows; r++) {
      grid.push(chars.slice(r * cols, (r + 1) * cols).join(''));
    }

    const world = twist === 'burrow' ? 4 : twist === 'twin' ? 3 : 2;
    const levelObj = {
      id: 0,
      world,
      name: '',
      grid,
    };

    // Independently verify via exact solver (fast bound so player Hint is also instant!)
    const parsed = engine.parseLevel(levelObj);
    if (engine.isSolved(parsed, parsed.initialState)) return null;
    const sol = engine.solveFromState(parsed, parsed.initialState, 15000);
    if (!sol.solvable) return null;

    return {
      level: levelObj,
      totalTiles: parsed.totalRequiredVisits,
      twist,
      numCount,
    };
  }

  function generateDailyLevel(dateStr, engineOpt) {
    const engine = engineOpt || defaultEngine;
    const cleanDate = parseDateStr(dateStr) ? String(dateStr).trim() : getTodayDateStr();
    const p = parseDateStr(cleanDate);
    const numericId = p.year * 10000 + p.month * 100 + p.day;
    const shortDate = formatShortDate(cleanDate);
    const dow = dayOfWeekUTC(cleanDate);

    const baseSeed = hashDateStr(`acorn-trail-daily-v1:${cleanDate}`);

    for (let attempt = 0; attempt < 240; attempt++) {
      const rng = mulberry32((baseSeed + Math.imul(attempt, 0x9e3779b9)) >>> 0);
      const built = buildCandidate(rng, engine, dow);
      if (built) {
        built.level.id = numericId;
        built.level.dateStr = cleanDate;
        built.level.shortDate = shortDate;
        built.level.daily = true;
        built.level.name = `Daily · ${shortDate}`;
        return built.level;
      }
    }

    // Deterministic verified 5x5 fallback
    return {
      id: numericId,
      world: 2,
      name: `Daily · ${shortDate}`,
      dateStr: cleanDate,
      shortDate,
      daily: true,
      grid: [
        'S...1',
        '...4.',
        '.G#..',
        '.....',
        '3...2',
      ],
    };
  }

  function buildShareText(dateStr, stars, totalTiles, undos, hints, streak) {
    const s = Math.max(1, Math.min(3, stars || 1));
    const starRow = '★'.repeat(s) + '☆'.repeat(3 - s);
    const detail = hints > 0
      ? `${totalTiles} tiles · ${hints} hint${hints === 1 ? '' : 's'}`
      : undos === 0
        ? `${totalTiles} tiles · Clean!`
        : `${totalTiles} tiles`;
    return `Quillwander Daily ${dateStr}\n${starRow} (${detail})\nStreak: ${streak}`;
  }

  function getActiveStreak(dailyState, todayStr) {
    if (!dailyState || !dailyState.lastCompletedDate || !dailyState.streak) return 0;
    const today = todayStr || getTodayDateStr();
    if (dailyState.lastCompletedDate === today || dailyState.lastCompletedDate === prevDateStr(today)) {
      return dailyState.streak;
    }
    return 0;
  }

  function recordDailyCompletion(dailyState, dateStr, stars, undos, hints) {
    const state = dailyState && typeof dailyState === 'object' ? dailyState : {};
    if (!state.completed || typeof state.completed !== 'object') state.completed = {};
    const alreadyDone = !!state.completed[dateStr];
    const prevRec = state.completed[dateStr];

    if (!prevRec || stars > prevRec.stars || (stars === prevRec.stars && undos < prevRec.undos)) {
      state.completed[dateStr] = { stars, undos, hints };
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
