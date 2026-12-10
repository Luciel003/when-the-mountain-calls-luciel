/* game/src/mapgen.js */
/** Seeded generation of one region's ASCII map + links for the nine-region pass. */
import { COLS, ROWS, TILE, REGION_NAMES } from './config.js';
import { int } from './rng.js';

function emptyGrid(fill) {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => fill));
}

function carveRoom(grid, x, y, w, h, tile) {
  for (let j = y; j < y + h && j < ROWS - 1; j++) {
    for (let i = x; i < x + w && i < COLS - 1; i++) {
      if (i > 0 && j > 0) grid[j][i] = tile;
    }
  }
}

function tunnelH(grid, y, x0, x1) {
  const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
  for (let x = lo; x <= hi; x++) {
    grid[y][x] = TILE.FLOOR;
    if (y + 1 < ROWS - 1) grid[y + 1][x] = TILE.FLOOR;
  }
}

function tunnelV(grid, x, y0, y1) {
  const lo = Math.min(y0, y1), hi = Math.max(y0, y1);
  for (let y = lo; y <= hi; y++) {
    grid[y][x] = TILE.FLOOR;
    if (x + 1 < COLS - 1) grid[y][x + 1] = TILE.FLOOR;
  }
}

export function genRegion(rng, regionIndex) {
  const grid = emptyGrid(TILE.WALL);
  // Main east-west spine so travel always works
  const spineY = 8 + int(rng, 0, 4);
  tunnelH(grid, spineY, 1, COLS - 2);

  const rooms = [];
  const roomCount = int(rng, 5, 7);
  for (let n = 0; n < roomCount; n++) {
    const w = int(rng, 6, 11);
    const h = int(rng, 4, 6);
    const x = int(rng, 2, COLS - w - 3);
    const y = int(rng, 2, ROWS - h - 3);
    carveRoom(grid, x, y, w, h, TILE.FLOOR);
    const cx = x + (w >> 1), cy = y + (h >> 1);
    rooms.push({ x, y, w, h, cx, cy });
    // Connect each room to the spine
    tunnelV(grid, cx, cy, spineY);
  }

  if (regionIndex >= 3 && regionIndex <= 7) {
    for (let k = 0; k < int(rng, 2, 4); k++) {
      const r = rooms[int(rng, 0, rooms.length - 1)];
      carveRoom(grid, r.cx - 1, r.cy - 1, 3, 2, TILE.MIST);
    }
  }

  let entryPos = { x: 3, y: spineY };
  let exitPos = { x: COLS - 4, y: spineY };

  if (regionIndex > 0) {
    grid[spineY][1] = TILE.DOOR;
    grid[spineY + 1][1] = TILE.FLOOR;
    entryPos = { x: 2, y: spineY };
    grid[spineY][Math.max(1, entryPos.x - 1)] = TILE.STAIR_DOWN;
  }
  if (regionIndex < 8) {
    grid[spineY][COLS - 2] = TILE.DOOR;
    grid[spineY + 1][COLS - 2] = TILE.FLOOR;
    exitPos = { x: COLS - 3, y: spineY };
    grid[spineY][Math.min(COLS - 2, exitPos.x + 1)] = TILE.STAIR_UP;
  }

  // Landmark
  const mid = rooms[Math.min(1, rooms.length - 1)];
  grid[mid.cy][mid.cx] = regionIndex === 0 ? TILE.CAMP : TILE.ALTAR;

  return {
    index: regionIndex,
    name: REGION_NAMES[regionIndex],
    grid,
    rooms,
    entryPos,
    exitPos,
    changed: false,
  };
}

export function walkable(tile) {
  return tile === TILE.FLOOR || tile === TILE.DOOR || tile === TILE.MIST
    || tile === TILE.STAIR_UP || tile === TILE.STAIR_DOWN || tile === TILE.ALTAR
    || tile === TILE.CAMP || tile === TILE.BONES;
}

