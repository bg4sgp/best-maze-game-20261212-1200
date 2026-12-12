// Vault carving: a recursive-backtracker maze, lightly braided so a wrong
// turn can loop back instead of always dead-ending, plus the solver and the
// placement of keys, gems and sentries at honest distances from the door.

import { makeRandom } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

const keyOf = (x, y) => `${x},${y}`;

export function carveMaze(cells, braid, seed) {
  const rng = makeRandom(seed);
  const grid = [];
  for (let y = 0; y < cells; y++) {
    const row = [];
    for (let x = 0; x < cells; x++) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
    grid.push(row);
  }
  const stack = [grid[0][0]];
  grid[0][0].seen = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cells && ny < cells && !grid[ny][nx].seen;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const next = grid[cell.y + dir.dy][cell.x + dir.dx];
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Braiding: knock through a few extra walls so the vault has loops —
  // a sentry can be dodged and a wrong turn is not always a full retreat.
  const extra = Math.floor(cells * cells * braid);
  for (let i = 0; i < extra; i++) {
    const cell = grid[rng.int(cells)][rng.int(cells)];
    const dir = rng.pick(DIRS);
    const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cells || ny >= cells) continue;
    cell.walls[dir.wall] = false;
    grid[ny][nx].walls[dir.opposite] = false;
  }
  for (const row of grid) for (const cell of row) delete cell.seen;
  return grid;
}

export function openNeighbours(grid, x, y) {
  const cells = grid.length;
  const out = [];
  for (const dir of DIRS) {
    if (grid[y][x].walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (nx >= 0 && ny >= 0 && nx < cells && ny < cells) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

// Breadth-first distances (and parents) from one cell to everywhere reachable.
export function floodFrom(grid, sx, sy) {
  const dist = new Map([[keyOf(sx, sy), 0]]);
  const parent = new Map();
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const next of openNeighbours(grid, cur.x, cur.y)) {
      const k = keyOf(next.x, next.y);
      if (dist.has(k)) continue;
      dist.set(k, dist.get(keyOf(cur.x, cur.y)) + 1);
      parent.set(k, cur);
      queue.push(next);
    }
  }
  return { dist, parent };
}

export function pathBetween(grid, from, to) {
  const { dist, parent } = floodFrom(grid, from.x, from.y);
  if (!dist.has(keyOf(to.x, to.y))) return null;
  const path = [{ x: to.x, y: to.y }];
  let cur = to;
  while (!(cur.x === from.x && cur.y === from.y)) {
    cur = parent.get(keyOf(cur.x, cur.y));
    path.push({ x: cur.x, y: cur.y });
  }
  return path.reverse();
}

// Build one depth: maze, entry, gate, and treasure placed by walking distance
// so keys reward exploring the far corners instead of sitting by the door.
export function buildVault(level, seed) {
  const grid = carveMaze(level.cells, level.braid, seed);
  const rng = makeRandom(seed ^ 0x51ab);
  const entry = { x: 0, y: level.cells - 1 };
  const { dist } = floodFrom(grid, entry.x, entry.y);
  const ranked = [...dist.entries()]
    .map(([k, d]) => { const [x, y] = k.split(',').map(Number); return { x, y, d }; })
    .sort((a, b) => b.d - a.d);
  const gate = { x: ranked[0].x, y: ranked[0].y };
  const taken = new Set([keyOf(entry.x, entry.y), keyOf(gate.x, gate.y)]);
  const claim = (candidates) => {
    for (const c of candidates) {
      const k = keyOf(c.x, c.y);
      if (!taken.has(k)) { taken.add(k); return { x: c.x, y: c.y }; }
    }
    return null;
  };
  // Keys hide in the far half, spread apart; gems scatter the middle distance;
  // sentries start far enough away that the first corridor is safe.
  const far = rng.shuffle(ranked.filter((c) => c.d > ranked[0].d * 0.45));
  const keys = [];
  for (let i = 0; i < level.keys; i++) {
    const spot = claim(far.filter((c) => keys.every((k) => Math.abs(k.x - c.x) + Math.abs(k.y - c.y) > level.cells / 3)));
    if (spot) keys.push(spot);
  }
  const mid = rng.shuffle(ranked.filter((c) => c.d > 4));
  const gems = [];
  for (let i = 0; i < level.gems; i++) { const spot = claim(mid); if (spot) gems.push(spot); }
  const sentrySpots = [];
  const patrol = rng.shuffle(ranked.filter((c) => c.d > level.cells * 0.8));
  for (let i = 0; i < level.sentries; i++) { const spot = claim(patrol); if (spot) sentrySpots.push(spot); }
  const solution = pathBetween(grid, entry, gate);
  return {
    grid, entry, gate, keys, gems, sentrySpots, solution,
    parSteps: solution.length - 1 + keys.length * Math.round(level.cells * 0.9),
    parSeconds: Math.round((solution.length + keys.length * level.cells) * 0.55),
  };
}
