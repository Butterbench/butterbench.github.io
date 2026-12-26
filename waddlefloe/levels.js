// Waddlefloe — 5 Worlds, 30 Levels (BFS-Solver-Verified)
// Legend:
//   '#' Wall / Snow-Pine / Rock
//   '.' Smooth Ice
//   'S' Pip Start
//   'G' Cozy Igloo (Goal)
//   'C' Thin / Cracked Ice (breaks into water when Pip leaves)
//   'O' Pushable Snowball
//   '/' Diagonal Ice Bumper (UP<->RIGHT, DOWN<->LEFT)
//   '\' Diagonal Ice Bumper (UP<->LEFT, DOWN<->RIGHT)
//   'F' Golden Fish Treat (collect all before entering Igloo)

(function (root) {
  'use strict';

  const WORLDS = [
    {
      id: 1,
      name: 'Sunny Pond',
      bgTop: '#eaf7ff',
      bgBot: '#cfe9fb',
      iceA: '#f5fbff',
      iceB: '#e6f4fd',
      frame: '#7bb5da',
      accent: '#2c8fd6',
    },
    {
      id: 2,
      name: 'Thin Ice',
      bgTop: '#e3fafc',
      bgBot: '#c2ebf2',
      iceA: '#f2fcfe',
      iceB: '#dff6fa',
      frame: '#56aebf',
      accent: '#158fa8',
    },
    {
      id: 3,
      name: 'Snowball Push',
      bgTop: '#edf2ff',
      bgBot: '#d3e0fc',
      iceA: '#f5f8ff',
      iceB: '#e5edfe',
      frame: '#6f8fd6',
      accent: '#3b64c9',
    },
    {
      id: 4,
      name: 'Bouncy Bumpers',
      bgTop: '#eff0ff',
      bgBot: '#dad8fc',
      iceA: '#f6f6ff',
      iceB: '#e9e7fe',
      frame: '#857bd4',
      accent: '#6348c7',
    },
    {
      id: 5,
      name: 'Master Glacier',
      bgTop: '#e3f9f2',
      bgBot: '#c7e3f7',
      iceA: '#f2fcf9',
      iceB: '#dff4ef',
      frame: '#499d99',
      accent: '#1d7e79',
    },
  ];

  const LEVELS = [
    // ================= WORLD 1: SUNNY POND (L01-L06) =================
    {
      id: 1,
      world: 1,
      name: 'First Slide',
      grid: [
        '######',
        '#....#',
        '#S..G#',
        '#....#',
        '######',
      ],
    },
    {
      id: 2,
      world: 1,
      name: 'Pine Stop',
      grid: [
        '######',
        '#S...#',
        '##...#',
        '#...G#',
        '######',
      ],
    },
    {
      id: 3,
      world: 1,
      name: 'Corner Drift',
      grid: [
        '######',
        '#S...#',
        '###..#',
        '#.G..#',
        '#...##',
        '######',
      ],
    },
    {
      id: 4,
      world: 1,
      name: 'Frozen Spiral',
      grid: [
        '#######',
        '#S....#',
        '####..#',
        '#..G..#',
        '#.#...#',
        '#....##',
        '#######',
      ],
    },
    {
      id: 5,
      world: 1,
      name: 'Zigzag Creek',
      grid: [
        '#######',
        '#S....#',
        '##.##.#',
        '#...G.#',
        '#.#.#.#',
        '#.....#',
        '#######',
      ],
    },
    {
      id: 6,
      world: 1,
      name: 'Pond Finale',
      grid: [
        '#######',
        '#S...##',
        '#..#..#',
        '##.G#.#',
        '#.....#',
        '#.#...#',
        '#######',
      ],
    },

    // ================= WORLD 2: THIN ICE (L07-L12) =================
    {
      id: 7,
      world: 2,
      name: 'Crack Behind',
      grid: [
        '######',
        '#SC..#',
        '##.G.#',
        '#....#',
        '######',
      ],
    },
    {
      id: 8,
      world: 2,
      name: 'Ice Stepping',
      grid: [
        '########',
        '#S.C...#',
        '##..#..#',
        '#..C..##',
        '#...#G.#',
        '#..#...#',
        '########',
      ],
    },
    {
      id: 9,
      world: 2,
      name: 'One-Way Bridge',
      grid: [
        '########',
        '#S..C..#',
        '##.##..#',
        '#..C...#',
        '#.#G#..#',
        '#.#....#',
        '########',
      ],
    },
    {
      id: 10,
      world: 2,
      name: 'Water Stopper',
      grid: [
        '######',
        '#S...#',
        '#..C.#',
        '#.G.##',
        '#....#',
        '######',
      ],
    },
    {
      id: 11,
      world: 2,
      name: 'Shatter Step',
      grid: [
        '#######',
        '#S.C..#',
        '##....#',
        '#..C..#',
        '#.G.#.#',
        '#.....#',
        '#######',
      ],
    },
    {
      id: 12,
      world: 2,
      name: 'Frost Crossing',
      grid: [
        '#######',
        '#S.C..#',
        '##.##.#',
        '#..C..#',
        '#.##G.#',
        '#.....#',
        '#######',
      ],
    },

    // ================= WORLD 3: SNOWBALL PUSH (L13-L18) =================
    {
      id: 13,
      world: 3,
      name: 'Snow Shove',
      grid: [
        '######',
        '#SO..#',
        '##...#',
        '#..G.#',
        '#....#',
        '######',
      ],
    },
    {
      id: 14,
      world: 3,
      name: 'Rolling Stop',
      grid: [
        '#######',
        '#S.O..#',
        '###...#',
        '#...G.#',
        '#.....#',
        '#######',
      ],
    },
    {
      id: 15,
      world: 3,
      name: 'Avalanche Lane',
      grid: [
        '########',
        '#S.O...#',
        '##...#.#',
        '#..O...#',
        '#.#.#G.#',
        '#......#',
        '########',
      ],
    },
    {
      id: 16,
      world: 3,
      name: 'Twin Flurries',
      grid: [
        '########',
        '#S..O..#',
        '###..#.#',
        '#..O...#',
        '#.G.#..#',
        '#.....##',
        '########',
      ],
    },
    {
      id: 17,
      world: 3,
      name: 'Double Shove',
      grid: [
        '########',
        '#.....##',
        '#SO...##',
        '#####..#',
        '#.G....#',
        '#...#..#',
        '########',
      ],
    },
    {
      id: 18,
      world: 3,
      name: 'Snowman Plaza',
      grid: [
        '########',
        '#.....##',
        '#S.O..##',
        '####...#',
        '#..O...#',
        '#.G.#..#',
        '########',
      ],
    },

    // ================= WORLD 4: BOUNCY BUMPERS (L19-L24) =================
    {
      id: 19,
      world: 4,
      name: 'Boing Bend',
      grid: [
        '######',
        '#S.#G#',
        '#....#',
        '#.../#',
        '######',
      ],
    },
    {
      id: 20,
      world: 4,
      name: 'Pinball Cove',
      grid: [
        '#######',
        '#S...\\#',
        '##.#..#',
        '#/#G..#',
        '#..../#',
        '#\\..#.#',
        '#######',
      ],
    },
    {
      id: 21,
      world: 4,
      name: 'Ricochet Ridge',
      grid: [
        '#######',
        '#S....#',
        '##.../#',
        '##.G..#',
        '#...#.#',
        '#.\\../#',
        '#######',
      ],
    },
    {
      id: 22,
      world: 4,
      name: 'Mirror Ice',
      grid: [
        '#######',
        '#S....#',
        '##.#./#',
        '#.#..##',
        '#..G..#',
        '#.\\../#',
        '#######',
      ],
    },
    {
      id: 23,
      world: 4,
      name: 'Prism Rink',
      grid: [
        '########',
        '#S.C...#',
        '##.#../#',
        '#..#.#.#',
        '#.#G...#',
        '#.\\.../#',
        '########',
      ],
    },
    {
      id: 24,
      world: 4,
      name: 'Alpine Pinball',
      grid: [
        '########',
        '#S....\\#',
        '##/.#..#',
        '#...C./#',
        '#\\.#G..#',
        '#..#./.#',
        '########',
      ],
    },

    // ================= WORLD 5: MASTER GLACIER (L25-L30) =================
    {
      id: 25,
      world: 5,
      name: 'Golden Snack',
      grid: [
        '#######',
        '#S..F.#',
        '##.##.#',
        '#..G..#',
        '#.F...#',
        '#....##',
        '#######',
      ],
    },
    {
      id: 26,
      world: 5,
      name: 'Bumper Feast',
      grid: [
        '########',
        '#S..F..#',
        '##.#../#',
        '#.#G...#',
        '#....#.#',
        '#.\\.F./#',
        '########',
      ],
    },
    {
      id: 27,
      world: 5,
      name: 'Cracked Catch',
      grid: [
        '#######',
        '#S.CF.#',
        '##.#..#',
        '#F..C.#',
        '#..G#.#',
        '#....##',
        '#######',
      ],
    },
    {
      id: 28,
      world: 5,
      name: 'Snowball Bait',
      grid: [
        '########',
        '#SO..F.#',
        '##.....#',
        '#..F.#.#',
        '#.#.G..#',
        '#.....##',
        '########',
      ],
    },
    {
      id: 29,
      world: 5,
      name: 'Glacier Vault',
      grid: [
        '#########',
        '#S.O..F\\#',
        '##.#.C..#',
        '#..F.#./#',
        '#.#.G...#',
        '#\\..C.F.#',
        '#....#..#',
        '#########',
      ],
    },
    {
      id: 30,
      world: 5,
      name: 'Frosty Crown',
      grid: [
        '########',
        '#S.O.C\\#',
        '#.#.F..#',
        '#...#./#',
        '#.F.G..#',
        '#\\..C..#',
        '########',
      ],
    },
  ];

  const FrostyLevels = { WORLDS, LEVELS };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = FrostyLevels;
  }
  root.FrostyLevels = FrostyLevels;
})(typeof globalThis !== 'undefined' ? globalThis : this);
