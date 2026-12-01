// Survival needs: health, hunger, eating, buffs and shelter. Hunger is the
// second clock — it drains, and at zero it eats health. Stew is a choice:
// eat now for a heal, or save the glowcaps for the night. Standing in
// firelight is sheltered: health regrows there, nowhere else.

import { EAT, PLAYER } from './config.js';
import { addFloat, burst } from './particles.js';

export function applyNeeds(state, dt, isNight, random) {
  const p = state.player;
  const drain = PLAYER.hungerDrain * (isNight ? PLAYER.nightHungerMul : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamage * dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
      addFloat(state.floats, p.x, p.y - 32, 'Starving!', '#ff5a3c');
    }
  }
  // Sheltered: warm by the fire, health comes back.
  if (state.sheltered) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.shelterRegen * dt);
  }
  if (p.buffTimer > 0) {
    p.buffTimer -= dt;
    if (p.buffTimer <= 0) p.buff = null;
  }
}

/** Eat with Q: stew first (a real meal), a raw glowcap if there is no stew. */
export function eatFood(state, random) {
  const { inv, player, floats, particles } = state;
  if (state.over) return null;
  if (inv.stew > 0) {
    inv.stew -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.stew.hunger);
    player.health = Math.min(PLAYER.maxHealth, player.health + EAT.stew.health);
    player.buff = 'stew';
    player.buffTimer = 20;
    addFloat(floats, player.x, player.y - 32, `+${EAT.stew.hunger} HUNGER  +${EAT.stew.health} HP`, '#ffd27a');
    burst(particles, player.x, player.y - 8, '#ff7d9c', 6, 50, random);
    return 'eat';
  }
  if (inv.glowcap > 0) {
    inv.glowcap -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.glowcap.hunger);
    player.health = Math.min(PLAYER.maxHealth, player.health + EAT.glowcap.health);
    addFloat(floats, player.x, player.y - 32, `+${EAT.glowcap.hunger} HUNGER`, '#7ee0c2');
    return 'eat';
  }
  return 'denied';
}

/** Hurt the player once, with invulnerability frames so one lunge is one hit. */
export function hurtPlayer(state, damage, random) {
  const p = state.player;
  if (p.invulnerable > 0 || state.over) return false;
  p.health -= damage;
  p.invulnerable = PLAYER.invulnerable;
  burst(state.particles, p.x, p.y, '#ff5a3c', 12, 120, random);
  addFloat(state.floats, p.x, p.y - 32, `-${damage}`, '#ff5a3c');
  return true;
}
