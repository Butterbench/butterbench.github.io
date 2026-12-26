// Bloom Beam — Pure Optics Raytracer & Exact BFS Solver
// Zero dependencies, works identically in browser (window.BloomEngine) and Node.js (CommonJS/ESM).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BloomEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Directions: 0=N, 1=E, 2=S, 3=W
  const DR = [-1, 0, 1, 0];
  const DC = [0, 1, 0, -1];

  // Reflection maps for rot=0 ('/') and rot=1 ('\')
  // Moving N(0) hits '/' -> E(1); E(1) -> N(0); S(2) -> W(3); W(3) -> S(2)
  const REFLECT_SLASH = [1, 0, 3, 2];
  // Moving N(0) hits '\' -> W(3); W(3) -> N(0); S(2) -> E(1); E(1) -> S(2)
  const REFLECT_BACKSLASH = [3, 2, 1, 0];

  // Color bitmask (RYB intuitive kids color mixing; 0 = warm pure Sunlight)
  const COLORS = {
    SUN: 0,
    YELLOW: 1,
    RED: 2,
    ORANGE: 3, // YELLOW | RED
    BLUE: 4,
    GREEN: 5,  // YELLOW | BLUE
    PURPLE: 6, // RED | BLUE
    RAINBOW: 7,
  };

  const COLOR_HEX = {
    0: { core: '#FFFDF0', glow: '#FFD447', name: 'Sunlight' },
    1: { core: '#FFF9B8', glow: '#F7C91B', name: 'Yellow' },
    2: { core: '#FFD0D6', glow: '#FF4F6B', name: 'Red' },
    3: { core: '#FFE0B8', glow: '#FF8A24', name: 'Orange' },
    4: { core: '#CBE8FF', glow: '#3699FF', name: 'Blue' },
    5: { core: '#C8FAD4', glow: '#32CC65', name: 'Green' },
    6: { core: '#EBD1FF', glow: '#A454FF', name: 'Purple' },
    7: { core: '#FFFFFF', glow: '#FFE38F', name: 'Rainbow' },
  };

  function reflect(dir, rot) {
    return rot === 0 ? REFLECT_SLASH[dir] : REFLECT_BACKSLASH[dir];
  }

  function cloneLevelState(level) {
    const rotMap = new Map();
    for (const t of level.tiles) {
      if (t.type === 'mirror' || t.type === 'splitter') {
        rotMap.set(`${t.r},${t.c}`, t.rot ? 1 : 0);
      }
    }
    return rotMap;
  }

  function buildTileLookup(level, rotOverrides) {
    const grid = new Map();
    for (const t of level.tiles) {
      const key = `${t.r},${t.c}`;
      const rot = rotOverrides && rotOverrides.has(key) ? rotOverrides.get(key) : (t.rot || 0);
      grid.set(key, { ...t, rot });
    }
    return grid;
  }

  function propagateOnce(level, grid, openChannels) {
    const { rows, cols } = level;
    const segments = [];
    const flowerHits = new Map(); // key -> { hit: bool, color: number }
    const hitBells = new Set();

    // Visited beam states: `${r},${c},${dir},${color}` to guarantee termination on loops
    const visited = new Set();
    const queue = [];

    for (const t of grid.values()) {
      if (t.type === 'sun') {
        const color = t.color || 0;
        const dir = t.dir;
        const nr = t.r + DR[dir];
        const nc = t.c + DC[dir];
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          segments.push({ r1: t.r, c1: t.c, r2: nr, c2: nc, dir, color, fromSun: true });
          queue.push({ r: nr, c: nc, dir, color });
        }
      }
    }

    let head = 0;
    while (head < queue.length) {
      const { r, c, dir, color } = queue[head++];
      const stateKey = `${r},${c},${dir},${color}`;
      if (visited.has(stateKey)) continue;
      visited.add(stateKey);

      const tile = grid.get(`${r},${c}`);
      let outDirs = [dir];
      let outColor = color;

      if (tile) {
        if (tile.type === 'rock' || tile.type === 'sun') {
          outDirs = [];
        } else if (tile.type === 'cloud') {
          if (!openChannels.has(tile.channel || 1)) {
            outDirs = [];
          }
        } else if (tile.type === 'mirror') {
          outDirs = [reflect(dir, tile.rot)];
        } else if (tile.type === 'splitter') {
          outDirs = [dir, reflect(dir, tile.rot)];
        } else if (tile.type === 'filter') {
          outColor = color | (tile.color || 0);
        } else if (tile.type === 'flower') {
          const fk = `${r},${c}`;
          const prev = flowerHits.get(fk) || { hit: false, color: 0 };
          flowerHits.set(fk, { hit: true, color: prev.color | color });
        } else if (tile.type === 'bell') {
          hitBells.add(tile.channel || 1);
        }
      }

      for (const nd of outDirs) {
        const nr = r + DR[nd];
        const nc = c + DC[nd];
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          segments.push({ r1: r, c1: c, r2: nr, c2: nc, dir: nd, color: outColor });
          queue.push({ r: nr, c: nc, dir: nd, color: outColor });
        } else {
          // Extend slightly to board edge visually
          segments.push({
            r1: r,
            c1: c,
            r2: r + DR[nd] * 0.55,
            c2: c + DC[nd] * 0.55,
            dir: nd,
            color: outColor,
            edge: true,
          });
        }
      }
    }

    return { segments, flowerHits, hitBells };
  }

  /**
   * Trace all sunbeams to fixed-point (handles Sun-Bells dissolving Rainclouds).
   */
  function traceLevel(level, rotOverrides) {
    const grid = buildTileLookup(level, rotOverrides);
    const openChannels = new Set();
    let result = null;

    // Monotone fixed-point iteration: active bells only grow, max <= 4 passes
    for (let pass = 0; pass < 5; pass++) {
      result = propagateOnce(level, grid, openChannels);
      let added = false;
      for (const ch of result.hitBells) {
        if (!openChannels.has(ch)) {
          openChannels.add(ch);
          added = true;
        }
      }
      if (!added) break;
    }

    const flowers = [];
    let bloomedCount = 0;
    for (const t of grid.values()) {
      if (t.type === 'flower') {
        const fk = `${t.r},${t.c}`;
        const hitInfo = result.flowerHits.get(fk) || { hit: false, color: 0 };
        const need = t.need || 0;
        const bloomed = hitInfo.hit && (need === 0 || hitInfo.color === need);
        const wrongColor = hitInfo.hit && need !== 0 && hitInfo.color !== need;
        if (bloomed) bloomedCount++;
        flowers.push({
          key: fk,
          r: t.r,
          c: t.c,
          need,
          hit: hitInfo.hit,
          received: hitInfo.color,
          bloomed,
          wrongColor,
        });
      }
    }

    const solved = flowers.length > 0 && bloomedCount === flowers.length;
    return {
      segments: result.segments,
      flowers,
      bloomedCount,
      totalFlowers: flowers.length,
      openChannels,
      hitBells: result.hitBells,
      solved,
    };
  }

  /**
   * Exact BFS shortest-path solver over all rotatable tiles (mirrors & splitters).
   * Guarantees minimum taps to solve from the given state (or initial level state).
   */
  function solveLevel(level, startRotOverrides) {
    const rotatables = level.tiles
      .filter((t) => (t.type === 'mirror' || t.type === 'splitter') && !t.locked)
      .map((t) => ({ key: `${t.r},${t.c}`, r: t.r, c: t.c, initRot: t.rot ? 1 : 0 }));

    const n = rotatables.length;
    if (n > 18) {
      return { solvable: false, reason: 'too-many-rotatables', par: -1, flips: [] };
    }

    let startMask = 0;
    for (let i = 0; i < n; i++) {
      const k = rotatables[i].key;
      const bit =
        startRotOverrides && startRotOverrides.has(k)
          ? startRotOverrides.get(k) & 1
          : rotatables[i].initRot & 1;
      if (bit) startMask |= 1 << i;
    }

    function maskToOverrides(mask) {
      const map = new Map();
      for (let i = 0; i < n; i++) {
        map.set(rotatables[i].key, (mask >> i) & 1);
      }
      return map;
    }

    if (traceLevel(level, maskToOverrides(startMask)).solved) {
      return { solvable: true, par: 0, flips: [], hintTile: null };
    }

    const visited = new Uint8Array(1 << n);
    const parent = new Int32Array(1 << n);
    const moveIdx = new Int8Array(1 << n);
    const queue = new Int32Array(1 << n);

    let qHead = 0;
    let qTail = 0;
    visited[startMask] = 1;
    parent[startMask] = -1;
    moveIdx[startMask] = -1;
    queue[qTail++] = startMask;

    while (qHead < qTail) {
      const cur = queue[qHead++];
      for (let i = 0; i < n; i++) {
        const next = cur ^ (1 << i);
        if (visited[next]) continue;
        visited[next] = 1;
        parent[next] = cur;
        moveIdx[next] = i;

        if (traceLevel(level, maskToOverrides(next)).solved) {
          const flips = [];
          let node = next;
          while (parent[node] !== -1) {
            const idx = moveIdx[node];
            flips.push(rotatables[idx]);
            node = parent[node];
          }
          flips.reverse();
          return {
            solvable: true,
            par: flips.length,
            flips,
            hintTile: flips[0] || null,
          };
        }
        queue[qTail++] = next;
      }
    }

    return { solvable: false, par: -1, flips: [], hintTile: null };
  }

  return {
    DR,
    DC,
    COLORS,
    COLOR_HEX,
    reflect,
    cloneLevelState,
    traceLevel,
    solveLevel,
  };
});
