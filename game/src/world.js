/* game/src/world.js */
/** Assembles the nine-region pass, places gear/goal/enemies, tracks run state. */
import { COLS, ROWS, TILE } from './config.js';
import { makeRng, int, pick, hashSeed } from './rng.js';
import { makeQuest } from './quest.js';
import { genRegion, walkable } from './mapgen.js';

export function createRun(seedInput) {
  const seedStr = seedInput == null || seedInput === '' ? String(Math.floor(Math.random() * 1e9)) : String(seedInput);
  const seedNum = hashSeed(seedStr);
  const rng = makeRng(seedNum);
  const quest = makeQuest(rng);
  const regions = [];
  for (let i = 0; i < 9; i++) {
    // per-region child rng
    const rr = makeRng(seedNum ^ ((i + 1) * 0x9E3779B9));
    regions.push(genRegion(rr, i, {}));
  }
  // Place entities
  const entities = []; // {id, kind, glyph, name, x, y, region, hp, maxHp, flags}
  let eid = 1;
  function placeInRoom(regionIndex, preferCenter) {
    const r = regions[regionIndex];
    const room = preferCenter ? r.rooms[r.rooms.length - 1] : pick(rng, r.rooms);
    for (let tries = 0; tries < 40; tries++) {
      const x = int(rng, room.x + 1, room.x + room.w - 2);
      const y = int(rng, room.y + 1, room.y + room.h - 2);
      if (walkable(r.grid[y][x]) && !entities.some(e => e.region === regionIndex && e.x === x && e.y === y)) {
        return { x, y };
      }
    }
    return { x: room.cx, y: room.cy };
  }

  // Gear
  {
    const p = placeInRoom(quest.gearRegion, false);
    entities.push({
      id: eid++, kind: 'gear', glyph: quest.gear.glyph, name: quest.gear.name,
      x: p.x, y: p.y, region: quest.gearRegion, hp: 1, maxHp: 1,
      gearId: quest.gear.id, desc: quest.gear.use,
    });
  }
  // Goal
  {
    const p = placeInRoom(quest.goalRegion, true);
    if (quest.kind === 'beast') {
      entities.push({
        id: eid++, kind: 'beast', glyph: 'B', name: 'Pale Beast',
        x: p.x, y: p.y, region: quest.goalRegion, hp: 8, maxHp: 8,
        needsGear: 'fire_brand',
      });
    } else if (quest.kind === 'curse') {
      entities.push({
        id: eid++, kind: 'curse', glyph: '&', name: 'Curse Knot',
        x: p.x, y: p.y, region: quest.goalRegion, hp: 1, maxHp: 1,
        needsGear: 'salt_iron',
      });
    } else {
      entities.push({
        id: eid++, kind: 'relic', glyph: '*', name: 'Sunstone Relic',
        x: p.x, y: p.y, region: quest.goalRegion, hp: 1, maxHp: 1,
        needsGear: null, // relic pickup free, but mist on the way needs dawn_lens
      });
    }
  }
  // Ordinary enemies / encounters in regions 1–8
  for (let ri = 1; ri <= 8; ri++) {
    const count = int(rng, 1, 3);
    for (let c = 0; c < count; c++) {
      const p = placeInRoom(ri, false);
      const type = pick(rng, ['wolf', 'bandit', 'shade']);
      const table = {
        wolf: { glyph: 'w', name: 'Ridge Wolf', hp: 3 },
        bandit: { glyph: 'b', name: 'Pass Bandit', hp: 4 },
        shade: { glyph: 's', name: 'Mist Shade', hp: 2 },
      }[type];
      entities.push({
        id: eid++, kind: 'enemy', glyph: table.glyph, name: table.name,
        x: p.x, y: p.y, region: ri, hp: table.hp, maxHp: table.hp,
        enemyType: type,
      });
    }
  }
  // Clue plaque near trailhead
  {
    const p = placeInRoom(0, true);
    entities.push({
      id: eid++, kind: 'clue', glyph: '?', name: 'True Clue',
      x: p.x, y: p.y, region: 0, hp: 1, maxHp: 1, text: quest.clue,
    });
  }

  const start = regions[0].entryPos;
  const player = {
    x: start.x, y: start.y, region: 0,
    hp: 12, maxHp: 12, atk: 2,
    gear: [], // ids
    inventoryNames: [],
    facing: 'east',
    turns: 0,
    questDone: false,
    returning: false, // true after quest complete, heading back
    visited: new Set([0]),
  };

  return {
    seedStr, seedNum, quest, regions, entities, player,
    log: ['The mountain pass waits. Find the clue, take the gear, settle the call.'],
    outcome: null, // 'won' | 'dead' | null
    outcomeText: '',
    mode: 'title', // title | play | encounter | over
    encounter: null,
    message: '',
  };
}

export function entityAt(state, region, x, y) {
  return state.entities.find(e => e.region === region && e.x === x && e.y === y && e.hp > 0);
}

export function tileAt(state, region, x, y) {
  if (y < 0 || x < 0 || y >= ROWS || x >= COLS) return TILE.WALL;
  return state.regions[region].grid[y][x];
}

export function hasGear(state, id) {
  return state.player.gear.includes(id);
}

export function pushLog(state, line) {
  state.log.unshift(line);
  if (state.log.length > 8) state.log.length = 8;
  state.message = line;
}

