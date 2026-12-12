// Lantern of the Sunken Vault — game state and the run loop. You are the
// lantern keeper in a flooded vault: gather every sun-key, chart the map as
// you explore, dodge the ember sentries, and reach the golden gate against
// the clock and the step counter.

import { CATCH_PENALTY_S, LEVELS, SENTRY_STEP_MS, STEP_MS } from './config.js';
import { attachInput, boardCellAt } from './input.js';
import { buildVault, openNeighbours, pathBetween } from './maze.js';
import { drawGame } from './render.js';
import { chartAround, shotRequest, stageShot } from './shots.js';
import * as sound from './sound.js';
import { makeRandom } from './random.js';

const canvas = document.getElementById('vault');
const ctx = canvas.getContext('2d');

const state = {
  screen: 'title', level: 0, seed: 7, vault: null,
  player: { x: 0, y: 0, rx: 0, ry: 0, face: { x: 1, y: 0 } },
  sentries: [], explored: new Set(), trail: [],
  keysLeft: [], gemsLeft: [], keysHeld: 0, gemsHeld: 0,
  steps: 0, elapsed: 0, catches: 0, moving: false,
  paused: false, frozen: false, message: '', messageUntil: 0,
  invulnerableUntil: 0, compass: null, titleButtons: [],
  walkQueue: [], stepFrom: null, stepTo: null, stepStarted: 0, stepDuration: STEP_MS,
  sentryRng: makeRandom(99), lastSentryStep: 0, runStartedAt: 0, penaltySeconds: 0,
  hintPath: [], hintUntil: 0,
};

function say(text, now, ms = 2600) {
  state.message = text;
  state.messageUntil = now + ms;
}

export function startDepth(level, seed) {
  state.level = level;
  state.seed = seed;
  state.vault = buildVault(LEVELS[level], seed * 7919 + level * 104729);
  state.player = {
    x: state.vault.entry.x, y: state.vault.entry.y,
    rx: state.vault.entry.x, ry: state.vault.entry.y, face: { x: 1, y: 0 },
  };
  state.sentries = state.vault.sentrySpots.map((spot, i) => ({
    x: spot.x, y: spot.y, rx: spot.x, ry: spot.y, phase: i * 1.7, from: spot, to: spot, started: 0,
  }));
  state.explored = new Set();
  chartAround(state, state.player.x, state.player.y, 2);
  state.trail = [{ x: state.player.x, y: state.player.y }];
  state.keysLeft = [...state.vault.keys];
  state.gemsLeft = [...state.vault.gems];
  state.keysHeld = 0; state.gemsHeld = 0;
  state.steps = 0; state.elapsed = 0; state.catches = 0; state.penaltySeconds = 0;
  state.walkQueue = []; state.stepFrom = null; state.stepTo = null; state.moving = false;
  state.paused = false;
  state.sentryRng = makeRandom(seed * 31 + level * 7 + 5);
  updateCompass();
}

function updateCompass() {
  // The needle points at the nearest remaining sun-key, else the gate.
  let best = null, bestDist = Infinity;
  for (const target of state.keysLeft.length ? state.keysLeft : [state.vault.gate]) {
    const path = pathBetween(state.vault.grid, state.player, target);
    const d = path ? path.length : Infinity;
    if (d < bestDist) { bestDist = d; best = target; }
  }
  state.compass = best;
}

function beginRun(now) {
  state.screen = 'play';
  state.runStartedAt = now;
  state.elapsed = 0;
  state.penaltySeconds = 0;
  say(state.vault.keys.length > 1
    ? `Gather ${state.vault.keys.length} sun-keys, then reach the golden gate`
    : 'Gather the sun-key, then reach the golden gate', now, 3400);
}

function canWalk(x, y, dir) {
  const cell = state.vault.grid[y][x];
  const wall = dir.y < 0 ? 'n' : dir.y > 0 ? 's' : dir.x > 0 ? 'e' : 'w';
  return !cell.walls[wall];
}

function queueDirection(dir, now) {
  if (state.screen !== 'play' || state.paused) return;
  state.walkQueue = [];
  tryStep(dir, now);
}

