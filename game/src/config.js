// Emberfall Vale — tuning and constants. One clear job: every number the game
// balances on lives here, so a tweak never means hunting through the logic.
export const TILE = 32;
export const WORLD_COLS = 60;
export const WORLD_ROWS = 42;
export const WORLD_W = WORLD_COLS * TILE;
export const WORLD_H = WORLD_ROWS * TILE;

export const DAY_SECONDS = 150;
export const WIN_DAY = 3;

export const PLAYER = {
  radius: 14,
  speed: 165,
  maxHp: 100,
  maxHunger: 100,
  hungerPerSecond: 100 / 260,
  starveHpPerSecond: 2.5,
  campfireHealPerSecond: 4,
  gatherRange: 118,
  chopSeconds: 0.65,
  swingRange: 78,
  swingDamage: 25,
  swingCooldown: 0.45,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  torch: { wood: 2 },
  shelter: { wood: 8, stone: 4 },
};

export const FOOD = {
  berryHunger: 26,
  berryHp: 4,
  meatHunger: 22,
  meatHp: 6,
};

export const WOLF = {
  hp: 50,
  speed: 132,
  nightSpeed: 148,
  bite: 12,
  biteCooldown: 0.9,
  chaseRange: 340,
  meatDrop: 2,
  maxAlive: 5,
};

export const HARE = {
  speed: 190,
  fleeRange: 120,
  meatDrop: 1,
};

// Time of day is 0..1 across one DAY_SECONDS day. Day 0.00-0.50, dusk 0.50-0.58,
// night 0.58-0.94, dawn 0.94-1.00. The sun dial in the HUD reads this directly.
export const PHASE = { dayEnd: 0.5, duskEnd: 0.58, nightEnd: 0.94 };

export const COLORS = {
  grassA: '#5d8a4a',
  grassB: '#527e42',
  grassC: '#679452',
  meadow: '#7fae5c',
  waterDeep: '#2e6f8e',
  waterShallow: '#3f8aa8',
  sand: '#c9b078',
  pine: '#2c5a34',
  pineDark: '#22492a',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berryBush: '#3d6b2f',
  berry: '#d84a5a',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e0492f',
  shelterWood: '#8a6a44',
  shelterRoof: '#a8542f',
  cloak: '#c96f2e',
  cloakDark: '#9a5220',
  hood: '#7a3f16',
  wolfFur: '#7a7568',
  wolfDark: '#55524a',
  hareFur: '#a98a68',
};

export function phaseName(t) {
  if (t < PHASE.dayEnd) return 'day';
  if (t < PHASE.duskEnd) return 'dusk';
  if (t < PHASE.nightEnd) return 'night';
  return 'dawn';
}

/** 0 at noon, 1 at deep night: how dark the world overlay should be. */
export function darknessAt(t) {
  if (t < PHASE.dayEnd) return 0;
  if (t < PHASE.duskEnd) return (t - PHASE.dayEnd) / (PHASE.duskEnd - PHASE.dayEnd) * 0.55;
  if (t < PHASE.nightEnd) return 0.55 + 0.25 * Math.sin(((t - PHASE.duskEnd) / (PHASE.nightEnd - PHASE.duskEnd)) * Math.PI);
  return 0.55 * (1 - (t - PHASE.nightEnd) / (1 - PHASE.nightEnd));
}
