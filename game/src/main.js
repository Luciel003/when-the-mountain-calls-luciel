/* game/src/main.js */
/** Boot: canvas, input, shot modes, game loop for When the Mountain Calls. */
import { createRun } from './world.js';
import { draw, resizeCanvas } from './render.js';
import { handleKey } from './turn.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
resizeCanvas(canvas);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = params.get('seed') || 'mountain-1';

let state = shot ? buildShot(shot, seedParam) : createRun(seedParam);

function announce() {
  if (!status) return;
  const p = state.player;
  status.textContent = `Region ${p.region + 1}, HP ${p.hp}, ${state.message || state.mode}`;
}

function frame() {
  draw(ctx, state);
  announce();
}

function newSeed() {
  const s = String(Math.floor(Math.random() * 1e9));
  state = createRun(s);
  frame();
}

function rerun() {
  state = createRun(state.seedStr);
  state.mode = 'play';
  frame();
}

window.addEventListener('keydown', (ev) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
  const r = handleKey(state, ev.key);
  if (r === 'newseed') newSeed();
  else if (r === 'rerun') rerun();
  else if (r) frame();
});

frame();

// Expose for headless screenshot scripts
window.__MTC__ = { getState: () => state, setState: (s) => { state = s; frame(); }, frame, buildShot };

