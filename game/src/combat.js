/* game/src/combat.js */
/** Ordinary encounters: real tactical choices that change how the fight ends. */
import { hasGear, pushLog } from './world.js';
import { int } from './rng.js';
import { makeRng } from './rng.js';

/**
 * Start an encounter with an enemy. Choices depend on gear and enemy type.
 * Returns encounter object shown in UI.
 */
export function beginEncounter(state, enemy) {
  const choices = buildChoices(state, enemy);
  state.mode = 'encounter';
  state.encounter = {
    enemy,
    choices,
    text: `${enemy.name} blocks the path (HP ${enemy.hp}). Pick a tactic:`,
  };
  return state.encounter;
}

function buildChoices(state, enemy) {
  const choices = [];
  // Always: Fight (trade blows) and Retreat (risk a scratch)
  choices.push({ id: 'fight', label: 'Fight', hint: 'Trade blows — solid, predictable.' });
  choices.push({ id: 'retreat', label: 'Retreat', hint: 'Step back; may take a nick.' });

  // Tactical options that change outcome
  if (enemy.enemyType === 'wolf') {
    choices.push({ id: 'feint', label: 'Feint high', hint: 'Bait a leap; free hit if it works.' });
    if (hasGear(state, 'fire_brand') || hasGear(state, 'dawn_lens')) {
      choices.push({ id: 'brandish', label: 'Brandish gear', hint: 'Scare it off with shining gear.' });
    }
  } else if (enemy.enemyType === 'bandit') {
    choices.push({ id: 'disarm', label: 'Disarm shove', hint: 'Risky; big damage if you land it.' });
    if (hasGear(state, 'salt_iron')) {
      choices.push({ id: 'iron_threat', label: 'Show Salt Iron', hint: 'Bandit may flee without a fight.' });
    }
  } else if (enemy.enemyType === 'shade') {
    choices.push({ id: 'hold', label: 'Hold breath', hint: 'Wait the mist out — safe if patient.' });
    if (hasGear(state, 'dawn_lens')) {
      choices.push({ id: 'lens', label: 'Dawn Lens flare', hint: 'Banishes shade cleanly.' });
    } else {
      choices.push({ id: 'charge', label: 'Charge blind', hint: 'Fast but you take fog-burn.' });
    }
  } else {
    // beast boss choices handled elsewhere
  }
  return choices;
}

