// Every sound is synthesized with WebAudio — no audio files, nothing loaded.
// A soft vault drone underfoot, stone-soft steps, and bright chimes for the
// sun-keys and the gate.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startDrone();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, { type = 'sine', dur = 0.2, gain = 0.15, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function startDrone() {
  // Two detuned low sines through a slow swell — the vault breathing.
  for (const freq of [73.4, 110.2]) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    env.gain.value = 0.028;
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain).connect(env.gain);
    osc.connect(env).connect(master);
    osc.start();
    lfo.start();
  }
}

export const playStep = (n) => tone(190 + (n % 2) * 26, { type: 'triangle', dur: 0.07, gain: 0.045, slide: -60 });
export const playBump = () => tone(96, { type: 'square', dur: 0.09, gain: 0.05, slide: -30 });
export const playGem = () => { tone(1318, { dur: 0.16, gain: 0.09 }); tone(1975, { dur: 0.22, gain: 0.06, delay: 0.05 }); };
export const playKey = () => [880, 1174, 1568].forEach((f, i) => tone(f, { dur: 0.3, gain: 0.1, delay: i * 0.09 }));
export const playGateOpen = () => { tone(196, { type: 'sawtooth', dur: 0.7, gain: 0.05, slide: 196 }); [523, 659, 784].forEach((f, i) => tone(f, { dur: 0.5, gain: 0.09, delay: 0.15 + i * 0.12 })); };
export const playCaught = () => tone(340, { type: 'sawtooth', dur: 0.4, gain: 0.11, slide: -210 });
export const playWin = () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, { dur: 0.55, gain: 0.11, delay: i * 0.13 }));
export const playClick = () => tone(740, { type: 'triangle', dur: 0.06, gain: 0.06 });
