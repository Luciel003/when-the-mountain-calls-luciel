/* game/src/render.js */
/** ASCII canvas renderer: HUD panel + map + encounter/title/over overlays. */
import { COLS, ROWS, CELL, COLORS, FONT, TILE } from './config.js';

const HUD_LINES = 9;
export const CANVAS_W = COLS * CELL;
export const CANVAS_H = (ROWS + HUD_LINES + 1) * CELL;

export function resizeCanvas(canvas) {
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
}

function clear(ctx) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function text(ctx, s, x, y, color, align = 'left') {
  ctx.fillStyle = color || COLORS.text;
  ctx.font = FONT;
  ctx.textBaseline = 'top';
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
}

function tileColor(ch) {
  if (ch === TILE.WALL) return COLORS.wall;
  if (ch === TILE.MIST) return COLORS.mist;
  if (ch === TILE.DOOR) return COLORS.door;
  if (ch === TILE.FLOOR) return COLORS.floor;
  return COLORS.dim;
}

export function draw(ctx, state) {
  clear(ctx);
  if (state.mode === 'title') return drawTitle(ctx, state);
  drawHud(ctx, state);
  drawMap(ctx, state);
  if (state.mode === 'encounter') drawEncounter(ctx, state);
  if (state.mode === 'over') drawOver(ctx, state);
}

function drawTitle(ctx, state) {
  text(ctx, 'WHEN THE MOUNTAIN CALLS', CANVAS_W / 2, 80, COLORS.accent, 'center');
  text(ctx, 'an ASCII roguelike of nine seeded regions', CANVAS_W / 2, 110, COLORS.dim, 'center');
  text(ctx, 'One @ · one quest · gear that opens the way', CANVAS_W / 2, 140, COLORS.text, 'center');
  text(ctx, `Seed: ${state.seedStr}   Quest: ${state.quest.title}`, CANVAS_W / 2, 190, COLORS.warn, 'center');
  text(ctx, 'Enter / Space — begin     N — new seed     C — credits', CANVAS_W / 2, 240, COLORS.ok, 'center');
  text(ctx, 'Move: arrows / WASD   Wait: .   Interact: bump', CANVAS_W / 2, 270, COLORS.dim, 'center');
  if (state._showCredits) {
    text(ctx, 'Art: pure ASCII glyphs (no external pack). Font: system monospace.', CANVAS_W / 2, 320, COLORS.dim, 'center');
    text(ctx, 'Original work for make.fun — When the Mountain Calls.', CANVAS_W / 2, 340, COLORS.dim, 'center');
    text(ctx, 'Credits — Luciel / Make.fun Race agent', CANVAS_W / 2, 360, COLORS.text, 'center');
  }
  // Preview a mid band of region 0 so rooms (not only top wall) show
  const y0 = 400;
  text(ctx, 'Trailhead preview:', 40, y0, COLORS.dim);
  const g = state.regions[0].grid;
  const startY = Math.max(0, Math.min(ROWS - 8, state.regions[0].rooms[0].cy - 3));
  for (let y = 0; y < 8; y++) {
    let line = '';
    for (let x = 0; x < COLS; x++) line += g[startY + y][x];
    text(ctx, line, 40, y0 + 18 + y * 14, COLORS.wall);
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  const q = state.quest;
  const gear = p.inventoryNames.length ? p.inventoryNames.join(', ') : '(none)';
  const lines = [
    `WHEN THE MOUNTAIN CALLS   seed ${state.seedStr}`,
    `Region ${p.region + 1}/9 · ${state.regions[p.region].name}${state.regions[p.region].changed ? ' [CHANGED]' : ''}`,
    `Quest: ${q.title}`,
    `Clue: ${q.clue}`,
    `Gear: ${gear}`,
    `HP ${p.hp}/${p.maxHp}   turns ${p.turns}${p.questDone ? '   QUEST DONE — return to Trailhead' : ''}`,
    state.message || '',
    '────────────────────────────────────────',
  ];
  lines.forEach((ln, i) => {
    const col = i === 3 ? COLORS.warn : i === 4 ? COLORS.ok : i === 6 ? COLORS.accent : COLORS.text;
    text(ctx, ln.slice(0, 90), 8, 4 + i * 16, col);
  });
}

function drawMap(ctx, state) {
  const originY = HUD_LINES * CELL;
  const region = state.regions[state.player.region];
  const grid = region.grid;
  // Changed pass: tint + bone marks already in grid; draw mist as heavier
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = grid[y][x];
      const px = x * CELL;
      const py = originY + y * CELL;
      ctx.fillStyle = COLORS.mapBg;
      ctx.fillRect(px, py, CELL, CELL);
      let drawCh = ch;
      let col = tileColor(ch);
      if (region.changed && ch === TILE.FLOOR && ((x + y) % 7 === 0)) {
        drawCh = ':';
        col = COLORS.danger;
      }
      text(ctx, drawCh, px + 2, py + 1, col);
    }
  }
  // entities
  for (const e of state.entities) {
    if (e.region !== state.player.region || e.hp <= 0) continue;
    const col = e.kind === 'enemy' || e.kind === 'beast' ? COLORS.enemy
      : e.kind === 'gear' || e.kind === 'relic' ? COLORS.item
      : e.kind === 'clue' ? COLORS.accent
      : COLORS.warn;
    text(ctx, e.glyph, e.x * CELL + 2, originY + e.y * CELL + 1, col);
  }
  // player @
  const p = state.player;
  text(ctx, '@', p.x * CELL + 2, originY + p.y * CELL + 1, COLORS.player);
  // footer log
  const fy = originY + ROWS * CELL + 2;
  text(ctx, (state.log[0] || '').slice(0, 88), 8, fy, COLORS.dim);
  text(ctx, 'Art: ASCII glyphs · Credits: Luciel / make.fun', 8, fy + 16, COLORS.dim);
}

