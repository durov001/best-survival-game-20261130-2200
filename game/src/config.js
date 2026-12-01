// EMBERWOOD — Lanternkeeper of the Hollow. Every tuning number, colour and
// recipe cost in one place. The hollow is a fixed 2600x1800 forest; the camera
// follows Nia and the renderer scales a 1280x720 view to the window, so no
// rule below depends on the screen size.

export const WORLD = { width: 2600, height: 1800 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** One full cycle: 90 s day, 20 s dusk, 60 s night, 10 s dawn. */
export const DAY_LENGTH = 180;
export const PHASES = {
  day: { start: 0, end: 0.5 },
  dusk: { start: 0.5, end: 0.611 },
  night: { start: 0.611, end: 0.944 },
  dawn: { start: 0.944, end: 1 },
};
export const NIGHTS_TO_WIN = 5;

export const PLAYER = {
  radius: 17,
  speed: 240,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger drains from full to empty in about three minutes of play. */
  hungerDrain: 100 / 180,
  /** At night hunger drains twice as fast — the night is a second clock. */
  nightHungerMul: 2,
  starveDamage: 3,
  attackRange: 82,
  attackArc: 1.9,
  attackCooldown: 0.36,
  swingTime: 0.24,
  invulnerable: 0.8,
  /** Health regrows only inside firelight — shelter is a system, not a prop. */
  shelterRegen: 2.5,
};

export const NODE = {
  tree: { hits: 3, wood: 2, fibre: 1, radius: 26, respawn: 45 },
  glowcap: { hits: 1, glowcap: 2, radius: 18, respawn: 30 },
  stone: { hits: 3, stone: 3, radius: 24, respawn: 60 },
  bush: { hits: 1, glowcap: 1, fibre: 1, radius: 20, respawn: 30 },
};

export const GLOOMLING = {
  radius: 18,
  health: 30,
  speed: 112,
  damage: 9,
  attackCooldown: 1.1,
  /** Gloomlings burn inside firelight and slow to a crawl there. */
  fireDamage: 16,
  fireSlow: 0.35,
  shardDrop: 0,
  basePack: 3,
  perNight: 2,
  maxPack: 11,
  bruteHealth: 90,
  bruteDamage: 16,
  bruteSpeed: 78,
};

export const CAMPFIRE = {
  lightRadius: 250,
  maxFuel: 100,
  /** Fuel burns per second; rain on night 4 burns it faster. */
  fuelDrain: 100 / 150,
  rainFuelMul: 1.8,
  feedWood: 1,
  feedFuel: 34,
};

export const WALL = { maxDurability: 5, repairWood: 1, repairAmount: 2, costWood: 3 };
/** Lantern posts burn fuel while they shine (dusk/night only) — a spent post
 * is dark until replaced, so light costs the same wood walls do. Torches
 * burn out the same way: one torch is TORCH_DURATION seconds of carried
 * light, then the next torch in the stack lights. */
export const LANTERN_POST = { lightRadius: 150, costWood: 2, costStone: 1, fuelMax: 100, fuelDrain: 100 / 90 };
export const TORCH_DURATION = 40;

/** Recipes, as data: key, name, cost, what it does. */
export const RECIPES = [
  { id: 'torch', key: '1', name: 'Ash Torch', cost: { wood: 2 }, blurb: 'Light you carry — gloomlings keep their distance' },
  { id: 'wall', key: '2', name: 'Palisade Wall', cost: { wood: 3 }, blurb: 'Build at your feet — blocks gloomlings' },
  { id: 'stew', key: '3', name: 'Glowcap Stew', cost: { glowcap: 2 }, blurb: 'Eat with Q — restores hunger and health' },
  { id: 'lantern', key: '4', name: 'Lantern Post', cost: { wood: 2, stone: 1 }, blurb: 'A small light that burns gloomlings' },
];

export const EAT = {
  stew: { hunger: 45, health: 25 },
  glowcap: { hunger: 12, health: 2 },
};

export const SCORE = { nightBonus: 250, wallHeld: 40, gloomling: 15, gather: 1 };

export const PALETTE = {
  daySky: '#ffe9b0',
  dayGround: '#7fae5a',
  dayGround2: '#6d9c4c',
  duskSky: '#e08a4e',
  nightSky: '#0e2a33',
  nightGround: '#16323a',
  dawnSky: '#ffd27a',
  water: '#3f8f9a',
  waterDeep: '#2a6b78',
  treeTrunk: '#6b4423',
  treeLeaf: '#2f7a3a',
  treeLeaf2: '#4c9a45',
  emberLeaf: '#e07b2e',
  emberGlow: '#ffb347',
  rock: '#9aa0a8',
  rockDark: '#646a72',
  glowcap: '#7ee0c2',
  glowcapStem: '#e8f5e0',
  bush: '#4c7a3a',
  playerCloak: '#e8b23a',
  playerHood: '#7a4a21',
  playerSkin: '#f2c89b',
  playerDress: '#2e6b6b',
  gloomlingBody: '#4a3a6e',
  gloomlingEye: '#ffb347',
  grazerBody: '#c9a06a',
  fireCore: '#ffd27a',
  fireMid: '#ff9a3c',
  fireEdge: '#ff6b35',
  ash: '#d8d3c8',
  hudPanel: 'rgba(14, 32, 38, 0.82)',
  hudBorder: '#e8b23a',
  text: '#f7f1de',
  textDim: '#cfc6a8',
  danger: '#ff5a3c',
  ok: '#7ddb6a',
  barHealth: '#e84a3f',
  barHunger: '#f2a93b',
  barBack: 'rgba(0, 0, 0, 0.55)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'emberwood.bestScore';
