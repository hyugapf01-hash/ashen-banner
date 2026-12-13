// Ashen Banner — every tuning number and colour in one place.
// Fixed 1280x720 logical stage; the renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const BOARD = { cols: 11, rows: 9, tile: 66, x: 28, y: 98 };
export const PANEL = { x: 782, y: 98, width: 470, height: 594 };

// Terrain codes used by the map rows in world.js.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, heal: 0 },
  F: { name: 'Pinewood', cost: 2, def: 2, heal: 0 },
  H: { name: 'High ground', cost: 2, def: 1, heal: 0, rangeBonus: 1 },
  '~': { name: 'River', cost: Infinity, def: 0, heal: 0 },
  '=': { name: 'Old bridge', cost: 1, def: 0, heal: 0 },
  T: { name: 'Watchtower', cost: 2, def: 2, heal: 4 },
  R: { name: 'Ruins', cost: 1, def: 1, heal: 0 },
};

export const CLASSES = {
  knight: { label: 'Knight', hp: 34, atk: 11, def: 4, move: 4, minRange: 1, maxRange: 1, speed: 5,
    ability: 'Shield Wall', abilityText: '+4 DEF until next round, taunts nearby foes' },
  archer: { label: 'Archer', hp: 22, atk: 10, def: 2, move: 4, minRange: 2, maxRange: 3, speed: 8,
    ability: 'Arrow Volley', abilityText: 'Hit every foe in a 3x3 area for 5' },
  mage: { label: 'Ember Mage', hp: 21, atk: 12, def: 1, move: 3, minRange: 1, maxRange: 2, speed: 6,
    ability: 'Ember Nova', abilityText: '6 damage to all foes around her' },
  cleric: { label: 'Cleric', hp: 24, atk: 6, def: 2, move: 4, minRange: 1, maxRange: 2, speed: 7,
    ability: 'Dawn Renewal', abilityText: 'Heal every ally for 6' },
  rogue: { label: 'Rogue', hp: 24, atk: 10, def: 2, move: 6, minRange: 1, maxRange: 1, speed: 10,
    ability: 'Shadowstep', abilityText: 'Teleport up to 4 tiles, then act' },
  raider: { label: 'Raider', hp: 19, atk: 7, def: 2, move: 4, minRange: 1, maxRange: 1, speed: 6 },
  bowman: { label: 'Bowman', hp: 15, atk: 7, def: 1, move: 4, minRange: 2, maxRange: 3, speed: 7 },
  brute: { label: 'Brute', hp: 32, atk: 10, def: 3, move: 3, minRange: 1, maxRange: 1, speed: 3 },
  shaman: { label: 'Shaman', hp: 16, atk: 8, def: 1, move: 3, minRange: 1, maxRange: 2, speed: 5 },
  captain: { label: 'Captain Varg', hp: 36, atk: 11, def: 4, move: 4, minRange: 1, maxRange: 1, speed: 6 },
};

export const ABILITY_COOLDOWN = 3;
export const CRIT_CHANCE = 0.12;
export const CRIT_BONUS = 4;
export const FLANK_BONUS = 3; // rogue striking beside an ally, anyone striking from high ground adds 1
export const MAX_ROUNDS = 16;

export const PALETTE = {
  ink: '#1c1710',
  parchment: '#f3e5c3',
  parchmentDim: '#cdb98d',
  panel: '#2a2118',
  panelEdge: '#57432a',
  gold: '#e8b34b',
  ember: '#e06a2c',
  hero: '#3f7fbf',
  heroDark: '#274e78',
  foe: '#b8433a',
  foeDark: '#6e2721',
  move: 'rgba(84, 160, 255, 0.42)',
  attack: 'rgba(232, 76, 60, 0.45)',
  heal: 'rgba(96, 205, 130, 0.45)',
  text: '#f6ecd4',
  muted: '#b7a37e',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'ashen-banner.best';
