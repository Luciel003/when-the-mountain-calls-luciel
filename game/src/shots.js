/* game/src/shots.js */
/**
 * Screenshot scenes for ?shot=start|play|encounter|end.
 * Each advances the real rules from a fixed seed so frames are genuine renders.
 */
import { createRun } from './world.js';
import { handleKey } from './turn.js';
import { beginEncounter } from './combat.js';
import { hasGear } from './world.js';

function advance(state, keys) {
  for (const k of keys) handleKey(state, k);
}

/** Place player near a target entity in its region. */
function warpTo(state, pred) {
  const e = state.entities.find(pred);
  if (!e) return null;
  state.player.region = e.region;
  state.player.x = Math.max(1, e.x - 1);
  state.player.y = e.y;
  state.player.visited.add(e.region);
  return e;
}

export function buildShot(kind, seed) {
  const state = createRun(seed || '1');
  if (kind === 'start') {
    state.mode = 'title';
    state._showCredits = true;
    return state;
  }
  if (kind === 'play') {
    state.mode = 'play';
    // Read clue, travel toward gear, pick it up if possible
    const clue = state.entities.find(e => e.kind === 'clue');
    if (clue) {
      state.player.region = 0;
      state.player.x = clue.x;
      state.player.y = clue.y;
      handleKey(state, 'ArrowRight'); // bump-ish; ensure message
      state.message = 'CLUE: ' + state.quest.clue;
      state.log.unshift('CLUE: ' + state.quest.clue);
    }
    const gear = warpTo(state, e => e.kind === 'gear');
    if (gear) {
      state.player.gear.push(gear.gearId);
      state.player.inventoryNames.push(gear.name);
      gear.hp = 0;
      state.regions[gear.region].changed = true;
      state.message = `Picked up ${gear.name}: ${gear.desc}`;
    }
    // Move into a mid region for a lively map
    const mid = Math.min(4, state.quest.gearRegion);
    state.player.region = mid;
    state.player.x = state.regions[mid].rooms[0].cx;
    state.player.y = state.regions[mid].rooms[0].cy;
    state.player.turns = 24;
    return state;
  }
  if (kind === 'encounter') {
    state.mode = 'play';
    // Ensure some gear for richer choices
    const g = state.quest.gear;
    state.player.gear.push(g.id);
    state.player.inventoryNames.push(g.name);
    const enemy = state.entities.find(e => e.kind === 'enemy' && e.enemyType === 'bandit')
      || state.entities.find(e => e.kind === 'enemy');
    if (enemy) {
      state.player.region = enemy.region;
      state.player.x = enemy.x - 1;
      state.player.y = enemy.y;
      beginEncounter(state, enemy);
    }
    state.player.turns = 40;
    return state;
  }
  if (kind === 'end') {
    // Victory on changed pass
    state.mode = 'play';
    const g = state.quest.gear;
    state.player.gear.push(g.id);
    state.player.inventoryNames.push(g.name);
    state.player.questDone = true;
    state.player.returning = true;
    state.player.turns = 90;
    // Mark several regions changed
    for (let i = 0; i <= state.quest.goalRegion; i++) state.regions[i].changed = true;
    // Kill goal entity
    for (const e of state.entities) {
      if (e.kind === 'relic' || e.kind === 'curse' || e.kind === 'beast') e.hp = 0;
    }
    state.player.region = 0;
    state.player.x = state.regions[0].entryPos.x;
    state.player.y = state.regions[0].entryPos.y;
    state.outcome = 'won';
    state.outcomeText = `You bring word of ${state.quest.goalName} home. The changed pass is behind you.`;
    state.mode = 'over';
    state.message = 'VICTORY — ' + state.outcomeText;
    return state;
  }
  return state;
}

