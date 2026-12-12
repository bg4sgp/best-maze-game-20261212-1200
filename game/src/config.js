// Lantern of the Sunken Vault — shared constants: canvas geometry, the five
// vault depths, and the palette each depth wears.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 34, y: 88, size: 598 };
export const PANEL = { x: 664, y: 88, width: 582, height: 598 };

// Each depth is a bigger vault with more sun-keys to gather before the gate
// will open, more ember sentries on patrol, and its own stone-and-light mood.
export const LEVELS = [
  { name: 'The Shallows', cells: 13, keys: 1, gems: 6, sentries: 1, braid: 0.10,
    theme: { deep: '#0a2e35', floorA: '#14505a', floorB: '#11454f', wall: '#2b7d86', wallTop: '#4fb3ae', glow: '#ffd98a', accent: '#ffb454' } },
  { name: 'Tide Galleries', cells: 17, keys: 2, gems: 8, sentries: 2, braid: 0.08,
    theme: { deep: '#0d2b3d', floorA: '#174a63', floorB: '#143f55', wall: '#2e7396', wallTop: '#57a8c9', glow: '#ffe3a1', accent: '#ff9d5c' } },
  { name: 'The Drowned Library', cells: 19, keys: 2, gems: 10, sentries: 3, braid: 0.07,
    theme: { deep: '#1d2340', floorA: '#2c3560', floorB: '#262e52', wall: '#4a5aa8', wallTop: '#7d8fd6', glow: '#ffe9b0', accent: '#ffb454' } },
  { name: 'Ember Cisterns', cells: 23, keys: 3, gems: 12, sentries: 4, braid: 0.06,
    theme: { deep: '#33191f', floorA: '#52262c', floorB: '#462027', wall: '#8a4048', wallTop: '#c46a63', glow: '#ffd98a', accent: '#ffcf6e' } },
  { name: 'Heart of the Vault', cells: 27, keys: 3, gems: 14, sentries: 5, braid: 0.05,
    theme: { deep: '#241433', floorA: '#3b2154', floorB: '#331c49', wall: '#64408f', wallTop: '#9a6fc4', glow: '#fff0b8', accent: '#ffd166' } },
];

export const STEP_MS = 118;          // one cell of walking
export const SENTRY_STEP_MS = 340;   // sentries drift slower than you walk
export const CATCH_PENALTY_S = 10;   // seconds an ember sentry adds to your run
export const SIGHT_RADIUS = 3.4;     // cells your lantern keeps fully lit