function drawEncounter(ctx, state) {
  const enc = state.encounter;
  if (!enc) return;
  const x = 80, y = 160, w = CANVAS_W - 160, h = 280;
  ctx.fillStyle = 'rgba(10,14,22,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.accent;
  ctx.strokeRect(x, y, w, h);
  text(ctx, 'ENCOUNTER — choose a tactic', x + 16, y + 12, COLORS.warn);
  text(ctx, enc.text, x + 16, y + 40, COLORS.text);
  enc.choices.forEach((c, i) => {
    text(ctx, `[${i + 1}] ${c.label}  —  ${c.hint}`, x + 16, y + 80 + i * 28, COLORS.ok);
  });
  text(ctx, 'Press 1–' + enc.choices.length + ' to act', x + 16, y + h - 32, COLORS.dim);
}

function drawOver(ctx, state) {
  const x = 100, y = 180, w = CANVAS_W - 200, h = 220;
  ctx.fillStyle = 'rgba(10,14,22,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = state.outcome === 'won' ? COLORS.ok : COLORS.danger;
  ctx.strokeRect(x, y, w, h);
  text(ctx, state.outcome === 'won' ? 'YOU SETTLED THE CALL' : 'DEATH ON THE PASS', x + 20, y + 24,
    state.outcome === 'won' ? COLORS.ok : COLORS.danger);
  text(ctx, state.outcomeText, x + 20, y + 60, COLORS.text);
  text(ctx, `Seed ${state.seedStr} · turns ${state.player.turns} · quest ${state.quest.kind}`, x + 20, y + 100, COLORS.dim);
  text(ctx, 'R — new run with same seed pattern   N — fresh seed   Enter — title', x + 20, y + 150, COLORS.ok);
  text(ctx, 'Credits: ASCII art · Luciel · make.fun When the Mountain Calls', x + 20, y + 180, COLORS.dim);
}

