// Quillwander — 30 Levels across 5 Storybook Woodland Worlds
// Tile legend:
//   '#' = Woodland obstacle (tree/rock/bush)
//   '.' = Open mossy grass tile (visit 1x)
//   'S' = Start tile (Hazel starts here)
//   'G' = Golden Acorn Nest (final tile)
//   '1'..'9' = Numbered Stepping Stones (must visit in ascending order)
//   'D' = Twin Stone (must visit EXACTLY TWICE)
//   'A' = Paired Amber Burrow Tunnel (2 tiles; stepping into one pops out of the other)
//   'B' = Paired Violet Burrow Tunnel (2 tiles)

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AcornLevels = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WORLDS = [
    {
      id: 1,
      name: 'Mossy Meadow',
      subtitle: 'Trace every open grass tile to the Acorn Nest',
      bgTop: '#f9f4e4',
      bgBot: '#e3eccb',
      boardFrame: '#8d5b34',
      boardInner: '#6b8e4e',
      tileLight: '#f3f6de',
      tileDark: '#e7eed0',
      ribbon: '#f5a623',
      ribbonEdge: '#c87312',
    },
    {
      id: 2,
      name: 'Stepping Numbers',
      subtitle: 'Visit numbered stones 1, 2, 3... in exact order',
      bgTop: '#fdf3df',
      bgBot: '#f2d9aa',
      boardFrame: '#91542c',
      boardInner: '#7e8648',
      tileLight: '#f9f2dd',
      tileDark: '#efe4c5',
      ribbon: '#e87a24',
      ribbonEdge: '#b34d0e',
    },
    {
      id: 3,
      name: 'Twin Stones',
      subtitle: 'Cross every Twin Stone (x2) exactly twice',
      bgTop: '#edf7ee',
      bgBot: '#cbe5cf',
      boardFrame: '#6a5236',
      boardInner: '#4c7f57',
      tileLight: '#edf6e8',
      tileDark: '#dfeed8',
      ribbon: '#eda026',
      ribbonEdge: '#b86c0d',
    },
    {
      id: 4,
      name: 'Burrow Tunnels',
      subtitle: 'Hop into hollow stumps to pop out of their twin',
      bgTop: '#f6eef8',
      bgBot: '#dfd0ec',
      boardFrame: '#6e493b',
      boardInner: '#607659',
      tileLight: '#f3eff5',
      tileDark: '#e7e0ec',
      ribbon: '#f0932b',
      ribbonEdge: '#ba5d11',
    },
    {
      id: 5,
      name: 'Master Woodland',
      subtitle: 'Numbers, Twin Stones, and Burrow Tunnels combined',
      bgTop: '#fef1db',
      bgBot: '#efc894',
      boardFrame: '#7f4421',
      boardInner: '#6e7e42',
      tileLight: '#fbf3e0',
      tileDark: '#f0e2c3',
      ribbon: '#f49d1a',
      ribbonEdge: '#b95d0a',
    },
  ];

  const LEVELS = [
    // =========================================================================
    // WORLD 1: Mossy Meadow (L01-L06) — Classic One-Stroke Woodland Trails
    // =========================================================================
    {
      id: 1,
      world: 1,
      name: 'First Steps',
      grid: [
        'S..',
        '...',
        '..G',
      ],
    },
    {
      id: 2,
      world: 1,
      name: 'Clover Bend',
      grid: [
        'S...',
        '..#.',
        '..G.',
      ],
    },
    {
      id: 3,
      world: 1,
      name: 'Hollow Log',
      grid: [
        'S.#G',
        '..#.',
        '....',
        '....',
      ],
    },
    {
      id: 4,
      world: 1,
      name: 'Fern Loop',
      grid: [
        'S...',
        '....',
        '.#.G',
        '...#',
      ],
    },
    {
      id: 5,
      world: 1,
      name: 'Pebble Creek',
      grid: [
        '.....',
        '..##.',
        'S.G..',
        '..#..',
      ],
    },
    {
      id: 6,
      world: 1,
      name: 'Meadow Crown',
      grid: [
        '.S...',
        '.#.#.',
        '.....',
        '..#..',
        '..G..',
      ],
    },

    // =========================================================================
    // WORLD 2: Stepping Numbers (L07-L12) — Ordered Medallions 1 -> 2 -> ...
    // =========================================================================
    {
      id: 7,
      world: 2,
      name: 'Count to Two',
      grid: [
        'S...',
        '2.#1',
        '....',
        '.G..',
      ],
    },
    {
      id: 8,
      world: 2,
      name: 'Three Pebbles',
      grid: [
        'S..2',
        '....',
        '....',
        '.1G3',
      ],
    },
    {
      id: 9,
      world: 2,
      name: 'Sunlit Zigzag',
      grid: [
        'S.2..',
        '..#.3',
        '..#..',
        '1.G4.',
      ],
    },
    {
      id: 10,
      world: 2,
      name: 'Spiral Stones',
      grid: [
        'S...1',
        '...4.',
        '.G#..',
        '.....',
        '3...2',
      ],
    },
    {
      id: 11,
      world: 2,
      name: 'Amber Switchback',
      grid: [
        'S..5.',
        '...G.',
        '.1..4',
        '..2..',
        '...3.',
      ],
    },
    {
      id: 12,
      world: 2,
      name: 'Number Grove',
      grid: [
        'S.G.5.',
        '..#4..',
        '..2.##',
        '......',
        '1....3',
      ],
    },

    // =========================================================================
    // WORLD 3: Twin Stones (L13-L18) — Double-Step Paving Stones (D = x2)
    // =========================================================================
    {
      id: 13,
      world: 3,
      name: 'Figure Eight',
      grid: [
        '.....',
        'S.D..',
        'G....',
      ],
    },
    {
      id: 14,
      world: 3,
      name: 'Double Bridge',
      grid: [
        'SG...',
        '..D..',
        '.....',
        '..#..',
      ],
    },
    {
      id: 15,
      world: 3,
      name: 'Clover Crossing',
      grid: [
        '.....',
        '.....',
        '..D.#',
        '.S...',
        '....G',
      ],
    },
    {
      id: 16,
      world: 3,
      name: 'Twin Bridges',
      grid: [
        'S....',
        'G.D..',
        '.#...',
        '..D..',
        '.....',
      ],
    },
    {
      id: 17,
      world: 3,
      name: 'Braided Moss',
      grid: [
        '.S#..',
        '..#..',
        '.D.D.',
        '..G..',
        '.....',
      ],
    },
    {
      id: 18,
      world: 3,
      name: 'Knot Garden',
      grid: [
        '.S...G',
        '..D...',
        '....#.',
        '...D..',
        '......',
      ],
    },

    // =========================================================================
    // WORLD 4: Burrow Tunnels (L19-L24) — Paired Amber (A) & Violet (B) Stumps
    // =========================================================================
    {
      id: 19,
      world: 4,
      name: 'Secret Stump',
      grid: [
        'S.#A.',
        '..#..',
        '.A#..',
        '..#G.',
      ],
    },
    {
      id: 20,
      world: 4,
      name: 'Across the Brook',
      grid: [
        'SA#..',
        '..#..',
        '..G..',
        '..#A.',
      ],
    },
    {
      id: 21,
      world: 4,
      name: 'Hollow Roots',
      grid: [
        '.....',
        '.#A.G',
        '.S#..',
        '..A#.',
        '.....',
      ],
    },
    {
      id: 22,
      world: 4,
      name: 'Twin Burrows',
      grid: [
        'S...A',
        '.....',
        '..#B.',
        '..B..',
        '.A..G',
      ],
    },
    {
      id: 23,
      world: 4,
      name: 'Canopy Hop',
      grid: [
        'S.B..A',
        '......',
        '.#..#.',
        '.A..B.',
        '...G..',
      ],
    },
    {
      id: 24,
      world: 4,
      name: 'Burrow Maze',
      grid: [
        'S..GB.',
        '..A...',
        '###...',
        '..#...',
        'B....A',
      ],
    },

    // =========================================================================
    // WORLD 5: Master Woodland (L25-L30) — All Mechanics Combined
    // =========================================================================
    {
      id: 25,
      world: 5,
      name: 'Numbered Crossing',
      grid: [
        'S...#',
        '...2.',
        '1.D..',
        '.....',
        '#G..3',
      ],
    },
    {
      id: 26,
      world: 5,
      name: 'Tunnel Count',
      grid: [
        'S.2.A',
        '.....',
        '1#.#G',
        '.A.#.',
        '....3',
      ],
    },
    {
      id: 27,
      world: 5,
      name: 'Bridge & Burrow',
      grid: [
        'S.#..',
        '.....',
        '..D..',
        '...GA',
        '.A#..',
      ],
    },
    {
      id: 28,
      world: 5,
      name: 'Autumn Braid',
      grid: [
        'S..2.A',
        '....3.',
        '1.D...',
        '...#.4',
        '...AG.',
      ],
    },
    {
      id: 29,
      world: 5,
      name: 'Deep Canopy',
      grid: [
        'S..2A.',
        '....4.',
        '..D...',
        '1.....',
        '..3..5',
        'A..G..',
      ],
    },
    {
      id: 30,
      world: 5,
      name: 'Acorn Crown',
      grid: [
        'S.1.2.',
        '.....A',
        '..D..4',
        '.3.GB.',
        '......',
        'A...5B',
      ],
    },
  ];

  return { WORLDS, LEVELS };
});