export function resolveChoice(state, choiceId) {
  const enc = state.encounter;
  if (!enc) return;
  const enemy = enc.enemy;
  const rng = makeRng(state.seedNum ^ (state.player.turns * 997) ^ enemy.id);
  let line = '';

  const hurt = (n) => {
    state.player.hp = Math.max(0, state.player.hp - n);
  };
  const hitEnemy = (n) => {
    enemy.hp = Math.max(0, enemy.hp - n);
  };
  const endFight = (msg) => {
    pushLog(state, msg);
    state.mode = 'play';
    state.encounter = null;
    if (enemy.hp <= 0) {
      // mark region changed for return journey
      state.regions[enemy.region].changed = true;
      // scatter bones
      try { state.regions[enemy.region].grid[enemy.y][enemy.x] = '%'; } catch (_) {}
    }
    if (state.player.hp <= 0) die(state, `${enemy.name} ends your climb.`);
  };

  switch (choiceId) {
    case 'fight': {
      hitEnemy(state.player.atk + int(rng, 0, 1));
      if (enemy.hp > 0) hurt(int(rng, 1, 2));
      line = enemy.hp <= 0
        ? `You cut down the ${enemy.name}.`
        : `Blades flash. ${enemy.name} HP ${enemy.hp}; you ${state.player.hp} HP.`;
      if (enemy.hp <= 0 || state.player.hp <= 0) return endFight(line);
      // stay in encounter with refreshed choices
      state.encounter.text = line + ' Another beat:';
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    case 'retreat': {
      if (rng() < 0.4) hurt(1);
      // bump player one step west if possible — handled by caller; just end
      enemy._retreated = true;
      line = state.player.hp < state.player.maxHp && rng() < 0.5
        ? `You fall back, scratched (${state.player.hp} HP).`
        : 'You give ground. The path clears a step.';
      // actually remove aggression by moving enemy aside
      enemy.x = Math.min(47, enemy.x + 1);
      return endFight(line);
    }
    case 'feint': {
      if (rng() < 0.65) {
        hitEnemy(state.player.atk + 2);
        line = `Feint works — deep cut. ${enemy.name} HP ${enemy.hp}.`;
      } else {
        hurt(2);
        line = `Feint fails; jaws catch you (−2 HP).`;
      }
      if (enemy.hp <= 0 || state.player.hp <= 0) return endFight(line);
      state.encounter.text = line + ' Continue:';
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    case 'brandish': {
      if (rng() < 0.8) {
        enemy.hp = 0;
        line = 'Gear flashes — the wolf bolts into mist.';
        return endFight(line);
      }
      hurt(1);
      line = 'It snarls through the shine (−1 HP).';
      state.encounter.text = line;
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    case 'disarm': {
      if (rng() < 0.5) {
        hitEnemy(5);
        line = `Shove lands — ${enemy.name} reels (HP ${enemy.hp}).`;
      } else {
        hurt(3);
        line = 'Shove misses; bandit counters hard (−3 HP).';
      }
      if (enemy.hp <= 0 || state.player.hp <= 0) return endFight(line);
      state.encounter.text = line;
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    case 'iron_threat': {
      enemy.hp = 0;
      return endFight('Salt Iron gleams. The bandit drops coin and flees.');
    }
    case 'hold': {
      // safe but spends a turn of patience — shade fades
      if (rng() < 0.7) {
        enemy.hp = 0;
        return endFight('You wait. The shade thins to nothing.');
      }
      hurt(0);
      line = 'Mist coils… still there. Hold again or change tact.';
      state.encounter.text = line;
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    case 'lens': {
      enemy.hp = 0;
      return endFight('Dawn Lens flares — shade gone.');
    }
    case 'charge': {
      hurt(2);
      hitEnemy(3);
      line = enemy.hp <= 0
        ? 'Blind charge works, fog burns you (−2). Shade gone.'
        : `You crash through (−2 HP). Shade HP ${enemy.hp}.`;
      if (enemy.hp <= 0 || state.player.hp <= 0) return endFight(line);
      state.encounter.text = line;
      state.encounter.choices = buildChoices(state, enemy);
      pushLog(state, line);
      return;
    }
    default:
      return endFight('You hesitate; the moment passes.');
  }
}

export function die(state, why) {
  state.outcome = 'dead';
  state.outcomeText = why || 'You fall on the mountain.';
  state.mode = 'over';
  pushLog(state, 'DEATH — ' + state.outcomeText);
}

export function win(state, why) {
  state.outcome = 'won';
  state.outcomeText = why || 'The mountain\'s call is settled. You descend alive.';
  state.mode = 'over';
  pushLog(state, 'VICTORY — ' + state.outcomeText);
}

/** Boss / goal interaction when stepping on quest target. */
export function tryGoal(state, ent) {
  if (ent.kind === 'relic') {
    // Need dawn lens to safely claim if mist around — soft gate: without lens take damage
    if (!hasGear(state, 'dawn_lens')) {
      state.player.hp = Math.max(0, state.player.hp - 3);
      pushLog(state, 'Relic glare burns without Dawn Lens (−3 HP).');
      if (state.player.hp <= 0) return die(state, 'The relic\'s light consumes you.');
    }
    ent.hp = 0;
    state.player.questDone = true;
    state.player.returning = true;
    state.regions[ent.region].changed = true;
    pushLog(state, 'You recover the Sunstone Relic! Descend the pass — it has changed.');
    return;
  }
  if (ent.kind === 'curse') {
    if (!hasGear(state, 'salt_iron')) {
      pushLog(state, 'The Curse Knot ignores bare hands. You need Salt Iron.');
      return;
    }
    ent.hp = 0;
    state.player.questDone = true;
    state.player.returning = true;
    state.regions[ent.region].changed = true;
    pushLog(state, 'Salt Iron cuts the knot. Curse breaks! Head back down.');
    return;
  }
  if (ent.kind === 'beast') {
    if (!hasGear(state, 'fire_brand')) {
      // can fight but beast is deadly without brand
      state.mode = 'encounter';
      state.encounter = {
        enemy: ent,
        text: 'Pale Beast looms. Without Fire Brand, only desperate blows.',
        choices: [
          { id: 'fight', label: 'Desperate fight', hint: 'Possible, costly.' },
          { id: 'retreat', label: 'Retreat', hint: 'Live to find the Brand.' },
        ],
        boss: true,
      };
      return;
    }
    ent.hp = 0;
    state.player.questDone = true;
    state.player.returning = true;
    state.regions[ent.region].changed = true;
    pushLog(state, 'Fire Brand drives the Pale Beast from the pass! Descend.');
    return;
  }
}

