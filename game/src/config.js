// Emberlight Maze — shared layout, palette and tuning constants.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 28, y: 92, width: 856, height: 600 };
export const PANEL = { x: 908, y: 92, width: 344, height: 600 };
export const STEP = 1 / 60;

export const COLORS = {
  ink: '#0b0e17', panel: '#151a2b', panelEdge: '#2b3350',
  parchment: '#f3e5c3', muted: '#9aa3c0', gold: '#ffc857', ember: '#ff8c42',
  teal: '#3fd0c9', rose: '#ff6b81', moss: '#7fb069',
  floor: '#232946', floorAlt: '#20263f', wall: '#3d4a7a', wallTop: '#55639c',
  wallDark: '#2a3358', fog: '#070a13',
};

export const LEVELS = [
  { name: 'The Sunken Entry', cols: 21, rows: 15, shards: 3, wardens: 1, braid: 0.10 },
  { name: 'Moss and Mirrors', cols: 23, rows: 15, shards: 3, wardens: 2, braid: 0.12 },
  { name: 'The Drowned Stair', cols: 25, rows: 17, shards: 4, wardens: 2, braid: 0.14 },
  { name: 'Hall of Cold Bells', cols: 27, rows: 17, shards: 4, wardens: 3, braid: 0.16 },
  { name: 'Heart of the Vault', cols: 29, rows: 19, shards: 5, wardens: 4, braid: 0.18 },
];

export const DIFFICULTIES = [
  { id: 'wanderer', label: 'Wanderer', lantern: 4.4, wardenSpeed: 1.55, hearts: 4, scoreMul: 1 },
  { id: 'delver', label: 'Delver', lantern: 3.7, wardenSpeed: 1.95, hearts: 3, scoreMul: 1.5 },
  { id: 'emberborn', label: 'Emberborn', lantern: 3.1, wardenSpeed: 2.35, hearts: 3, scoreMul: 2.25 },
];

export const PLAYER = { radius: 0.32, speed: 4.6, sprintSpeed: 6.8, staminaMax: 100 };
export const SCORE = { shard: 250, levelBase: 1000, perHeart: 150, stepPenalty: 1 };
