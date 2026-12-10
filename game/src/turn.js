/* game/src/turn.js */
/** One keyboard turn: move, bump interact, region travel, mist damage, win on return. */
import { COLS, ROWS, TILE } from './config.js';
import { entityAt, tileAt, hasGear, pushLog } from './world.js';
import { walkable } from './mapgen.js';
import { beginEncounter, tryGoal, die, win, resolveChoice } from './combat.js';

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
};

export function handleKey(state, key) {
  if (state.mode === 'title') {
    if (key === 'Enter' || key === ' ') { state.mode = 'play'; pushLog(state, 'You step onto the Trailhead.'); return true; }
    if (key === 'c' || key === 'C') { state._showCredits = !state._showCredits; return true; }
    if (key === 'n' || key === 'N') return 'newseed';
    return false;
  }
  if (state.mode === 'over') {
    if (key === 'Enter') { state.mode = 'title'; return true; }
    if (key === 'r' || key === 'R') return 'rerun';
    if (key === 'n' || key === 'N') return 'newseed';
    return false;
  }
  if (state.mode === 'encounter') {
    const n = parseInt(key, 10);
    if (n >= 1 && n <= (state.encounter?.choices.length || 0)) {
      const enemyRef = state.encounter.enemy;
      const wasBeast = enemyRef && enemyRef.kind === 'beast';
      resolveChoice(state, state.encounter.choices[n - 1].id);
      if (wasBeast && enemyRef.hp <= 0 && state.mode === 'play') {
        state.player.questDone = true;
        state.player.returning = true;
        state.regions[enemyRef.region].changed = true;
        pushLog(state, 'Beast falls. The pass remembers — descend.');
      }
      return true;
    }
    return false;
  }
  if (state.mode !== 'play') return false;

  if (key === '.') {
    state.player.turns++;
    mistTick(state);
    return true;
  }
  const d = DIRS[key];
  if (!d) return false;
  tryMove(state, d[0], d[1]);
  return true;
}

function mistTick(state) {
  const t = tileAt(state, state.player.region, state.player.x, state.player.y);
  if (t === TILE.MIST && !hasGear(state, 'dawn_lens')) {
    state.player.hp = Math.max(0, state.player.hp - 1);
    pushLog(state, 'Cold mist bites (−1 HP). Dawn Lens would spare you.');
    if (state.player.hp <= 0) die(state, 'Lost in the mist.');
  }
}

function tryMove(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const region = p.region;
  const here = tileAt(state, region, p.x, p.y);

  // Door travel: standing on door (or adjacent edge) and stepping outward
  if (dx < 0 && region > 0 && (here === TILE.DOOR || p.x <= 2)) {
    if (nx < 1 || here === TILE.DOOR) return travel(state, region - 1, 'west');
  }
  if (dx > 0 && region < 8 && (here === TILE.DOOR || p.x >= COLS - 3)) {
    if (nx >= COLS - 1 || here === TILE.DOOR) return travel(state, region + 1, 'east');
  }

  if (ny < 0 || ny >= ROWS || nx < 0 || nx >= COLS) return;
  const tile = tileAt(state, region, nx, ny);
  if (!walkable(tile)) {
    pushLog(state, 'Stone blocks the way.');
    return;
  }

  const ent = entityAt(state, region, nx, ny);
  if (ent) return bump(state, ent);

  p.x = nx; p.y = ny;
  p.turns++;
  mistTick(state);

  if (p.questDone && p.returning && p.region === 0) {
    win(state, `You bring word of ${state.quest.goalName} home. The changed pass is behind you.`);
  }
}

function travel(state, newRegion, from) {
  const p = state.player;
  const dest = state.regions[newRegion];
  if (from === 'east') {
    p.x = dest.entryPos.x;
    p.y = dest.entryPos.y;
  } else {
    p.x = dest.exitPos.x;
    p.y = dest.exitPos.y;
  }
  p.region = newRegion;
  p.visited.add(newRegion);
  p.turns++;
  if (dest.changed) {
    pushLog(state, `Region ${newRegion + 1} · ${dest.name} — the pass has CHANGED since you climbed.`);
  } else {
    pushLog(state, `Enter region ${newRegion + 1}: ${dest.name}.`);
  }
  if (p.questDone && p.returning && p.region === 0) {
    win(state, `You bring word of ${state.quest.goalName} home. The changed pass is behind you.`);
    return;
  }
  mistTick(state);
}

function bump(state, ent) {
  if (ent.kind === 'clue') {
    pushLog(state, 'CLUE: ' + ent.text);
    return;
  }
  if (ent.kind === 'gear') {
    if (!state.player.gear.includes(ent.gearId)) {
      state.player.gear.push(ent.gearId);
      state.player.inventoryNames.push(ent.name);
      pushLog(state, `Picked up ${ent.name}: ${ent.desc}`);
    }
    ent.hp = 0;
    state.regions[ent.region].changed = true;
    state.player.turns++;
    return;
  }
  if (ent.kind === 'enemy') {
    beginEncounter(state, ent);
    return;
  }
  if (ent.kind === 'relic' || ent.kind === 'curse' || ent.kind === 'beast') {
    tryGoal(state, ent);
    return;
  }
}