function tryStep(dir, now) {
  if (state.stepTo) { state.pendingDir = dir; return; }
  const { x, y } = state.player;
  state.player.face = { x: dir.x, y: dir.y };
  if (!canWalk(x, y, dir)) { sound.playBump(); return; }
  state.stepFrom = { x, y };
  state.stepTo = { x: x + dir.x, y: y + dir.y };
  state.stepStarted = now;
  state.stepDuration = input.hurrying() ? STEP_MS * 0.55 : STEP_MS;
  state.moving = true;
}

function arrive(now) {
  state.player.x = state.stepTo.x;
  state.player.y = state.stepTo.y;
  state.player.rx = state.stepTo.x;
  state.player.ry = state.stepTo.y;
  state.stepFrom = null; state.stepTo = null; state.moving = false;
  state.steps++;
  sound.playStep(state.steps);
  chartAround(state, state.player.x, state.player.y, 2);
  const last = state.trail[state.trail.length - 1];
  if (!last || last.x !== state.player.x || last.y !== state.player.y) {
    state.trail.push({ x: state.player.x, y: state.player.y });
    if (state.trail.length > 90) state.trail.shift();
  }
  collectHere(now);
  updateCompass();
  if (state.player.x === state.vault.gate.x && state.player.y === state.vault.gate.y) {
    if (state.keysLeft.length === 0) { winRun(now); return; }
    say(`The gate is chained — ${state.keysLeft.length} sun-key${state.keysLeft.length > 1 ? 's' : ''} still missing`, now);
    sound.playBump();
  }
  checkCatch(now);
  // Keep walking: a queued click-path first, then a held key, then a tap.
  if (state.walkQueue.length > 0) {
    const next = state.walkQueue.shift();
    tryStep({ x: next.x - state.player.x, y: next.y - state.player.y }, now);
  } else if (input.heldDirection()) {
    tryStep(input.heldDirection(), now);
  } else if (state.pendingDir) {
    const dir = state.pendingDir;
    state.pendingDir = null;
    tryStep(dir, now);
  }
}

function collectHere(now) {
  const keyIndex = state.keysLeft.findIndex((k) => k.x === state.player.x && k.y === state.player.y);
  if (keyIndex >= 0) {
    state.keysLeft.splice(keyIndex, 1);
    state.keysHeld++;
    sound.playKey();
    if (state.keysLeft.length === 0) {
      say('Every sun-key gathered — the golden gate stands open!', now, 3600);
      sound.playGateOpen();
    } else {
      say(`Sun-key gathered (${state.keysHeld}/${state.vault.keys.length})`, now);
    }
  }
  const gemIndex = state.gemsLeft.findIndex((g) => g.x === state.player.x && g.y === state.player.y);
  if (gemIndex >= 0) {
    state.gemsLeft.splice(gemIndex, 1);
    state.gemsHeld++;
    sound.playGem();
  }
}

function checkCatch(now) {
  if (now < state.invulnerableUntil || state.screen !== 'play') return;
  const caught = state.sentries.some((s) => s.x === state.player.x && s.y === state.player.y);
  if (!caught) return;
  state.catches++;
  state.penaltySeconds += CATCH_PENALTY_S;
  state.invulnerableUntil = now + 2200;
  state.walkQueue = [];
  sound.playCaught();
  say(`An ember sentry caught you: +${CATCH_PENALTY_S}s`, now, 3000);
  // Knocked back to the vault door, keys and chart kept — a wrong turn costs.
  state.player.x = state.vault.entry.x;
  state.player.y = state.vault.entry.y;
  state.player.rx = state.player.x;
  state.player.ry = state.player.y;
  state.trail = [{ x: state.player.x, y: state.player.y }];
  updateCompass();
}

function winRun(now) {
  state.screen = 'won';
  state.walkQueue = [];
  sound.playWin();
}

function stepSentries(now) {
  if (now - state.lastSentryStep < SENTRY_STEP_MS) return;
  state.lastSentryStep = now;
  for (const sentry of state.sentries) {
    const options = openNeighbours(state.vault.grid, sentry.x, sentry.y);
    if (options.length === 0) continue;
    // Sentries drift, but lean toward the lantern when it is close.
    const nearPlayer = Math.abs(sentry.x - state.player.x) + Math.abs(sentry.y - state.player.y) <= 4;
    let choice;
    if (nearPlayer && state.sentryRng.next() < 0.62) {
      const path = pathBetween(state.vault.grid, sentry, state.player);
      choice = path && path.length > 1 ? path[1] : state.sentryRng.pick(options);
    } else {
      choice = state.sentryRng.pick(options);
    }
    sentry.from = { x: sentry.x, y: sentry.y };
    sentry.to = { x: choice.x, y: choice.y };
    sentry.x = choice.x; sentry.y = choice.y;
    sentry.started = now;
  }
  checkCatch(now);
}

