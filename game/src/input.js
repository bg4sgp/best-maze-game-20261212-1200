// Keyboard and mouse: held directions walk cell to cell, a click on a
// corridor pathfinds there, and the title's depth buttons answer the mouse.

import { BOARD, VIEW } from './config.js';

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
};

export function attachInput(canvas, hooks) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      hooks.onDirection(KEY_DIRS[event.code]);
    }
    if (event.code === 'Enter' || event.code === 'Space') { event.preventDefault(); hooks.onConfirm(); }
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyN') hooks.onNewSeed();
    if (event.code === 'KeyM') hooks.onMute();
    if (event.code === 'KeyH') hooks.onHint();
    hooks.onAnyKey();
  });
  window.addEventListener('keyup', (event) => {
    const i = held.indexOf(event.code);
    if (i >= 0) held.splice(i, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const py = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    hooks.onPointer(px, py);
  });
  return {
    heldDirection() {
      const code = held[held.length - 1];
      return code ? KEY_DIRS[code] : null;
    },
    hurrying: () => held.includes('ShiftLeft') || held.includes('ShiftRight')
      || window.__lanternShift === true,
    trackShift() {
      window.addEventListener('keydown', (e) => { if (e.key === 'Shift') window.__lanternShift = true; });
      window.addEventListener('keyup', (e) => { if (e.key === 'Shift') window.__lanternShift = false; });
    },
  };
}

export function boardCellAt(px, py, cells) {
  const s = BOARD.size / cells;
  const x = Math.floor((px - BOARD.x) / s);
  const y = Math.floor((py - BOARD.y) / s);
  if (x < 0 || y < 0 || x >= cells || y >= cells) return null;
  return { x, y };
}
