// Quillwander — Pure Puzzle Engine & Exact Backtracking Solver
// Zero dependencies. Works identically in browser (window.AcornEngine) and Node.js (module.exports).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AcornEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DIRS = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];
  const DIR_NAMES = ['U', 'R', 'D', 'L'];

  function parseLevel(level) {
    const grid = level.grid;
    if (!Array.isArray(grid) || grid.length === 0) {
      throw new Error(`Level ${level.id}: empty grid`);
    }
    const rows = grid.length;
    const cols = grid[0].length;
    const size = rows * cols;

    const tiles = new Array(size);
    const reqVisits = new Uint8Array(size);
    const numAt = new Uint8Array(size);
    const burrowPartner = new Int16Array(size).fill(-1);
    const burrowType = new Array(size).fill(null);

    let startIdx = -1;
    let goalIdx = -1;
    let maxNum = 0;
    const numPositions = new Map();
    const burrowsByType = { A: [], B: [] };
    let totalRequiredVisits = 0;
    let openTileCount = 0;
    let twinCount = 0;

    for (let r = 0; r < rows; r++) {
      if (grid[r].length !== cols) {
        throw new Error(`Level ${level.id}: ragged row ${r}`);
      }
      for (let c = 0; c < cols; c++) {
        const ch = grid[r][c];
        const idx = r * cols + c;
        tiles[idx] = ch;

        if (ch === '#') {
          reqVisits[idx] = 0;
          continue;
        }

        openTileCount++;

        if (ch === 'S') {
          if (startIdx !== -1) throw new Error(`Level ${level.id}: multiple S tiles`);
          startIdx = idx;
          reqVisits[idx] = 1;
        } else if (ch === 'G') {
          if (goalIdx !== -1) throw new Error(`Level ${level.id}: multiple G tiles`);
          goalIdx = idx;
          reqVisits[idx] = 1;
        } else if (ch === '.') {
          reqVisits[idx] = 1;
        } else if (ch === 'D') {
          reqVisits[idx] = 2;
          twinCount++;
        } else if (ch >= '1' && ch <= '9') {
          const n = ch.charCodeAt(0) - 48;
          if (numPositions.has(n)) {
            throw new Error(`Level ${level.id}: duplicate stepping number ${n}`);
          }
          numPositions.set(n, idx);
          numAt[idx] = n;
          if (n > maxNum) maxNum = n;
          reqVisits[idx] = 1;
        } else if (ch === 'A' || ch === 'B') {
          burrowsByType[ch].push(idx);
          burrowType[idx] = ch;
          reqVisits[idx] = 1;
        } else {
          throw new Error(`Level ${level.id}: unknown tile '${ch}' at (${r},${c})`);
        }

        totalRequiredVisits += reqVisits[idx];
      }
    }

    if (startIdx === -1) throw new Error(`Level ${level.id}: missing S`);
    if (goalIdx === -1) throw new Error(`Level ${level.id}: missing G`);

    for (let n = 1; n <= maxNum; n++) {
      if (!numPositions.has(n)) {
        throw new Error(`Level ${level.id}: missing stepping number ${n} (max=${maxNum})`);
      }
    }

    let burrowPairCount = 0;
    for (const type of ['A', 'B']) {
      const pair = burrowsByType[type];
      if (pair.length === 0) continue;
      if (pair.length !== 2) {
        throw new Error(`Level ${level.id}: burrow '${type}' must appear exactly 2 times (found ${pair.length})`);
      }
      burrowPartner[pair[0]] = pair[1];
      burrowPartner[pair[1]] = pair[0];
      burrowPairCount++;
    }

    // Precompute orthogonal open neighbors
    const neighbors = new Array(size);
    for (let idx = 0; idx < size; idx++) {
      const list = [];
      if (reqVisits[idx] > 0) {
        const r = (idx / cols) | 0;
        const c = idx % cols;
        for (let d = 0; d < 4; d++) {
          const nr = r + DR[d];
          const nc = c + DC[d];
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const nIdx = nr * cols + nc;
            if (reqVisits[nIdx] > 0) list.push(nIdx);
          }
        }
      }
      neighbors[idx] = list;
    }

    const visits = new Uint8Array(size);
    visits[startIdx] = 1;

    const sr = (startIdx / cols) | 0;
    const sc = startIdx % cols;
    const gr = (goalIdx / cols) | 0;
    const gc = goalIdx % cols;

    const initialState = {
      trail: [{ r: sr, c: sc, idx: startIdx, viaBurrow: false }],
      visits,
      visitedTotal: 1,
      nextNum: 1,
      stepSizes: [],
    };

    return {
      id: level.id,
      world: level.world,
      name: level.name,
      rows,
      cols,
      size,
      tiles,
      reqVisits,
      numAt,
      maxNum,
      numPositions,
      burrowPartner,
      burrowType,
      burrowsByType,
      burrowPairCount,
      twinCount,
      openTileCount,
      totalRequiredVisits,
      startIdx,
      goalIdx,
      startPos: { r: sr, c: sc, idx: startIdx },
      goalPos: { r: gr, c: gc, idx: goalIdx },
      neighbors,
      initialState,
    };
  }

  function cloneState(state) {
    return {
      trail: state.trail.map((n) => ({
        r: n.r,
        c: n.c,
        idx: n.idx,
        viaBurrow: !!n.viaBurrow,
      })),
      visits: new Uint8Array(state.visits),
      visitedTotal: state.visitedTotal,
      nextNum: state.nextNum,
      stepSizes: state.stepSizes.slice(),
    };
  }

  function isSolved(parsed, state) {
    if (state.visitedTotal !== parsed.totalRequiredVisits) return false;
    if (state.nextNum <= parsed.maxNum) return false;
    const head = state.trail[state.trail.length - 1];
    return head.idx === parsed.goalIdx;
  }

  function canStepTo(parsed, state, tr, tc) {
    if (tr < 0 || tr >= parsed.rows || tc < 0 || tc >= parsed.cols) {
      return { ok: false, reason: 'out-of-bounds' };
    }
    const targetIdx = tr * parsed.cols + tc;
    if (parsed.reqVisits[targetIdx] === 0) {
      return { ok: false, reason: 'blocked' };
    }

    const trail = state.trail;
    const head = trail[trail.length - 1];
    if (targetIdx === head.idx) {
      return { ok: false, reason: 'same-tile' };
    }

    // Check backtrack to immediate previous tile (or paired burrow entrance)
    if (trail.length >= 2) {
      const prev = trail[trail.length - 2];
      if (targetIdx === prev.idx) {
        return {
          ok: true,
          kind: head.viaBurrow ? 'backtrack-burrow' : 'backtrack',
          targetIdx,
        };
      }
    }

    // Forward move must be orthogonally adjacent
    const dist = Math.abs(tr - head.r) + Math.abs(tc - head.c);
    if (dist !== 1) {
      return { ok: false, reason: 'not-adjacent' };
    }

    if (state.visits[targetIdx] >= parsed.reqVisits[targetIdx]) {
      return { ok: false, reason: 'already-visited', targetIdx };
    }

    const num = parsed.numAt[targetIdx];
    if (num > 0 && num !== state.nextNum) {
      return {
        ok: false,
        reason: 'wrong-number',
        targetIdx,
        expectedNum: state.nextNum,
        actualNum: num,
      };
    }

    if (targetIdx === parsed.goalIdx) {
      if (state.visitedTotal + 1 !== parsed.totalRequiredVisits || state.nextNum <= parsed.maxNum) {
        return { ok: false, reason: 'goal-locked', targetIdx };
      }
      return { ok: true, kind: 'step', targetIdx };
    }

    const partnerIdx = parsed.burrowPartner[targetIdx];
    if (partnerIdx >= 0) {
      if (state.visits[partnerIdx] >= parsed.reqVisits[partnerIdx]) {
        return { ok: false, reason: 'already-visited', targetIdx };
      }
      return { ok: true, kind: 'burrow', targetIdx, partnerIdx };
    }

    return { ok: true, kind: 'step', targetIdx };
  }

  function undoStep(parsed, state) {
    if (state.stepSizes.length === 0 || state.trail.length <= 1) {
      return { changed: false, nextState: state, popped: [] };
    }
    const next = cloneState(state);
    const count = next.stepSizes.pop();
    const popped = [];
    for (let i = 0; i < count && next.trail.length > 1; i++) {
      const node = next.trail.pop();
      popped.push(node);
      next.visits[node.idx]--;
      next.visitedTotal--;
      const num = parsed.numAt[node.idx];
      if (num > 0 && num === next.nextNum - 1) {
        next.nextNum--;
      }
    }
    return { changed: popped.length > 0, nextState: next, popped };
  }

  function applyStep(parsed, state, tr, tc) {
    const check = canStepTo(parsed, state, tr, tc);
    if (!check.ok) {
      return {
        changed: false,
        kind: 'blocked',
        reason: check.reason,
        expectedNum: check.expectedNum || null,
        targetIdx: check.targetIdx ?? -1,
        nextState: state,
        solved: false,
      };
    }

    if (check.kind === 'backtrack' || check.kind === 'backtrack-burrow') {
      const u = undoStep(parsed, state);
      return {
        changed: u.changed,
        kind: check.kind,
        nextState: u.nextState,
        popped: u.popped,
        solved: false,
      };
    }

    const next = cloneState(state);
    const targetIdx = check.targetIdx;

    if (check.kind === 'burrow') {
      const partnerIdx = check.partnerIdx;
      const pr = (partnerIdx / parsed.cols) | 0;
      const pc = partnerIdx % parsed.cols;

      next.visits[targetIdx]++;
      next.visits[partnerIdx]++;
      next.visitedTotal += 2;
      next.trail.push({ r: tr, c: tc, idx: targetIdx, viaBurrow: false });
      next.trail.push({ r: pr, c: pc, idx: partnerIdx, viaBurrow: true });
      next.stepSizes.push(2);

      return {
        changed: true,
        kind: 'burrow',
        nextState: next,
        enteredIdx: targetIdx,
        exitedIdx: partnerIdx,
        burrowType: parsed.burrowType[targetIdx],
        collectedNum: 0,
        twinRemaining: -1,
        solved: isSolved(parsed, next),
      };
    }

    // Normal orthogonal step
    next.visits[targetIdx]++;
    next.visitedTotal++;
    next.trail.push({ r: tr, c: tc, idx: targetIdx, viaBurrow: false });
    next.stepSizes.push(1);

    let collectedNum = 0;
    const num = parsed.numAt[targetIdx];
    if (num > 0 && num === next.nextNum) {
      collectedNum = num;
      next.nextNum++;
    }

    const isTwin = parsed.tiles[targetIdx] === 'D';
    const twinRemaining = isTwin ? parsed.reqVisits[targetIdx] - next.visits[targetIdx] : -1;

    return {
      changed: true,
      kind: 'step',
      nextState: next,
      enteredIdx: targetIdx,
      exitedIdx: targetIdx,
      collectedNum,
      twinRemaining,
      solved: isSolved(parsed, next),
    };
  }

  function applyDirection(parsed, state, dir) {
    const head = state.trail[state.trail.length - 1];
    return applyStep(parsed, state, head.r + DR[dir], head.c + DC[dir]);
  }

  // Exact backtracking DFS solver with connectivity + degree/forced-move pruning + Warnsdorff ordering.
  function solveFromState(parsed, startState, maxNodes = 40000) {
    const size = parsed.size;
    const reqVisits = parsed.reqVisits;
    const neighbors = parsed.neighbors;
    const burrowPartner = parsed.burrowPartner;
    const numAt = parsed.numAt;
    const goalIdx = parsed.goalIdx;
    const maxNum = parsed.maxNum;
    const totalReq = parsed.totalRequiredVisits;

    if (isSolved(parsed, startState)) {
      return { solvable: true, steps: [], nextCell: null, nodes: 1 };
    }

    const rem = new Uint8Array(size);
    let remTotal = 0;
    for (let i = 0; i < size; i++) {
      const r = reqVisits[i] - startState.visits[i];
      rem[i] = r;
      remTotal += r;
    }

    const startHead = startState.trail[startState.trail.length - 1].idx;
    const startPrev = startState.trail.length >= 2
      ? startState.trail[startState.trail.length - 2].idx
      : -1;

    // Reusable BFS scratch arrays for connectivity check
    const seen = new Uint8Array(size);
    const bfsQueue = new Int16Array(size);
    let seenEpoch = 0;

    let nodes = 0;
    let hitLimit = false;
    const solutionSteps = [];

    function checkPruneAndForced(head, prevIdx, nextNum, remLeft) {
      if (remLeft === 0) return -2; // solved check handled before

      // 1) Connectivity BFS from head through cells with rem > 0 (+ burrow pair edges)
      seenEpoch++;
      if (seenEpoch >= 250) {
        seen.fill(0);
        seenEpoch = 1;
      }
      const mark = seenEpoch;
      let qh = 0;
      let qt = 0;
      seen[head] = mark;
      bfsQueue[qt++] = head;

      let reachableRemCells = 0;
      let totalRemCells = 0;
      for (let i = 0; i < size; i++) {
        if (rem[i] > 0) totalRemCells++;
      }

      while (qh < qt) {
        const u = bfsQueue[qh++];
        const nbs = neighbors[u];
        for (let i = 0; i < nbs.length; i++) {
          const v = nbs[i];
          if (seen[v] !== mark && rem[v] > 0) {
            seen[v] = mark;
            reachableRemCells++;
            bfsQueue[qt++] = v;
            const bp = burrowPartner[v];
            if (bp >= 0 && seen[bp] !== mark && rem[bp] > 0) {
              seen[bp] = mark;
              reachableRemCells++;
              bfsQueue[qt++] = bp;
            }
          }
        }
      }

      if (rem[head] > 0) reachableRemCells++;
      if (reachableRemCells < totalRemCells) {
        return -1; // Disconnected remaining tiles -> impossible
      }

      // 2) Degree & forced-move check for every non-goal, non-burrow cell with rem > 0
      const headHasRem = rem[head] > 0;
      const headNbs = neighbors[head];
      let forcedTarget = -2; // -2 = none, >=0 = forced cell idx, -1 = impossible

      for (let u = 0; u < size; u++) {
        if (rem[u] === 0 || u === head) continue;

        const isGoal = u === goalIdx;
        const isBurrow = burrowPartner[u] >= 0;
        const nbs = neighbors[u];

        let degRem = 0;
        let adjToHead = false;
        for (let i = 0; i < nbs.length; i++) {
          const v = nbs[i];
          if (v === head) adjToHead = true;
          if (rem[v] > 0) degRem++;
        }

        if (isGoal) {
          // Goal needs at least 1 neighbor in {head} U {v : rem[v] > 0}
          if (degRem === 0 && !adjToHead) return -1;
          continue;
        }

        if (isBurrow) {
          // Burrow end needs at least 1 neighbor in {head} U {v : rem[v] > 0}
          // (either entered from a neighbor or exited to a neighbor)
          if (degRem === 0 && !adjToHead) return -1;
          continue;
        }

        // Regular, numbered, or twin cell u (not head, not goal, not burrow)
        if (headHasRem) {
          // head is already counted inside degRem; u must have >= 2 distinct neighbors in rem>0
          if (degRem < 2) return -1;
        } else {
          if (!adjToHead) {
            if (degRem < 2) return -1;
          } else {
            if (degRem === 0) return -1;
            if (degRem === 1) {
              // Stepping away from head would strand u with only 1 neighbor -> u is FORCED now!
              // Also check if u is even legal to enter right now (not prevIdx, right number)
              if (u === prevIdx) return -1;
              const num = numAt[u];
              if (num > 0 && num !== nextNum) return -1;
              if (forcedTarget !== -2) return -1; // Two distinct forced cells -> impossible!
              forcedTarget = u;
            }
          }
        }
      }

      return forcedTarget;
    }

    function dfs(head, prevIdx, nextNum, remLeft) {
      nodes++;
      if (nodes > maxNodes) {
        hitLimit = true;
        return false;
      }

      if (remLeft === 0) {
        return head === goalIdx && nextNum > maxNum;
      }

      // Fast shortcut when only 1 visit remains: MUST step directly to goalIdx
      if (remLeft === 1) {
        if (nextNum <= maxNum) return false;
        const nbs = neighbors[head];
        for (let i = 0; i < nbs.length; i++) {
          if (nbs[i] === goalIdx && goalIdx !== prevIdx && rem[goalIdx] === 1) {
            solutionSteps.push({
              r: (goalIdx / parsed.cols) | 0,
              c: goalIdx % parsed.cols,
              idx: goalIdx,
              isBurrow: false,
              exitIdx: goalIdx,
            });
            return true;
          }
        }
        return false;
      }

      const forced = checkPruneAndForced(head, prevIdx, nextNum, remLeft);
      if (forced === -1) return false;

      // Gather legal next moves from head
      const nbs = neighbors[head];
      const cands = [];

      for (let i = 0; i < nbs.length; i++) {
        const nxt = nbs[i];
        if (forced >= 0 && nxt !== forced) continue;
        if (nxt === prevIdx) continue; // immediate reversal is backtrack, not forward move
        if (rem[nxt] === 0) continue;
        if (nxt === goalIdx) continue; // remLeft > 1 so goal is locked

        const num = numAt[nxt];
        if (num > 0 && num !== nextNum) continue;

        const bp = burrowPartner[nxt];
        if (bp >= 0 && rem[bp] === 0) continue;

        // Warnsdorff score: prefer tiles with lower remaining degree (fewer exits)
        const exitNode = bp >= 0 ? bp : nxt;
        const enbs = neighbors[exitNode];
        let score = 0;
        for (let j = 0; j < enbs.length; j++) {
          if (rem[enbs[j]] > 0) score++;
        }
        // Slight preference for matching the next numbered stone when adjacent
        if (num > 0 && num === nextNum) score -= 2;
        cands.push({ nxt, bp, score });
      }

      if (cands.length === 0) return false;
      if (cands.length > 1) {
        cands.sort((a, b) => a.score - b.score);
      }

      for (let i = 0; i < cands.length; i++) {
        const { nxt, bp } = cands[i];
        if (bp >= 0) {
          // Atomic burrow jump: enter nxt, emerge at bp
          rem[nxt]--;
          rem[bp]--;
          solutionSteps.push({
            r: (nxt / parsed.cols) | 0,
            c: nxt % parsed.cols,
            idx: nxt,
            isBurrow: true,
            exitIdx: bp,
          });
          if (dfs(bp, nxt, nextNum, remLeft - 2)) return true;
          solutionSteps.pop();
          rem[bp]++;
          rem[nxt]++;
        } else {
          rem[nxt]--;
          const num = numAt[nxt];
          const newNextNum = num > 0 && num === nextNum ? nextNum + 1 : nextNum;
          solutionSteps.push({
            r: (nxt / parsed.cols) | 0,
            c: nxt % parsed.cols,
            idx: nxt,
            isBurrow: false,
            exitIdx: nxt,
          });
          if (dfs(nxt, head, newNextNum, remLeft - 1)) return true;
          solutionSteps.pop();
          rem[nxt]++;
        }
        if (hitLimit) return false;
      }

      return false;
    }

    const ok = dfs(startHead, startPrev, startState.nextNum, remTotal);
    if (!ok) {
      return {
        solvable: false,
        steps: null,
        nextCell: null,
        nodes,
        reason: hitLimit ? 'node-limit' : 'no-solution',
      };
    }

    return {
      solvable: true,
      steps: solutionSteps,
      nextCell: solutionSteps.length > 0 ? solutionSteps[0] : null,
      nodes,
    };
  }

  function findLastSolvablePrefix(parsed, state, maxNodes = 12000) {
    let cur = state;
    let undoCount = 0;
    while (cur.stepSizes.length > 0) {
      const u = undoStep(parsed, cur);
      if (!u.changed) break;
      cur = u.nextState;
      undoCount++;
      const sol = solveFromState(parsed, cur, maxNodes);
      if (sol.solvable) {
        const head = cur.trail[cur.trail.length - 1];
        return {
          found: true,
          undoCount,
          branchCell: { r: head.r, c: head.c, idx: head.idx },
          nextCell: sol.nextCell,
        };
      }
    }
    return { found: false, undoCount, branchCell: null, nextCell: null };
  }

  function solveLevel(level, maxNodes = 40000) {
    const parsed = parseLevel(level);
    return solveFromState(parsed, parsed.initialState, maxNodes);
  }

  return {
    DIRS,
    DR,
    DC,
    DIR_NAMES,
    parseLevel,
    cloneState,
    isSolved,
    canStepTo,
    applyStep,
    applyDirection,
    undoStep,
    solveFromState,
    findLastSolvablePrefix,
    solveLevel,
  };
});
