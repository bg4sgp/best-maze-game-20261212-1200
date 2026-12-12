// Screenshot staging: ?shot=start|play|deep|end&seed=N freezes the game in a
// representative, fully deterministic state so the hand-in screenshots are
// real renders of this code — a title over the vault, a run mid-exploration
// with the map half-charted, a deeper depth, and the victory card.

import { openNeighbours, pathBetween } from './maze.js';

export function shotRequest(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { shot, seed: Number(params.get('seed') ?? 7) || 7 };
}

// Walk the solution part-way, charting every corridor the lantern would have
// lit on the way, collecting what lies on that path.
function stageRun(state, fraction) {
  const { vault } = state;
  const route = [];
  let cursor = vault.entry;
  for (const key of vault.keys) {
    const leg = pathBetween(vault.grid, cursor, key);
    route.push(...leg.slice(route.length ? 1 : 0));
    cursor = key;
  }
  route.push(...pathBetween(vault.grid, cursor, vault.gate).slice(1));
  const stop = Math.max(4, Math.floor(route.length * fraction));
  state.trail = [];
  for (let i = 0; i <= stop; i++) {
    const cell = route[i];
    state.trail.push({ x: cell.x, y: cell.y });
    chartAround(state, cell.x, cell.y, 2);
    collectAt(state, cell.x, cell.y);
  }
  const here = route[stop];
  state.player.x = here.x; state.player.y = here.y;
  state.player.rx = here.x; state.player.ry = here.y;
  const ahead = route[Math.min(stop + 1, route.length - 1)];
  state.player.face = { x: Math.sign(ahead.x - here.x) || 1, y: Math.sign(ahead.y - here.y) };
  // A real run detours for nearby gems; stage a few of those too.
  const detours = state.gemsLeft
    .filter((gem) => route.slice(0, stop).some((c) => Math.abs(c.x - gem.x) + Math.abs(c.y - gem.y) <= 3))
    .slice(0, 3);
  for (const gem of detours) collectAt(state, gem.x, gem.y);
  state.steps = stop + Math.round(stop * 0.14) + detours.length * 4;
  state.elapsed = Math.round(state.steps * 0.40);
  state.screen = 'play';
  return route;
}

export function chartAround(state, x, y, radius) {
  const cells = state.vault.grid.length;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const cx = x + dx, cy = y + dy;
      if (cx >= 0 && cy >= 0 && cx < cells && cy < cells) state.explored.add(`${cx},${cy}`);
    }
  }
  for (const n of openNeighbours(state.vault.grid, x, y)) state.explored.add(`${n.x},${n.y}`);
}

function collectAt(state, x, y) {
  const keyIndex = state.keysLeft.findIndex((k) => k.x === x && k.y === y);
  if (keyIndex >= 0) { state.keysLeft.splice(keyIndex, 1); state.keysHeld++; }
  const gemIndex = state.gemsLeft.findIndex((g) => g.x === x && g.y === y);
  if (gemIndex >= 0) { state.gemsLeft.splice(gemIndex, 1); state.gemsHeld++; }
}

export function stageShot(state, request, startDepth) {
  if (request.shot === 'start') {
    startDepth(1, request.seed);
    // The title floats over a fully charted vault so the maze reads at once.
    const cells = state.vault.grid.length;
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) state.explored.add(`${x},${y}`);
    state.screen = 'title';
  } else if (request.shot === 'play') {
    startDepth(1, request.seed);
    stageRun(state, 0.52);
    state.message = 'Sun-key gathered — the gate still needs one more';
    state.messageUntil = Number.POSITIVE_INFINITY;
  } else if (request.shot === 'deep') {
    startDepth(3, request.seed);
    stageRun(state, 0.38);
    state.catches = 1;
    state.elapsed += 10;
    state.message = 'An ember sentry caught you: +10s';
    state.messageUntil = Number.POSITIVE_INFINITY;
  } else if (request.shot === 'end') {
    startDepth(1, request.seed);
    stageRun(state, 0.999);
    state.keysHeld = state.vault.keys.length;
    state.keysLeft = [];
    state.gemsHeld = Math.max(state.gemsHeld, Math.ceil(state.vault.gems.length * 0.75));
    state.gemsLeft = state.vault.gems.slice(state.gemsHeld);
    state.player.x = state.vault.gate.x; state.player.y = state.vault.gate.y;
    state.player.rx = state.vault.gate.x; state.player.ry = state.vault.gate.y;
    state.elapsed = Math.round(state.vault.parSeconds * 0.82);
    state.steps = Math.round(state.vault.parSteps * 0.9);
    state.screen = 'won';
  }
  state.frozen = true;
  state.compass = state.keysLeft[0] ?? state.vault.gate;
}
