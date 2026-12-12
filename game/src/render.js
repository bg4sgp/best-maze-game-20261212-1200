// All drawing: the vault board under lantern light, the map that fills in as
// you explore, the run's timer and step count, and the title / victory cards.

import { BOARD, LEVELS, PANEL, SIGHT_RADIUS, VIEW } from './config.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export const cellSize = (cells) => BOARD.size / cells;
export const cellCenter = (cells, x, y) => {
  const s = cellSize(cells);
  return { px: BOARD.x + (x + 0.5) * s, py: BOARD.y + (y + 0.5) * s, s };
};
export const formatTime = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelCard(ctx, x, y, w, h, theme) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(10,22,28,0.82)';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x, y, w, h, 16);
  ctx.strokeStyle = 'rgba(255,217,138,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.accent;
  ctx.fillRect(x + 18, y, 54, 3);
}

function drawBackdrop(ctx, theme, now) {
  const grad = ctx.createRadialGradient(430, 380, 120, 640, 380, 980);
  grad.addColorStop(0, theme.floorA);
  grad.addColorStop(0.55, theme.deep);
  grad.addColorStop(1, '#05090d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting motes in the lantern haze.
  ctx.fillStyle = 'rgba(255,230,170,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 173.3 + Math.sin(now / 2400 + i) * 14) % VIEW.width;
    const y = (i * 97.7 + ((now / 90 + i * 31) % 60)) % VIEW.height;
    ctx.globalAlpha = 0.10 + 0.10 * Math.sin(now / 900 + i * 1.7);
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHeader(ctx, state) {
  const theme = LEVELS[state.level].theme;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = `700 30px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.fillText('Lantern of the Sunken Vault', 34, 40);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,240,205,0.75)';
  ctx.fillText(`Depth ${state.level + 1} of ${LEVELS.length} · ${LEVELS[state.level].name} · seed ${state.seed}`, 36, 68);
  // Objective pill, top right.
  const keysLeft = state.vault.keys.length - state.keysHeld;
  const label = state.screen === 'title' ? 'Find every sun-key, then reach the golden gate'
    : keysLeft > 0 ? `Objective: gather ${keysLeft} more sun-key${keysLeft > 1 ? 's' : ''}, then open the gate`
    : 'Objective: the gate stands open — reach the golden gate!';
  ctx.font = `600 15px ${FONT}`;
  const w = ctx.measureText(label).width + 36;
  roundRect(ctx, VIEW.width - 34 - w, 22, w, 38, 19);
  ctx.fillStyle = 'rgba(10,22,28,0.78)';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(label, VIEW.width - 34 - w / 2, 42);
  ctx.textAlign = 'left';
}

// The board: explored stone in warm light, unvisited corridors as dark
// silhouettes your map has not earned yet, walls with a lit top edge.
function drawBoard(ctx, state, now) {
  const { vault } = state;
  const theme = LEVELS[state.level].theme;
  const cells = vault.grid.length;
  const s = cellSize(cells);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.size + 16, BOARD.size + 16, 18);
  ctx.fillStyle = '#08141a';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.size + 16, BOARD.size + 16, 18);
  ctx.strokeStyle = 'rgba(255,217,138,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.size, BOARD.size, 12);
  ctx.clip();
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const explored = state.explored.has(`${x},${y}`);
      const near = Math.hypot(x - state.player.x, y - state.player.y) <= SIGHT_RADIUS;
      ctx.fillStyle = !explored ? '#10262e' : (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(BOARD.x + x * s, BOARD.y + y * s, s + 0.5, s + 0.5);
      if (explored && !near && state.screen !== 'title') {
        ctx.fillStyle = 'rgba(4,12,16,0.28)';
        ctx.fillRect(BOARD.x + x * s, BOARD.y + y * s, s + 0.5, s + 0.5);
      }
      if (explored) { // worn stone flecks, fixed per cell
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        const fx = BOARD.x + x * s + ((x * 37 + y * 17) % 10) / 10 * s;
        const fy = BOARD.y + y * s + ((x * 13 + y * 29) % 10) / 10 * s;
        ctx.fillRect(fx, fy, 2.4, 2.4);
      }
    }
  }
  // Breadcrumb trail of where the lantern has been.
  ctx.fillStyle = 'rgba(255,217,138,0.55)';
  state.trail.forEach((p, i) => {
    const c = cellCenter(cells, p.x, p.y);
    ctx.globalAlpha = 0.12 + 0.5 * (i / Math.max(1, state.trail.length));
    ctx.beginPath(); ctx.arc(c.px, c.py, Math.max(2, s * 0.09), 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  // Lantern-flare hint: the revealed stretch of the true route.
  if (state.hintPath && now < state.hintUntil) {
    ctx.fillStyle = '#ffd166';
    state.hintPath.forEach((p, i) => {
      const c = cellCenter(cells, p.x, p.y);
      ctx.globalAlpha = 0.95 - i * 0.055;
      ctx.beginPath(); ctx.arc(c.px, c.py, Math.max(3, s * 0.13), 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  drawWalls(ctx, state);
  drawGate(ctx, state, now);
  for (const gem of state.gemsLeft) drawGem(ctx, cells, gem, now);
  for (const key of state.keysLeft) drawSunKey(ctx, cells, key, now);
  drawEntry(ctx, state);
  for (const sentry of state.sentries) drawSentry(ctx, cells, sentry, now);
  drawPlayer(ctx, state, now);
  ctx.restore();
}

function drawWalls(ctx, state) {
  const { vault } = state;
  const theme = LEVELS[state.level].theme;
  const cells = vault.grid.length;
  const s = cellSize(cells);
  const thick = Math.max(4, s * 0.20);
  ctx.lineCap = 'round';
  const segment = (x1, y1, x2, y2, explored) => {
    ctx.strokeStyle = explored ? theme.wall : 'rgba(96,148,156,0.45)';
    ctx.lineWidth = thick;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (explored) {
      ctx.strokeStyle = theme.wallTop;
      ctx.lineWidth = Math.max(1.6, thick * 0.34);
      ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.22); ctx.lineTo(x2, y2 - thick * 0.22); ctx.stroke();
    }
  };
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const cell = vault.grid[y][x];
      const explored = state.explored.has(`${x},${y}`);
      const x0 = BOARD.x + x * s, y0 = BOARD.y + y * s;
      if (cell.walls.n) segment(x0, y0, x0 + s, y0, explored);
      if (cell.walls.w) segment(x0, y0, x0, y0 + s, explored);
      if (y === cells - 1 && cell.walls.s) segment(x0, y0 + s, x0 + s, y0 + s, explored);
      if (x === cells - 1 && cell.walls.e) segment(x0 + s, y0, x0 + s, y0 + s, explored);
    }
  }
}

function drawGate(ctx, state, now) {
  const cells = state.vault.grid.length;
  const { px, py, s } = cellCenter(cells, state.vault.gate.x, state.vault.gate.y);
  const open = state.keysLeft.length === 0;
  const pulse = 0.75 + 0.25 * Math.sin(now / 420);
  const halo = ctx.createRadialGradient(px, py, 2, px, py, s * 2.1);
  halo.addColorStop(0, `rgba(255,209,102,${0.55 * pulse})`);
  halo.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(px - s * 2.1, py - s * 2.1, s * 4.2, s * 4.2);
  // Golden arch with a sun disc; chained shut until every key is held.
  ctx.fillStyle = open ? '#ffe9a8' : '#c99b4a';
  roundRect(ctx, px - s * 0.34, py - s * 0.42, s * 0.68, s * 0.84, s * 0.30);
  ctx.fill();
  ctx.fillStyle = open ? '#fff7dd' : '#7a5a24';
  roundRect(ctx, px - s * 0.22, py - s * 0.30, s * 0.44, s * 0.72, s * 0.20);
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath(); ctx.arc(px, py - s * 0.08, s * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb454';
  ctx.lineWidth = Math.max(1.6, s * 0.045);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + now / 3000;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a) * s * 0.17, py - s * 0.08 + Math.sin(a) * s * 0.17);
    ctx.lineTo(px + Math.cos(a) * s * 0.24, py - s * 0.08 + Math.sin(a) * s * 0.24);
    ctx.stroke();
  }
  if (!open) {
    ctx.strokeStyle = '#3a2c12';
    ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath(); ctx.moveTo(px - s * 0.3, py + s * 0.18); ctx.lineTo(px + s * 0.3, py + s * 0.30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - s * 0.3, py + s * 0.30); ctx.lineTo(px + s * 0.3, py + s * 0.18); ctx.stroke();
  }
  ctx.font = `800 ${Math.max(10, s * 0.30)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.strokeStyle = 'rgba(20,12,0,0.8)';
  ctx.lineWidth = 3;
  const label = open ? 'EXIT · OPEN' : `EXIT · ${state.keysLeft.length} KEY${state.keysLeft.length > 1 ? 'S' : ''}`;
  const labelY = Math.max(BOARD.y + s * 0.34, py - s * 0.62);
  ctx.strokeText(label, px, labelY);
  ctx.fillText(label, px, labelY);
  ctx.textAlign = 'left';
}

function drawEntry(ctx, state) {
  const cells = state.vault.grid.length;
  const { px, py, s } = cellCenter(cells, state.vault.entry.x, state.vault.entry.y);
  ctx.strokeStyle = 'rgba(160,230,220,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.arc(px, py, s * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 ${Math.max(9, s * 0.26)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(190,240,232,0.9)';
  ctx.fillText('START', px, py + s * 0.62);
  ctx.textAlign = 'left';
}

function drawSunKey(ctx, cells, key, now) {
  const { px, py, s } = cellCenter(cells, key.x, key.y);
  const bob = Math.sin(now / 380 + key.x) * s * 0.05;
  const halo = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, s * 0.8);
  halo.addColorStop(0, 'rgba(255,217,138,0.65)');
  halo.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(px - s * 0.8, py - s * 0.8, s * 1.6, s * 1.6);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2.4, s * 0.10);
  ctx.beginPath(); ctx.arc(px - s * 0.12, py + bob, s * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + s * 0.03, py + bob);
  ctx.lineTo(px + s * 0.34, py + bob);
  ctx.moveTo(px + s * 0.24, py + bob);
  ctx.lineTo(px + s * 0.24, py + bob + s * 0.16);
  ctx.moveTo(px + s * 0.34, py + bob);
  ctx.lineTo(px + s * 0.34, py + bob + s * 0.20);
  ctx.stroke();
}

function drawGem(ctx, cells, gem, now) {
  const { px, py, s } = cellCenter(cells, gem.x, gem.y);
  const bob = Math.sin(now / 460 + gem.x * 2 + gem.y) * s * 0.04;
  const r = s * 0.20;
  ctx.fillStyle = '#7fe7dc';
  ctx.beginPath();
  ctx.moveTo(px, py + bob - r);
  ctx.lineTo(px + r * 0.72, py + bob);
  ctx.lineTo(px, py + bob + r);
  ctx.lineTo(px - r * 0.72, py + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(px, py + bob - r);
  ctx.lineTo(px + r * 0.36, py + bob - r * 0.1);
  ctx.lineTo(px, py + bob + r * 0.2);
  ctx.lineTo(px - r * 0.36, py + bob - r * 0.1);
  ctx.closePath(); ctx.fill();
}

function drawSentry(ctx, cells, sentry, now) {
  const s = cellSize(cells);
  const px = BOARD.x + (sentry.rx + 0.5) * s;
  const py = BOARD.y + (sentry.ry + 0.5) * s + Math.sin(now / 300 + sentry.phase) * s * 0.05;
  const halo = ctx.createRadialGradient(px, py, 1, px, py, s * 0.85);
  halo.addColorStop(0, 'rgba(255,110,64,0.55)');
  halo.addColorStop(1, 'rgba(255,110,64,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(px - s * 0.85, py - s * 0.85, s * 1.7, s * 1.7);
  // Ember wisp: teardrop flame body, two white eyes.
  ctx.fillStyle = '#ff7a45';
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.38);
  ctx.quadraticCurveTo(px + s * 0.30, py - s * 0.05, px + s * 0.24, py + s * 0.22);
  ctx.quadraticCurveTo(px, py + s * 0.38, px - s * 0.24, py + s * 0.22);
  ctx.quadraticCurveTo(px - s * 0.30, py - s * 0.05, px, py - s * 0.38);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(px, py + s * 0.10, s * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#40160a';
  ctx.beginPath(); ctx.arc(px - s * 0.09, py - s * 0.06, s * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + s * 0.09, py - s * 0.06, s * 0.045, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, state, now) {
  const cells = state.vault.grid.length;
  const s = cellSize(cells);
  const px = BOARD.x + (state.player.rx + 0.5) * s;
  const py = BOARD.y + (state.player.ry + 0.5) * s;
  const flicker = 0.92 + 0.08 * Math.sin(now / 130) * Math.sin(now / 47);
  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * SIGHT_RADIUS);
  glow.addColorStop(0, `rgba(255,224,150,${0.42 * flicker})`);
  glow.addColorStop(0.55, `rgba(255,190,90,${0.16 * flicker})`);
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * SIGHT_RADIUS, py - s * SIGHT_RADIUS, s * SIGHT_RADIUS * 2, s * SIGHT_RADIUS * 2);
  if (state.invulnerableUntil > now && Math.floor(now / 110) % 2 === 0) ctx.globalAlpha = 0.45;
  // The lantern keeper: teal cloak, hood, and the lantern held ahead.
  const bob = state.moving ? Math.abs(Math.sin(now / 90)) * s * 0.05 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.34, s * 0.26, s * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.42 - bob);
  ctx.quadraticCurveTo(px + s * 0.30, py - s * 0.10 - bob, px + s * 0.26, py + s * 0.34);
  ctx.quadraticCurveTo(px, py + s * 0.44, px - s * 0.26, py + s * 0.34);
  ctx.quadraticCurveTo(px - s * 0.30, py - s * 0.10 - bob, px, py - s * 0.42 - bob);
  ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(px, py - s * 0.16 - bob, s * 0.16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#134e4a';
  ctx.beginPath(); ctx.arc(px, py - s * 0.22 - bob, s * 0.19, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  const lx = px + state.player.face.x * s * 0.34;
  const ly = py + state.player.face.y * s * 0.20 + s * 0.08 - bob;
  ctx.fillStyle = '#5b4322';
  roundRect(ctx, lx - s * 0.11, ly - s * 0.15, s * 0.22, s * 0.30, s * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - s * 0.07, ly - s * 0.10, s * 0.14, s * 0.20, s * 0.04);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Compass needle toward the nearest objective, so a lost run still has hope.
  if (state.screen === 'play' && state.compass) {
    const a = Math.atan2(state.compass.y - state.player.y, state.compass.x - state.player.x);
    const cx = px + Math.cos(a) * s * 0.78;
    const cy = py + Math.sin(a) * s * 0.78;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,209,102,0.9)';
    ctx.beginPath();
    ctx.moveTo(s * 0.20, 0); ctx.lineTo(-s * 0.12, s * 0.11); ctx.lineTo(-s * 0.12, -s * 0.11);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// The right panel: the map that fills as you go, the counted run, the legend.
function drawPanel(ctx, state, now) {
  const theme = LEVELS[state.level].theme;
  panelCard(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, theme);
  const x = PANEL.x + 26;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('Vault map — fills as you explore', x, PANEL.y + 30);
  const exploredPct = Math.round((state.explored.size / (state.vault.grid.length ** 2)) * 100);
  ctx.font = `600 14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,240,205,0.72)';
  ctx.fillText(`${exploredPct}% charted`, x, PANEL.y + 56);
  drawMinimap(ctx, state, x, PANEL.y + 72, 252);
  drawRunStats(ctx, state, PANEL.x + 306, PANEL.y + 72);
  drawLegend(ctx, state, x, PANEL.y + 348);
  drawControls(ctx, state, x, PANEL.y + 482);
}

function drawMinimap(ctx, state, x, y, size) {
  const cells = state.vault.grid.length;
  const s = size / cells;
  roundRect(ctx, x - 6, y - 6, size + 12, size + 12, 12);
  ctx.fillStyle = 'rgba(4,14,18,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.30)';
  ctx.stroke();
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      if (!state.explored.has(`${cx},${cy}`)) continue;
      ctx.fillStyle = (cx + cy) % 2 === 0 ? '#1d5b63' : '#195059';
      ctx.fillRect(x + cx * s, y + cy * s, s + 0.4, s + 0.4);
    }
  }
  ctx.strokeStyle = 'rgba(190,240,232,0.85)';
  ctx.lineWidth = Math.max(1.2, s * 0.16);
  ctx.lineCap = 'round';
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      if (!state.explored.has(`${cx},${cy}`)) continue;
      const cell = state.vault.grid[cy][cx];
      const x0 = x + cx * s, y0 = y + cy * s;
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + s, y0); }
      if (cell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + s); }
      if (cy === cells - 1 && cell.walls.s) { ctx.moveTo(x0, y0 + s); ctx.lineTo(x0 + s, y0 + s); }
      if (cx === cells - 1 && cell.walls.e) { ctx.moveTo(x0 + s, y0); ctx.lineTo(x0 + s, y0 + s); }
      ctx.stroke();
    }
  }
  const dot = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + (cell.x + 0.5) * s, y + (cell.y + 0.5) * s, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const gem of state.gemsLeft) if (state.explored.has(`${gem.x},${gem.y}`)) dot(gem, '#7fe7dc', Math.max(2, s * 0.16));
  for (const key of state.keysLeft) dot(key, '#ffd166', Math.max(2.6, s * 0.22));
  dot(state.vault.gate, '#ffb454', Math.max(3.4, s * 0.30));
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x + (state.vault.gate.x + 0.5) * s, y + (state.vault.gate.y + 0.5) * s, Math.max(5, s * 0.42), 0, Math.PI * 2); ctx.stroke();
  dot(state.player, '#ffffff', Math.max(3, s * 0.26));
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + (state.player.x + 0.5) * s, y + (state.player.y + 0.5) * s, Math.max(4.4, s * 0.36), 0, Math.PI * 2); ctx.stroke();
}

function statRow(ctx, x, y, label, value, sub) {
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,240,205,0.62)';
  ctx.fillText(label.toUpperCase(), x, y);
  ctx.font = `800 34px ${FONT}`;
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(value, x, y + 30);
  if (sub) {
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,240,205,0.62)';
    ctx.fillText(sub, x, y + 56);
  }
}

function drawRunStats(ctx, state, x, y) {
  statRow(ctx, x, y + 8, 'Time', formatTime(state.elapsed), `par ${formatTime(state.vault.parSeconds)}`);
  statRow(ctx, x, y + 92, 'Steps', String(state.steps), `par ${state.vault.parSteps} steps`);
  const keyPips = state.vault.keys.map((_, i) => (i < state.keysHeld ? '●' : '○')).join(' ');
  statRow(ctx, x, y + 176, 'Sun-keys', `${state.keysHeld} / ${state.vault.keys.length}`, keyPips);
  statRow(ctx, x + 128, y + 176, 'Gems', `${state.gemsHeld} / ${state.vault.gems.length}`, state.catches ? `caught ×${state.catches} (+${state.catches * 10}s)` : 'never caught');
}

function drawLegend(ctx, state, x, y) {
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Legend', x, y);
  const items = [
    ['#ffffff', 'You, the lantern keeper'],
    ['#ffb454', 'Golden gate — the way out'],
    ['#ffd166', 'Sun-key — opens the gate'],
    ['#7fe7dc', 'Tide-gem — worth gathering'],
    ['#ff7a45', 'Ember sentry — touch costs +10s'],
  ];
  ctx.font = `500 14.5px ${FONT}`;
  items.forEach(([color, text], i) => {
    const iy = y + 24 + i * 22;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x + 8, iy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,244,220,0.92)';
    ctx.fillText(text, x + 26, iy);
  });
}

function drawControls(ctx, state, x, y) {
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Controls', x, y);
  const lines = [
    'WASD / arrow keys — walk the corridors',
    'Mouse click — pathfind to that corridor',
    'Shift — hurry · H — lantern flare hint (+5s)',
    'R — restart · P — pause · N — new seed · M — sound',
  ];
  ctx.font = `500 14.5px ${FONT}`;
  ctx.fillStyle = 'rgba(255,244,220,0.88)';
  lines.forEach((line, i) => ctx.fillText(line, x, y + 24 + i * 22));
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(4,12,16,0.64)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText('· A MAZE OF FIVE DROWNED DEPTHS ·', cx, 168);
  ctx.fillStyle = '#fff3d6';
  ctx.font = `800 64px ${SERIF}`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 16;
  ctx.fillText('Lantern of the', cx, 224);
  ctx.fillText('Sunken Vault', cx, 292);
  ctx.shadowBlur = 0;
  ctx.font = `500 19px ${FONT}`;
  ctx.fillStyle = 'rgba(255,244,220,0.95)';
  ctx.fillText('Carry your lantern through flooded stone. Gather every sun-key,', cx, 352);
  ctx.fillText('chart the map as you go, dodge the ember sentries — and reach the golden gate.', cx, 380);
  // Depth picker buttons (clickable; Enter starts the chosen depth).
  state.titleButtons = LEVELS.map((level, i) => {
    const w = 196, h = 64, gap = 14;
    const x = cx - (LEVELS.length * w + (LEVELS.length - 1) * gap) / 2 + i * (w + gap);
    const y = 428;
    const chosen = i === state.level;
    roundRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = chosen ? 'rgba(255,180,84,0.92)' : 'rgba(10,22,28,0.85)';
    ctx.fill();
    ctx.strokeStyle = chosen ? '#ffe9a8' : 'rgba(255,217,138,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = chosen ? '#3a2408' : '#ffe9b8';
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(`Depth ${i + 1}`, x + w / 2, y + 20);
    ctx.font = `600 13.5px ${FONT}`;
    ctx.fillText(level.name, x + w / 2, y + 42);
    return { x, y, w, h, level: i };
  });
  const pulse = 0.72 + 0.28 * Math.sin(now / 480);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 22px ${FONT}`;
  ctx.fillText('Press ENTER or click a depth to descend', cx, 548);
  ctx.globalAlpha = 1;
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = 'rgba(255,244,220,0.8)';
  ctx.fillText('WASD / arrows to walk · mouse click to pathfind · Shift to hurry · every run timed and counted', cx, 590);
  ctx.textAlign = 'left';
}

export function starCount(state) {
  let stars = 1;
  if (state.elapsed <= state.vault.parSeconds) stars++;
  if (state.steps <= state.vault.parSteps && state.gemsHeld >= Math.ceil(state.vault.gems.length / 2)) stars++;
  return stars;
}

function drawVictory(ctx, state, now) {
  ctx.fillStyle = 'rgba(4,12,16,0.52)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 560, h = 430;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  panelCard(ctx, x, y, w, h, LEVELS[state.level].theme);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText(`DEPTH ${state.level + 1} · ${LEVELS[state.level].name.toUpperCase()}`, cx, y + 44);
  ctx.fillStyle = '#fff3d6';
  ctx.font = `800 46px ${SERIF}`;
  ctx.fillText('The gate swings open!', cx, y + 92);
  const stars = starCount(state);
  ctx.font = '44px ' + FONT;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(255,240,205,0.25)';
    ctx.fillText('★', cx + (i - 1) * 58, y + 148);
  }
  const rows = [
    ['Time', `${formatTime(state.elapsed)}  (par ${formatTime(state.vault.parSeconds)})`],
    ['Steps', `${state.steps}  (par ${state.vault.parSteps})`],
    ['Sun-keys', `${state.keysHeld} / ${state.vault.keys.length}`],
    ['Tide-gems', `${state.gemsHeld} / ${state.vault.gems.length}`],
    ['Map charted', `${Math.round((state.explored.size / (state.vault.grid.length ** 2)) * 100)}%`],
    ['Sentry catches', state.catches === 0 ? 'none — a clean run' : `${state.catches} (+${state.catches * 10}s)`],
  ];
  ctx.font = `600 17px ${FONT}`;
  rows.forEach(([label, value], i) => {
    const ry = y + 196 + i * 30;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,240,205,0.65)';
    ctx.fillText(label, x + 70, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(value, x + w - 70, ry);
  });
  ctx.textAlign = 'center';
  const last = state.level === LEVELS.length - 1;
  const pulse = 0.72 + 0.28 * Math.sin(now / 480);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(last ? 'You reached the Heart of the Vault — ENTER for a new run' : 'ENTER — descend to the next depth', cx, y + h - 36);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawGame(ctx, state, now) {
  const theme = LEVELS[state.level].theme;
  drawBackdrop(ctx, theme, now);
  drawHeader(ctx, state);
  drawBoard(ctx, state, now);
  drawPanel(ctx, state, now);
  if (state.message && now < state.messageUntil && state.screen === 'play') {
    // Event toast floating over the board's lower edge.
    ctx.font = `700 16.5px ${FONT}`;
    const w = ctx.measureText(state.message).width + 40;
    const x = BOARD.x + (BOARD.size - w) / 2;
    const y = BOARD.y + BOARD.size - 46;
    roundRect(ctx, x, y, w, 36, 18);
    ctx.fillStyle = 'rgba(8,20,26,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.message, BOARD.x + BOARD.size / 2, y + 19);
    ctx.textAlign = 'left';
  }
  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'won') drawVictory(ctx, state, now);
  if (state.paused && state.screen === 'play') {
    ctx.fillStyle = 'rgba(4,12,16,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = `800 44px ${SERIF}`;
    ctx.fillText('Paused — the lantern waits', VIEW.width / 2, VIEW.height / 2);
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Press P to keep exploring', VIEW.width / 2, VIEW.height / 2 + 44);
    ctx.textAlign = 'left';
  }
}