function update(now) {
  if (state.frozen || state.paused) return;
  if (state.screen === 'play') {
    state.elapsed = (now - state.runStartedAt) / 1000 + state.penaltySeconds;
    if (state.stepTo) {
      const t = Math.min(1, (now - state.stepStarted) / state.stepDuration);
      const ease = t * t * (3 - 2 * t);
      state.player.rx = state.stepFrom.x + (state.stepTo.x - state.stepFrom.x) * ease;
      state.player.ry = state.stepFrom.y + (state.stepTo.y - state.stepFrom.y) * ease;
      if (t >= 1) arrive(now);
    } else if (input.heldDirection()) {
      tryStep(input.heldDirection(), now);
    }
    stepSentries(now);
  }
  for (const sentry of state.sentries) {
    const t = Math.min(1, (now - sentry.started) / SENTRY_STEP_MS);
    sentry.rx = sentry.from.x + (sentry.to.x - sentry.from.x) * t;
    sentry.ry = sentry.from.y + (sentry.to.y - sentry.from.y) * t;
  }
}

function confirm(now) {
  sound.ensureAudio();
  if (state.screen === 'title') { startDepth(state.level, state.seed); beginRun(now); }
  else if (state.screen === 'won') {
    if (state.level < LEVELS.length - 1) { startDepth(state.level + 1, state.seed); beginRun(now); }
    else { state.screen = 'title'; startDepth(0, state.seed + 1); }
  }
}

const input = attachInput(canvas, {
  onDirection: (dir) => { sound.ensureAudio(); queueDirection(dir, performance.now()); },
  onConfirm: () => confirm(performance.now()),
  onRestart: () => {
    if (state.screen === 'play' || state.screen === 'won') {
      startDepth(state.level, state.seed);
      beginRun(performance.now());
    }
  },
  onPause: () => { if (state.screen === 'play') state.paused = !state.paused; },
  onNewSeed: () => {
    if (state.screen === 'title') { startDepth(state.level, state.seed + 1); }
    else { startDepth(state.level, state.seed + 1); beginRun(performance.now()); }
  },
  onMute: () => { const muted = sound.toggleMute(); say(muted ? 'Sound off' : 'Sound on', performance.now(), 1400); },
  onHint: () => {
    // The lantern flares: the next stretch of the true route glows for a few
    // seconds, at a price — help is never free in the vault.
    if (state.screen !== 'play' || state.paused || !state.compass) return;
    const now = performance.now();
    const path = pathBetween(state.vault.grid, state.player, state.compass);
    if (!path) return;
    state.hintPath = path.slice(1, 14);
    state.hintUntil = now + 3200;
    state.penaltySeconds += 5;
    sound.playGem();
    say('Lantern flare: route revealed (+5s)', now, 2200);
  },
  onAnyKey: () => sound.ensureAudio(),
  onPointer: (px, py) => {
    sound.ensureAudio();
    const now = performance.now();
    if (state.screen === 'title') {
      const button = state.titleButtons.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      if (button) {
        state.level = button.level;
        sound.playClick();
        startDepth(state.level, state.seed);
        beginRun(now);
      }
      return;
    }
    if (state.screen === 'won') { confirm(now); return; }
    if (state.screen !== 'play' || state.paused) return;
    const cell = boardCellAt(px, py, state.vault.grid.length);
    if (!cell) return;
    const path = pathBetween(state.vault.grid, state.player, cell);
    if (path && path.length > 1) {
      state.walkQueue = path.slice(1);
      if (!state.stepTo) {
        const next = state.walkQueue.shift();
        tryStep({ x: next.x - state.player.x, y: next.y - state.player.y }, now);
      }
    }
  },
});
input.trackShift();

const request = shotRequest(window.location.search);
if (request) {
  stageShot(state, request, startDepth);
} else {
  startDepth(0, 7);
  state.screen = 'title';
  const cells = state.vault.grid.length;
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) state.explored.add(`${x},${y}`);
}

function frame(now) {
  update(now);
  drawGame(ctx, state, state.frozen ? 1200 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
