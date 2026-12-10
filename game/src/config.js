/* game/src/config.js */
/** Display and world constants for When the Mountain Calls. */
export const COLS = 48;
export const ROWS = 22;
export const CELL = 16;
export const PANEL_H = 10; // rows of HUD above the map (in cells of text)
export const FONT = '14px ui-monospace, Menlo, Consolas, monospace';
export const COLORS = {
  bg: '#0b0e14',
  mapBg: '#10151e',
  wall: '#4a5568',
  floor: '#1a2230',
  mist: '#2a3548',
  player: '#f5f0c8',
  enemy: '#e06c75',
  item: '#98c379',
  door: '#d19a66',
  text: '#c8d0dc',
  dim: '#6b7788',
  accent: '#61afef',
  danger: '#e06c75',
  ok: '#98c379',
  warn: '#e5c07b',
};
export const REGION_NAMES = [
  'Trailhead', 'Lower Switch', 'Stone Gallery', 'Wind Shelf',
  'Mist Bowl', 'Ridge Spine', 'Ice Notch', 'Summit Gate', 'Crown Cairn',
];
export const TILE = { WALL: '#', FLOOR: '.', DOOR: '+', MIST: '~', STAIR_UP: '<', STAIR_DOWN: '>', ALTAR: '^', BONES: '%', CAMP: '=' };

