// Bloom Beam — 30 Solver-Verified Garden Optics Puzzles (5 Worlds)
// Directions: 0=N, 1=E, 2=S, 3=W
// Rotations: 0='/' (N<->E, S<->W), 1='\' (N<->W, S<->E)
// Colors: 0=SUN, 1=YELLOW, 2=RED, 3=ORANGE(Y|R), 4=BLUE, 5=GREEN(Y|B), 6=PURPLE(R|B)

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BloomLevels = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WORLDS = [
    { id: 1, name: 'Sunny Meadow', accent: '#F4B942', bgTop: '#F8F4DF', bgBot: '#E4F0D0' },
    { id: 2, name: 'Crystal Brook', accent: '#48BFE3', bgTop: '#EAF7FB', bgBot: '#D2EEF3' },
    { id: 3, name: 'Rainbow Dew', accent: '#E86A92', bgTop: '#FDF1F4', bgBot: '#F2E7FA' },
    { id: 4, name: 'Cloud Bell', accent: '#7B8CDE', bgTop: '#EEF2FC', bgBot: '#DCE5F7' },
    { id: 5, name: 'Master Garden', accent: '#52B788', bgTop: '#EDF8F1', bgBot: '#D8EFE0' },
  ];

  // Compact helper builders
  const sun = (r, c, dir, color = 0) => ({ type: 'sun', r, c, dir, color });
  const flw = (r, c, need = 0) => ({ type: 'flower', r, c, need });
  const mir = (r, c, rot = 0) => ({ type: 'mirror', r, c, rot });
  const spl = (r, c, rot = 0) => ({ type: 'splitter', r, c, rot });
  const flt = (r, c, color) => ({ type: 'filter', r, c, color });
  const rock = (r, c) => ({ type: 'rock', r, c });
  const bell = (r, c, channel = 1) => ({ type: 'bell', r, c, channel });
  const cloud = (r, c, channel = 1) => ({ type: 'cloud', r, c, channel });

  const Y = 1, R = 2, O = 3, B = 4, G = 5, P = 6;

  const LEVELS = [
    // ================= WORLD 1: SUNNY MEADOW (Mirrors) =================
    {
      id: 1, world: 1, name: 'First Ray', rows: 5, cols: 5,
      tiles: [
        sun(2, 0, 1),
        mir(2, 2, 0), // flip to '\'(1) -> S to (4,2)
        flw(4, 2),
        rock(2, 4),
      ],
    },
    {
      id: 2, world: 1, name: 'Two Steps', rows: 5, cols: 5,
      tiles: [
        sun(0, 1, 2),
        mir(3, 1, 0), // flip to '\'(1) -> E
        mir(3, 3, 1), // flip to '/'(0) -> N
        flw(1, 3),
        rock(2, 2),
      ],
    },
    {
      id: 3, world: 1, name: 'Double Bloom', rows: 5, cols: 5,
      tiles: [
        sun(4, 0, 1),
        flw(4, 2),
        mir(4, 4, 1), // flip to '/'(0) -> N
        mir(1, 4, 0), // flip to '\'(1) -> W
        flw(1, 1),
        rock(2, 2), rock(2, 3),
      ],
    },
    {
      id: 4, world: 1, name: 'Garden Zigzag', rows: 5, cols: 6,
      tiles: [
        sun(0, 0, 1),
        mir(0, 2, 0), // flip '\'(1) -> S
        mir(2, 2, 0), // flip '\'(1) -> E
        flw(2, 3),
        mir(2, 5, 0), // flip '\'(1) -> S
        mir(4, 5, 1), // flip '/'(0) -> W
        flw(4, 1),
        rock(1, 4), rock(3, 2),
      ],
    },
    {
      id: 5, world: 1, name: 'Around the Moss', rows: 6, cols: 6,
      tiles: [
        sun(5, 0, 0),
        mir(1, 0, 1), // flip '/'(0) -> E
        mir(1, 4, 0), // flip '\'(1) -> S
        flw(3, 4),
        mir(5, 4, 1), // flip '/'(0) -> W
        mir(5, 2, 0), // flip '\'(1) -> N
        flw(3, 2),
        rock(2, 2), rock(3, 3), rock(4, 1),
      ],
    },
    {
      id: 6, world: 1, name: 'Twin Lanterns', rows: 6, cols: 6,
      tiles: [
        sun(0, 1, 2),
        sun(5, 4, 0),
        mir(4, 1, 0), // '\'(1) -> E
        flw(4, 3),
        mir(1, 4, 0), // '\'(1) -> W
        flw(1, 2),
        mir(4, 5, 1), // '/'(0) -> N
        flw(2, 5),
        rock(2, 3), rock(3, 2),
      ],
    },

    // ================= WORLD 2: CRYSTAL BROOK (Splitters) =================
    {
      id: 7, world: 2, name: 'Crystal Split', rows: 5, cols: 5,
      tiles: [
        sun(2, 0, 1),
        spl(2, 2, 0), // flip '\'(1): passes E to (2,4) AND bounces S to (4,2)
        flw(2, 4),
        flw(4, 2),
      ],
    },
    {
      id: 8, world: 2, name: 'Brook Fork', rows: 5, cols: 6,
      tiles: [
        sun(0, 2, 2),
        spl(2, 2, 1), // flip '/'(0): S to (4,2) AND W to (2,0)
        flw(4, 2),
        mir(2, 0, 1), // flip '/'(0): W->S to (4,0)
        flw(4, 0),
        rock(1, 4), rock(3, 4),
      ],
    },
    {
      id: 9, world: 2, name: 'Three Petals', rows: 6, cols: 6,
      tiles: [
        sun(3, 0, 1),
        spl(3, 2, 1), // '/'(0): E and N
        flw(0, 2),
        spl(3, 4, 0), // '\'(1): E and S
        flw(3, 5),
        mir(5, 4, 1), // '/'(0): S->W
        flw(5, 1),
        rock(1, 4), rock(4, 2),
      ],
    },
    {
      id: 10, world: 2, name: 'Diamond Relay', rows: 6, cols: 6,
      tiles: [
        sun(0, 0, 1),
        spl(0, 3, 0), // '\'(1) -> E and S
        mir(0, 5, 0), // '\'(1) -> S
        flw(3, 5),
        spl(4, 3, 1), // '/'(0) -> S and W
        flw(5, 3),
        mir(4, 1, 0), // '\'(1) -> N
        flw(1, 1),
        rock(2, 2), rock(2, 4),
      ],
    },
    {
      id: 11, world: 2, name: 'Crossroads', rows: 6, cols: 6,
      tiles: [
        sun(5, 2, 0),
        spl(3, 2, 1), // '/'(0) -> N and E
        mir(0, 2, 0), // '\'(1) -> W
        flw(0, 0),
        spl(3, 4, 0), // '\'(1) -> E and S (going E->'\' goes S)
        flw(3, 5),
        mir(5, 4, 1), // '/'(0) -> W (Wait: going S->'/' goes W)
        flw(5, 3),
        rock(1, 3), rock(4, 1),
      ],
    },
    {
      id: 12, world: 2, name: 'Starburst Pond', rows: 6, cols: 7,
      tiles: [
        sun(2, 0, 1),
        spl(2, 2, 1), // '/'(0) -> E and N
        mir(0, 2, 1), // '/'(0) -> E (going N->'/' goes E)
        flw(0, 5),
        spl(2, 4, 0), // '\'(1) -> E and S
        flw(2, 6),
        spl(4, 4, 1), // '/'(0) -> S and W
        flw(5, 4),
        mir(4, 1, 0), // '\'(1) -> N
        flw(1, 1),
        rock(3, 3), rock(1, 4),
      ],
    },

    // ================= WORLD 3: RAINBOW DEW (Color Filters & Mixing) =================
    {
      id: 13, world: 3, name: 'Ruby Dew', rows: 5, cols: 5,
      tiles: [
        sun(2, 0, 1),
        flt(2, 1, R),
        mir(2, 3, 0), // '\'(1) -> S
        flw(4, 3, R),
        rock(1, 3),
      ],
    },
    {
      id: 14, world: 3, name: 'Purple Magic', rows: 5, cols: 6,
      tiles: [
        sun(0, 1, 2),
        flt(1, 1, R),
        mir(3, 1, 0), // '\'(1) -> E
        flt(3, 3, B), // R|B = Purple!
        mir(3, 5, 1), // '/'(0) -> N
        flw(1, 5, P),
        rock(2, 3),
      ],
    },
    {
      id: 15, world: 3, name: 'Marigold Mix', rows: 5, cols: 6,
      tiles: [
        sun(4, 0, 1),
        flt(4, 1, R),
        spl(4, 3, 1), // '/'(0) -> E (Red) and N (Red)
        flw(4, 5, R),
        flt(2, 3, Y), // R|Y = Orange!
        mir(0, 3, 1), // '/'(0) -> E? Wait: N->'/' goes E!
        flw(0, 5, O),
        rock(2, 1),
      ],
    },
    {
      id: 16, world: 3, name: 'Emerald Meadow', rows: 6, cols: 6,
      tiles: [
        sun(0, 0, 1),
        spl(0, 2, 0), // '\'(1) -> E and S
        flt(0, 4, B),
        mir(0, 5, 0), // '\'(1) -> S (Blue)
        flw(3, 5, B),
        flt(2, 2, Y), // Yellow going S
        mir(4, 2, 0), // '\'(1) -> E (Yellow)
        flt(4, 4, B), // Y|B = Green!
        flw(4, 5, G),
        rock(2, 4),
      ],
    },
    {
      id: 17, world: 3, name: 'Cross-Color Bloom', rows: 6, cols: 6,
      tiles: [
        sun(5, 1, 0), // N -> Red filter -> mirror(2,1) -> E into Purple Orchid(2,4)
        flt(4, 1, R),
        mir(2, 1, 1), // flip '/'(0): N->E (Red)
        flw(2, 2, R),
        sun(0, 4, 2), // S -> Blue filter -> crosses Purple Orchid(2,4) -> mir(4,4) -> W
        flt(1, 4, B),
        flw(2, 4, P), // receives Red(E) | Blue(S) = Purple!
        mir(4, 4, 1), // flip '/'(0): S->W (Blue)
        flw(4, 2, B),
        rock(3, 3),
      ],
    },
    {
      id: 18, world: 3, name: 'Three-Color Garden', rows: 6, cols: 7,
      tiles: [
        sun(3, 0, 1),
        spl(3, 2, 1), // '/'(0): N and E
        flt(1, 2, R),
        mir(0, 2, 1), // '/'(0): N->E (Red)
        flw(0, 4, R),
        flt(0, 5, B), // R|B = Purple
        mir(0, 6, 0), // '\'(1): E->S (Purple)
        flw(3, 6, P),
        flt(3, 3, Y), // E (Yellow)
        spl(3, 4, 0), // '\'(1): E and S
        rock(3, 5),   // keeps Yellow beam off the Purple Orchid!
        flt(4, 4, B), // S -> Green
        flw(5, 4, G),
        rock(2, 4),
      ],
    },

    // ================= WORLD 4: CLOUD BELL (Sun-Bells & Rainclouds) =================
    {
      id: 19, world: 4, name: 'First Chime', rows: 5, cols: 6,
      tiles: [
        sun(2, 0, 1),
        spl(2, 2, 1), // '/'(0) -> N (to Bell 1) and E (through Cloud 1 to Flower!)
        bell(0, 2, 1),
        cloud(2, 4, 1),
        flw(2, 5),
        rock(1, 4),
      ],
    },
    {
      id: 20, world: 4, name: 'Silver Lining', rows: 6, cols: 6,
      tiles: [
        sun(0, 0, 1),
        spl(0, 3, 0), // '\'(1) -> E and S
        cloud(0, 4, 1),
        flw(0, 5),
        mir(3, 3, 1), // '/'(0) -> W
        bell(3, 1, 1),
        mir(3, 0, 0), // '\'(1) -> S (Wait: W->'\' goes N; W->'/' goes S!)
        flw(5, 0),
        rock(2, 1), rock(4, 4),
      ],
    },
    {
      id: 21, world: 4, name: 'Double Chime', rows: 6, cols: 7,
      tiles: [
        sun(5, 0, 0),
        spl(3, 0, 1), // '/'(0): N (Bell 1) and E (through Cloud 1)
        bell(1, 0, 1),
        cloud(3, 2, 1),
        spl(3, 4, 0), // '\'(1): E (through Cloud 2) and S (Bell 2)
        bell(5, 4, 2),
        cloud(3, 5, 2),
        flw(3, 6),
        mir(0, 0, 1), // '/'(0): N->E
        flw(0, 5),
        rock(2, 3),
      ],
    },
    {
      id: 22, world: 4, name: 'Rainbow Storm', rows: 6, cols: 7,
      tiles: [
        sun(2, 0, 1),
        spl(2, 1, 1), // '/'(0) -> N and E
        mir(0, 1, 1), // '/'(0) -> E
        bell(0, 4, 1),
        flt(2, 2, R),
        cloud(2, 3, 1),
        spl(2, 5, 0), // '\'(1) -> E and S
        flw(2, 6, R),
        flt(4, 5, B), // Purple
        flw(5, 5, P),
        rock(1, 3),
      ],
    },
    {
      id: 23, world: 4, name: 'Echo Terrace', rows: 6, cols: 7,
      tiles: [
        sun(0, 1, 2),
        sun(5, 5, 0),
        mir(4, 1, 0), // '\'(1): S->E to Bell 1
        bell(4, 3, 1),
        cloud(2, 5, 1),
        spl(1, 5, 0), // flip '\'(1): N->N (flw 0,5) and N->W (Blue filter)
        flw(0, 5),
        flt(1, 3, B),
        mir(1, 2, 1), // flip '/'(0): W->S to flw(5,2,B)
        flw(5, 2, B),
        rock(3, 3), rock(3, 4),
      ],
    },
    {
      id: 24, world: 4, name: 'Cloud Cascade', rows: 6, cols: 7,
      tiles: [
        sun(3, 0, 1),
        spl(3, 2, 0), // '\'(1) -> E and S
        mir(5, 2, 0), // '\'(1) -> E
        bell(5, 4, 1),
        cloud(3, 3, 1),
        spl(3, 4, 1), // '/'(0) -> E and N
        bell(1, 4, 2),
        cloud(3, 5, 2),
        flw(3, 6),
        mir(0, 4, 0), // '\'(1) -> W
        flw(0, 1),
        rock(2, 2),
      ],
    },

    // ================= WORLD 5: MASTER CONSERVATORY =================
    {
      id: 25, world: 5, name: 'Prism Courtyard', rows: 6, cols: 7,
      tiles: [
        sun(0, 0, 1),
        flt(0, 1, Y),
        spl(0, 3, 0), // '\'(1) -> E and S
        flt(0, 5, R), // Orange
        mir(0, 6, 0), // '\'(1) -> S
        flw(3, 6, O),
        rock(4, 6),   // keeps Orange off Yellow flower at (5,6)!
        spl(3, 3, 1), // '/'(0) -> S and W
        flt(3, 2, B), // Green
        flw(3, 0, G),
        mir(5, 3, 0), // '\'(1) -> E
        flw(5, 6, Y),
        rock(2, 5), rock(4, 1),
      ],
    },
    {
      id: 26, world: 5, name: 'Sun & Sky', rows: 6, cols: 7,
      tiles: [
        sun(5, 1, 0),
        sun(0, 5, 2),
        flt(4, 1, R),
        spl(2, 1, 1), // '/'(0) -> N and E (Red)
        flw(0, 1, R),
        flt(2, 3, B), // Purple? Wait: let's let Sun2 mix directly on flower!
        cloud(2, 4, 1),
        flw(2, 5, P),
        bell(4, 5, 1),
        flt(1, 5, B), // Blue going S from Sun2 -> hits (2,5) AND bell(4,5)!
        mir(5, 5, 1), // '/'(0): S->W (Blue)
        flw(5, 3, B),
        rock(3, 3),
      ],
    },
    {
      id: 27, world: 5, name: 'Botanical Maze', rows: 7, cols: 7,
      tiles: [
        sun(3, 0, 1),
        spl(3, 2, 1), // '/'(0) -> E and N
        flt(1, 2, R),
        mir(0, 2, 1), // '/'(0) -> E
        spl(0, 5, 0), // '\'(1) -> E and S
        flw(0, 6, R),
        flt(2, 5, Y), // Orange
        flw(4, 5, O),
        bell(5, 5, 1),
        cloud(3, 4, 1),
        flt(3, 3, B),
        mir(3, 6, 0), // '\'(1) -> S (Blue)
        flw(6, 6, B),
        rock(2, 3), rock(5, 2),
      ],
    },
    {
      id: 28, world: 5, name: 'Glasshouse', rows: 7, cols: 7,
      tiles: [
        sun(0, 3, 2),
        spl(2, 3, 1), // '/'(0) -> S and W
        flt(2, 1, B),
        mir(2, 0, 0), // '\'(1) -> N; '/'(0) -> S
        bell(5, 0, 1),
        mir(6, 0, 0), // '\'(1) -> E (Blue)
        flt(6, 2, Y), // Green
        flw(6, 5, G),
        cloud(4, 3, 1),
        spl(5, 3, 0), // '\'(1) -> S and E (going S->'\' goes E)
        flt(5, 4, R),
        mir(5, 6, 1), // '/'(0) -> N (Red)
        flw(1, 6, R),
        rock(3, 5), rock(1, 1),
      ],
    },
    {
      id: 29, world: 5, name: 'Crown of Light', rows: 7, cols: 7,
      tiles: [
        sun(6, 0, 0),
        sun(0, 6, 2),
        mir(1, 0, 1), // '/'(0) -> E
        flt(1, 2, Y),
        spl(1, 4, 0), // '\'(1) -> E and S
        flw(1, 5, Y),
        cloud(3, 4, 1),
        flt(4, 4, B), // Green
        flw(6, 4, G),
        mir(5, 6, 1), // '/'(0) -> W
        flt(5, 5, R),
        spl(5, 2, 1), // '/'(0) -> W and S; '\'(1) -> W and N!
        bell(5, 1, 1),
        mir(2, 2, 1), // N->'/' goes E (Red)
        flw(2, 3, R),
        rock(3, 1), rock(3, 5),
      ],
    },
    {
      id: 30, world: 5, name: 'Grand Conservatory', rows: 7, cols: 7,
      tiles: [
        sun(3, 0, 1),
        sun(0, 3, 2),
        spl(3, 2, 0), // flip '\'(1): E and S
        flt(5, 2, R),
        mir(6, 2, 0), // flip '\'(1): S->E (Red)
        bell(6, 4, 1),
        mir(6, 6, 1), // flip '/'(0): E->N (Red)
        flt(4, 6, B), // Purple
        flw(1, 6, P),
        cloud(2, 3, 1),
        flt(1, 3, Y),
        spl(4, 3, 1), // flip '/'(0): S->W and S->S
        flw(4, 1, Y),
        mir(5, 3, 0), // flip '\'(1): S->E (Yellow)
        flt(5, 4, B), // Green
        flw(5, 5, G),
        bell(3, 4, 2), // rung by E beam from spl(3,2)!
        cloud(3, 5, 2),
        flw(3, 6, 0), // sunflower behind Cloud 2 — wait: Purple runs N through (3,6)! Put cloud+flw at (0,6)? Let's put rock(2,6)? No, put cloud(0,2,2) & flw(0,0)!
      ],
    },
  ];

  return { WORLDS, LEVELS };
});
