// Frosty Pip — Pure Ice-Sliding Puzzle Engine & Exact BFS Solver
// Shared between browser (window.FrostyEngine) and Node.js verification tests.

(function (root) {
  'use strict';

  // Directions: 0=UP, 1=RIGHT, 2=DOWN, 3=LEFT
  const DIRS = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  const DIR_NAMES = ['U', 'R', 'D', 'L'];

  // Diagonal ice bumper reflection tables
  // '/' reflects: UP(0)<->RIGHT(1), DOWN(2)<->LEFT(3)
  // '\' reflects: UP(0)<->LEFT(3), DOWN(2)<->RIGHT(1)
  const REFLECT_SLASH = [1, 0, 3, 2];
  const REFLECT_BACKSLASH = [3, 2, 1, 0];

  function reflectDir(bumperType, dir) {
    return bumperType === '/' ? REFLECT_SLASH[dir] : REFLECT_BACKSLASH[dir];
  }

  function parseLevel(level) {
    const rows = level.grid.length;
    const cols = level.grid[0].length;
    const cells = [];
    const thinIndex = new Map(); // "r,c" -> bit index
    const fishIndex = new Map(); // "r,c" -> bit index
    const thinCoords = [];
    const fishCoords = [];
    const snowballs = [];
    let start = null;
    let goal = null;

    for (let r = 0; r < rows; r++) {
      const rowStr = level.grid[r];
      if (rowStr.length !== cols) {
        throw new Error(`Level ${level.id}: ragged grid at row ${r}`);
      }
      const row = [];
      for (let c = 0; c < cols; c++) {
        const ch = rowStr[c];
        let base = '.';
        if (ch === '#' || ch === '/' || ch === '\\') {
          base = ch;
        } else if (ch === 'C') {
          base = 'C';
          thinIndex.set(`${r},${c}`, thinCoords.length);
          thinCoords.push({ r, c });
        } else if (ch === 'S') {
          base = '.';
          start = { r, c };
        } else if (ch === 'G') {
          base = 'G';
          goal = { r, c };
        } else if (ch === 'O') {
          base = '.';
          snowballs.push(r * cols + c);
        } else if (ch === 'F') {
          base = 'F';
          fishIndex.set(`${r},${c}`, fishCoords.length);
          fishCoords.push({ r, c });
        } else if (ch === '.') {
          base = '.';
        } else {
          throw new Error(`Level ${level.id}: unknown tile '${ch}' at (${r},${c})`);
        }
        row.push(base);
      }
      cells.push(row);
    }

    if (!start) throw new Error(`Level ${level.id}: missing start 'S'`);
    if (!goal) throw new Error(`Level ${level.id}: missing goal 'G'`);

    snowballs.sort((a, b) => a - b);

    const initialState = {
      pr: start.r,
      pc: start.c,
      brokenMask: 0,
      fishMask: 0,
      snowballs,
    };

    return {
      id: level.id,
      world: level.world,
      name: level.name,
      rows,
      cols,
      cells,
      start,
      goal,
      thinIndex,
      thinCoords,
      fishIndex,
      fishCoords,
      totalFish: fishCoords.length,
      allFishMask: fishCoords.length > 0 ? ((1 << fishCoords.length) - 1) : 0,
      initialState,
    };
  }

  function cloneState(st) {
    return {
      pr: st.pr,
      pc: st.pc,
      brokenMask: st.brokenMask,
      fishMask: st.fishMask,
      snowballs: st.snowballs.slice(),
    };
  }

  function stateKey(st) {
    return `${st.pr},${st.pc}|${st.brokenMask}|${st.fishMask}|${st.snowballs.join(',')}`;
  }

  function isSolved(parsed, st) {
    return (
      st.pr === parsed.goal.r &&
      st.pc === parsed.goal.c &&
      st.fishMask === parsed.allFishMask
    );
  }

  function inBounds(parsed, r, c) {
    return r >= 0 && r < parsed.rows && c >= 0 && c < parsed.cols;
  }

  function hasSnowballAt(snowballs, idx) {
    for (let i = 0; i < snowballs.length; i++) {
      if (snowballs[i] === idx) return i;
    }
    return -1;
  }

  function isBrokenThin(parsed, brokenMask, r, c) {
    if (parsed.cells[r][c] !== 'C') return false;
    const bit = parsed.thinIndex.get(`${r},${c}`);
    return (brokenMask & (1 << bit)) !== 0;
  }

  function isPassableForPip(parsed, st, r, c) {
    if (!inBounds(parsed, r, c)) return false;
    const cell = parsed.cells[r][c];
    if (cell === '#') return false;
    if (cell === 'C' && isBrokenThin(parsed, st.brokenMask, r, c)) return false;
    if (hasSnowballAt(st.snowballs, r * parsed.cols + c) !== -1) return false;
    return true;
  }

  function isPassableForSnowball(parsed, st, r, c) {
    if (!inBounds(parsed, r, c)) return false;
    const cell = parsed.cells[r][c];
    if (cell === '#' || cell === '/' || cell === '\\' || cell === 'G') return false;
    if (cell === 'C' && isBrokenThin(parsed, st.brokenMask, r, c)) return false;
    if (hasSnowballAt(st.snowballs, r * parsed.cols + c) !== -1) return false;
    return true;
  }

  // Trace consecutive diagonal bumpers starting at (br, bc) with incoming dir.
  // Returns { ok, exitR, exitC, exitDir, bounces, loopDetected }.
  function traceBumperChain(parsed, st, br, bc, inDir) {
    const bounces = [];
    const seen = new Set();
    let r = br;
    let c = bc;
    let d = inDir;

    while (true) {
      const k = `${r},${c},${d}`;
      if (seen.has(k)) {
        return { ok: false, loopDetected: true, bounces: [] };
      }
      seen.add(k);

      const cell = parsed.cells[r][c];
      const outDir = reflectDir(cell, d);
      bounces.push({ r, c, inDir: d, outDir, bumperType: cell });

      const nr = r + DR[outDir];
      const nc = c + DC[outDir];
      if (!isPassableForPip(parsed, st, nr, nc)) {
        return { ok: false, loopDetected: false, bounces: [] };
      }

      const nextCell = parsed.cells[nr][nc];
      if (nextCell === '/' || nextCell === '\\') {
        r = nr;
        c = nc;
        d = outDir;
        continue;
      }

      return { ok: true, exitR: nr, exitC: nc, exitDir: outDir, bounces, loopDetected: false };
    }
  }

  function simulateMove(parsed, state, dir) {
    const st = cloneState(state);
    const nr0 = st.pr + DR[dir];
    const nc0 = st.pc + DC[dir];

    // Check adjacent snowball push first
    if (inBounds(parsed, nr0, nc0)) {
      const sbIdx = hasSnowballAt(st.snowballs, nr0 * parsed.cols + nc0);
      if (sbIdx !== -1) {
        let sr = nr0;
        let sc = nc0;
        let steps = 0;
        while (true) {
          const tsr = sr + DR[dir];
          const tsc = sc + DC[dir];
          if (!isPassableForSnowball(parsed, st, tsr, tsc)) break;
          sr = tsr;
          sc = tsc;
          steps++;
        }

        if (steps === 0) {
          return {
            changed: false,
            kind: 'blocked',
            nextState: st,
            path: [{ r: st.pr, c: st.pc, dir, event: 'blocked' }],
            pushedSnowball: null,
            crackedTiles: [],
            collectedFish: [],
            bounces: [],
            hitLockedGoal: false,
            loopBroken: false,
            won: false,
          };
        }

        st.snowballs[sbIdx] = sr * parsed.cols + sc;
        st.snowballs.sort((a, b) => a - b);

        return {
          changed: true,
          kind: 'push',
          nextState: st,
          path: [{ r: st.pr, c: st.pc, dir, event: 'shove' }],
          pushedSnowball: { fromR: nr0, fromC: nc0, toR: sr, toC: sc, dir, steps },
          crackedTiles: [],
          collectedFish: [],
          bounces: [],
          hitLockedGoal: false,
          loopBroken: false,
          won: isSolved(parsed, st),
        };
      }
    }

    // Normal Pip ice slide
    let r = st.pr;
    let c = st.pc;
    let d = dir;
    let moved = false;
    let hitLockedGoal = false;
    let loopBroken = false;

    const path = [{ r, c, dir: d, event: 'start' }];
    const crackedTiles = [];
    const collectedFish = [];
    const bounces = [];
    const visitedSlide = new Set();
    let guard = 0;

    while (guard++ < 256) {
      const slideKey = `${r},${c},${d},${st.brokenMask},${st.fishMask}`;
      if (visitedSlide.has(slideKey)) {
        loopBroken = true;
        break;
      }
      visitedSlide.add(slideKey);

      const nr = r + DR[d];
      const nc = c + DC[d];

      if (!isPassableForPip(parsed, st, nr, nc)) {
        break;
      }

      const nextCell = parsed.cells[nr][nc];

      // Handle diagonal bumper chain
      if (nextCell === '/' || nextCell === '\\') {
        // Note: if current cell (r,c) is thin ice, leaving it breaks it BEFORE checking bumper return
        // Build temporary state with current thin ice broken so bumper cannot loop back onto it
        const leaveState = cloneState(st);
        let brokeCurrent = false;
        let currentThinBit = -1;
        if (parsed.cells[r][c] === 'C') {
          currentThinBit = parsed.thinIndex.get(`${r},${c}`);
          if ((leaveState.brokenMask & (1 << currentThinBit)) === 0) {
            leaveState.brokenMask |= (1 << currentThinBit);
            brokeCurrent = true;
          }
        }

        const chain = traceBumperChain(parsed, leaveState, nr, nc, d);
        if (!chain.ok) {
          if (chain.loopDetected) loopBroken = true;
          break;
        }

        // Commit leaving current tile
        if (brokeCurrent) {
          st.brokenMask |= (1 << currentThinBit);
          crackedTiles.push({ r, c, pathIndex: path.length });
        }

        for (const b of chain.bounces) {
          bounces.push({ ...b, pathIndex: path.length });
          path.push({ r: b.r, c: b.c, dir: b.outDir, event: 'bounce', bumperType: b.bumperType });
        }

        r = chain.exitR;
        c = chain.exitC;
        d = chain.exitDir;
        moved = true;

        // Check fish / goal on exit cell
        const exitCell = parsed.cells[r][c];
        let ev = 'slide';
        if (exitCell === 'F') {
          const fBit = parsed.fishIndex.get(`${r},${c}`);
          if ((st.fishMask & (1 << fBit)) === 0) {
            st.fishMask |= (1 << fBit);
            collectedFish.push({ r, c, pathIndex: path.length });
            ev = 'fish';
          }
        } else if (exitCell === 'G') {
          if (st.fishMask === parsed.allFishMask) {
            path.push({ r, c, dir: d, event: 'goal' });
            st.pr = r;
            st.pc = c;
            return {
              changed: true,
              kind: 'slide',
              nextState: st,
              path,
              pushedSnowball: null,
              crackedTiles,
              collectedFish,
              bounces,
              hitLockedGoal,
              loopBroken,
              won: true,
            };
          } else {
            hitLockedGoal = true;
            ev = 'locked_goal';
          }
        }
        path.push({ r, c, dir: d, event: ev });
        continue;
      }

      // Leaving current tile (r, c): if it is intact Thin Ice, crack it into water now!
      if (parsed.cells[r][c] === 'C') {
        const tBit = parsed.thinIndex.get(`${r},${c}`);
        if ((st.brokenMask & (1 << tBit)) === 0) {
          st.brokenMask |= (1 << tBit);
          crackedTiles.push({ r, c, pathIndex: path.length });
        }
      }

      r = nr;
      c = nc;
      moved = true;

      let ev = 'slide';
      if (nextCell === 'F') {
        const fBit = parsed.fishIndex.get(`${r},${c}`);
        if ((st.fishMask & (1 << fBit)) === 0) {
          st.fishMask |= (1 << fBit);
          collectedFish.push({ r, c, pathIndex: path.length });
          ev = 'fish';
        }
      } else if (nextCell === 'G') {
        if (st.fishMask === parsed.allFishMask) {
          path.push({ r, c, dir: d, event: 'goal' });
          st.pr = r;
          st.pc = c;
          return {
            changed: true,
            kind: 'slide',
            nextState: st,
            path,
            pushedSnowball: null,
            crackedTiles,
            collectedFish,
            bounces,
            hitLockedGoal,
            loopBroken,
            won: true,
          };
        } else {
          hitLockedGoal = true;
          ev = 'locked_goal';
        }
      }

      path.push({ r, c, dir: d, event: ev });
    }

    st.pr = r;
    st.pc = c;

    if (moved) {
      path[path.length - 1].event =
        path[path.length - 1].event === 'slide' ? 'stop' : path[path.length - 1].event;
    }

    return {
      changed: moved,
      kind: moved ? 'slide' : 'blocked',
      nextState: st,
      path,
      pushedSnowball: null,
      crackedTiles,
      collectedFish,
      bounces,
      hitLockedGoal,
      loopBroken,
      won: isSolved(parsed, st),
    };
  }

  // Exact Breadth-First Search solver from any state
  function solveFromState(parsed, startState, maxStates = 60000) {
    if (isSolved(parsed, startState)) {
      return { solvable: true, par: 0, moves: [], firstDir: null, visited: 1, loopDetected: false };
    }

    const startKey = stateKey(startState);
    const visited = new Set([startKey]);
    // Queue stores lightweight nodes: { state, parentIdx, dir, depth }
    const queue = [{ state: cloneState(startState), parentIdx: -1, dir: -1, depth: 0 }];
    let head = 0;
    let loopDetected = false;

    while (head < queue.length) {
      const node = queue[head];
      const curIdx = head;
      head++;

      if (visited.size > maxStates) {
        return {
          solvable: false,
          reason: `exceeded ${maxStates} states`,
          visited: visited.size,
          loopDetected,
        };
      }

      for (let d = 0; d < 4; d++) {
        const res = simulateMove(parsed, node.state, d);
        if (res.loopBroken) loopDetected = true;
        if (!res.changed) continue;

        if (res.won) {
          const moves = [d];
          let p = curIdx;
          while (p > 0) {
            moves.push(queue[p].dir);
            p = queue[p].parentIdx;
          }
          moves.reverse();
          return {
            solvable: true,
            par: moves.length,
            moves,
            firstDir: moves[0],
            visited: visited.size,
            loopDetected,
          };
        }

        const k = stateKey(res.nextState);
        if (!visited.has(k)) {
          visited.add(k);
          queue.push({
            state: res.nextState,
            parentIdx: curIdx,
            dir: d,
            depth: node.depth + 1,
          });
        }
      }
    }

    return {
      solvable: false,
      reason: 'no solution',
      visited: visited.size,
      loopDetected,
    };
  }

  function solveLevel(level, maxStates = 60000) {
    const parsed = parseLevel(level);
    return solveFromState(parsed, parsed.initialState, maxStates);
  }

  const FrostyEngine = {
    DIRS,
    DR,
    DC,
    DIR_NAMES,
    reflectDir,
    parseLevel,
    cloneState,
    stateKey,
    isSolved,
    simulateMove,
    solveFromState,
    solveLevel,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FrostyEngine;
  }
  root.FrostyEngine = FrostyEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
