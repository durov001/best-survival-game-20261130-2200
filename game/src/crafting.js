// Crafting and building: recipes as data, the campfire's fuel, wall repair,
// and the wall placement ghost. Every craft spends one resource to save
// another — wood becomes light, glowcaps become health, stone becomes safety.

import { CAMPFIRE, LANTERN_POST, PLAYER, RECIPES, WALL } from './config.js';
import { addFloat, burst } from './particles.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inv[k] || 0) >= v);
}

function pay(inv, recipe) {
  for (const [k, v] of Object.entries(recipe.cost)) inv[k] -= v;
}

/**
 * Craft by recipe id. Torches and stew go to the inventory; walls and lantern
 * posts are built at Nia's feet, toward where she faces. Returns an event
 * name ('craft' | 'build' | 'denied') and sets the banner message.
 */
export function craftRecipe(state, id, random) {
  const recipe = recipeById(id);
  if (!recipe || state.over) return 'denied';
  const { inv, player } = state;
  if (id === 'torch' && player.torches >= 9) return 'denied';
  if (!canAfford(inv, recipe)) return 'denied';
  pay(inv, recipe);
  if (id === 'torch') {
    player.torches += 1;
    state.message = 'Ash Torch lit — its glow keeps gloomlings at bay.';
    state.messageTimer = 3;
    return 'craft';
  }
  if (id === 'stew') {
    inv.stew += 1;
    state.message = 'Glowcap Stew cooked — press Q to eat it.';
    state.messageTimer = 3;
    return 'craft';
  }
  if (id === 'wall') {
    state.structures.push({
      kind: 'wall',
      x: player.x + Math.cos(player.angle) * 56,
      y: player.y + Math.sin(player.angle) * 56,
      angle: player.angle,
      durability: WALL.maxDurability,
      maxDurability: WALL.maxDurability,
      broken: false,
    });
    state.message = 'Palisade Wall raised — gloomlings cannot pass it.';
    state.messageTimer = 3;
    return 'build';
  }
  // Lantern post: a small light that burns gloomlings — for as long as its
  // fuel lasts (see LANTERN_POST.fuelDrain); a spent post goes dark.
  state.structures.push({
    kind: 'lantern',
    x: player.x + Math.cos(player.angle) * 56,
    y: player.y + Math.sin(player.angle) * 56,
    angle: player.angle,
    durability: 99,
    maxDurability: 99,
    broken: false,
    fuel: LANTERN_POST.fuelMax,
  });
  state.message = 'Lantern Post planted — a small safe light.';
  state.messageTimer = 3;
  return 'build';
}

/** Feed the campfire: one wood for a third of a full tank of light. */
export function feedCampfire(state, random) {
  const fire = state.structures.find((s) => s.kind === 'campfire');
  if (!fire || state.over) return 'denied';
  const d = Math.hypot(state.player.x - fire.x, state.player.y - fire.y);
  if (d > 130) return 'denied';
  if (state.inv.wood < CAMPFIRE.feedWood) return 'denied';
  if (fire.fuel >= CAMPFIRE.maxFuel) return 'denied';
  state.inv.wood -= CAMPFIRE.feedWood;
  fire.fuel = Math.min(CAMPFIRE.maxFuel, fire.fuel + CAMPFIRE.feedFuel);
  burst(state.particles, fire.x, fire.y - 12, '#ffb347', 14, 110, random);
  addFloat(state.floats, fire.x, fire.y - 40, 'FIRE FED!', '#ffb347');
  state.message = 'The fire roars back to life.';
  state.messageTimer = 2;
  return 'craft';
}

/** Repair the nearest damaged wall: one wood mends two durability. */
export function repairWall(state, random) {
  let best = null;
  let bestD = 130;
  for (const s of state.structures) {
    if (s.kind !== 'wall' || s.broken || s.durability >= s.maxDurability) continue;
    const d = Math.hypot(state.player.x - s.x, state.player.y - s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  if (!best || state.inv.wood < WALL.repairWood) return 'denied';
  state.inv.wood -= WALL.repairWood;
  best.durability = Math.min(best.maxDurability, best.durability + WALL.repairAmount);
  burst(state.particles, best.x, best.y - 10, '#c9a06a', 8, 70, random);
  addFloat(state.floats, best.x, best.y - 30, `WALL ${best.durability}/${best.maxDurability}`, '#7ddb6a');
  return 'build';
}

/** Where the next wall would land, for the green placement ghost. */
export function wallGhostPosition(state) {
  const p = state.player;
  return { x: p.x + Math.cos(p.angle) * 56, y: p.y + Math.sin(p.angle) * 56, angle: p.angle };
}
