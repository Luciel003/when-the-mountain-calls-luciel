/* game/src/quest.js */
/** One quest per seed: relic, curse, or beast — plus true clue and gear that gates danger. */
import { pick, int } from './rng.js';

const QUESTS = {
  relic: {
    kind: 'relic',
    title: 'Recover the Sunstone Relic',
    verb: 'recover',
    goalGlyph: '*',
    goalName: 'Sunstone Relic',
    clueTemplates: [
      'A pilgrim carved: "the relic sleeps where region {n} meets open sky."',
      'Moss-ink: "seek the cairn in region {n}; the stone drinks dawn."',
      'Whisper on the wind: "region {n} hides the relic under cold light."',
    ],
    gear: { id: 'dawn_lens', name: 'Dawn Lens', glyph: 'o', use: 'Lets you read cursed mist without taking fog-damage.' },
  },
  curse: {
    kind: 'curse',
    title: 'Break the Ridge Curse',
    verb: 'break',
    goalGlyph: '&',
    goalName: 'Curse Knot',
    clueTemplates: [
      'Charcoal note: "the knot binds region {n}; unmake it with iron song."',
      'Blood-smudge: "curse lives in region {n}; salt-iron cuts the bind."',
      'Scratched stone: "region {n} holds the knot — strike with Salt Iron."',
    ],
    gear: { id: 'salt_iron', name: 'Salt Iron', glyph: '!', use: 'Required to strike and break the Curse Knot.' },
  },
  beast: {
    kind: 'beast',
    title: 'Drive Out the Pale Beast',
    verb: 'drive out',
    goalGlyph: 'B',
    goalName: 'Pale Beast',
    clueTemplates: [
      'Hunter mark: "the beast dens in region {n}; fire-brand wakes its fear."',
      'Torn hide: "tracks lead to region {n}; brand it and it flees."',
      'Bone tally: "Pale Beast nests region {n} — Fire Brand drives it."',
    ],
    gear: { id: 'fire_brand', name: 'Fire Brand', glyph: '†', use: 'Scare the Pale Beast into fleeing the pass.' },
  },
};

export function makeQuest(rng) {
  const kind = pick(rng, ['relic', 'curse', 'beast']);
  const base = QUESTS[kind];
  // Goal lives in upper regions (6–9); gear is found earlier (2–5); clue always true.
  const goalRegion = int(rng, 6, 9);
  const gearRegion = int(rng, 2, Math.min(5, goalRegion - 1));
  const clue = base.clueTemplates[int(rng, 0, base.clueTemplates.length - 1)].replace('{n}', String(goalRegion));
  return {
    kind: base.kind,
    title: base.title,
    verb: base.verb,
    goalGlyph: base.goalGlyph,
    goalName: base.goalName,
    goalRegion,
    gearRegion,
    gear: { ...base.gear },
    clue,
    falseClues: [], // only the true clue is shown; no red herrings needed by brief
  };
}

