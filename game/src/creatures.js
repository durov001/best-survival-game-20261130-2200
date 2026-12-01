// Gloomlings: tall, thin, violet-black creatures with two amber eyes. They
// spawn at the treeline (signalled by glowing eyes first), walk toward the
// light, chew palisade walls, and lunge at Nia outside the fire radius. A
// torch swing knocks them back; firelight burns them; dawn dissolves them.
// From night 3 one brute joins each pack: bigger, slower, breaks walls fast.

import { GLOOMLING, PLAYER, WORLD } from './config.js';
import { inFirelight } from './daynight.js';
import { addFloat, burst, dissolveBurst } from './particles.js';

const TWO_PI = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function spawnGloomlingPack(state, count, withBrute, random) {
  for (let i = 0; i < count; i += 1) {
    const a = random() * TWO_PI;
    const r = 520 + random() * 180;
    const x = clamp(state.player.x + Math.cos(a) * r, 40, WORLD.width - 40);
    const y = clamp(state.player.y + Math.sin(a) * r, 40, WORLD.height - 40);
    const brute = withBrute && i === 0;
    state.gloomlings.push({
      x, y,
      health: brute ? GLOOMLING.bruteHealth : GLOOMLING.health,
      maxHealth: brute ? GLOOMLING.bruteHealth : GLOOMLING.health,
      brute,
      radius: brute ? 26 : GLOOMLING.radius,
      attackTimer: 0.5 + random(),
      wobble: random() * TWO_PI,
      flash: 0,
      eyesOnly: true,
      eyesTimer: 2.5,
    });
  }
}

/** A torch swing landing on a gloomling: damage, knockback flash, banish. */
export function hitGloomling(state, g, damage, random) {
  g.health -= damage;
  g.flash = 0.15;
  burst(state.particles, g.x, g.y, '#b9a8ff', 10, 110, random);
  if (g.health <= 0) {
    g.dead = true;
    state.player.gloomlingsBanished += 1;
    state.score += 15;
    addFloat(state.floats, g.x, g.y - 24, g.brute ? 'BRUTE BANISHED! +50' : 'BANISHED! +15', '#c9a2ff');
    if (g.brute) state.score += 35;
    burst(state.particles, g.x, g.y, '#8f7bff', 22, 150, random);
    return 'die';
  }
  return 'hit';
}

export function updateGloomlings(state, dt, random) {
  const events = { hurt: false, died: false, wallHit: false };
  const p = state.player;
  for (let i = state.gloomlings.length - 1; i >= 0; i -= 1) {
    const g = state.gloomlings[i];
    if (g.dead) { state.gloomlings.splice(i, 1); events.died = true; continue; }
    if (g.flash > 0) g.flash -= dt;
    if (g.attackTimer > 0) g.attackTimer -= dt;
    if (g.eyesOnly) {
      g.eyesTimer -= dt;
      if (g.eyesTimer <= 0) g.eyesOnly = false;
      continue;
    }
    const inLight = inFirelight(state.structures, g.x, g.y)
      || (p.torches > 0 && dist(g.x, g.y, p.x, p.y) < 130);
    const speed = (g.brute ? GLOOMLING.bruteSpeed : GLOOMLING.speed) * (inLight ? GLOOMLING.fireSlow : 1);
    if (inLight) {
      g.health -= GLOOMLING.fireDamage * dt;
      if (g.health <= 0) {
        g.dead = true;
        p.gloomlingsBanished += 1;
        state.score += 15;
        addFloat(state.floats, g.x, g.y - 24, 'Burned in the light! +15', '#ffb347');
        burst(state.particles, g.x, g.y, '#ffb347', 18, 130, random);
        state.gloomlings.splice(i, 1);
        events.died = true;
        continue;
      }
    }
    const d = dist(g.x, g.y, p.x, p.y);
    const a = Math.atan2(p.y - g.y, p.x - g.x);
    // A gloomling in firelight backs away instead of charging in.
    const dir = inLight ? -1 : 1;
    let nx = g.x + Math.cos(a) * speed * dir * dt;
    let ny = g.y + Math.sin(a) * speed * dir * dt;
    // Walls stop gloomlings: they chew the wall instead of passing it.
    for (const s of state.structures) {
      if (s.kind !== 'wall') continue;
      if (dist(nx, ny, s.x, s.y) < 36) {
        nx = g.x;
        ny = g.y;
        if (g.attackTimer <= 0) {
          g.attackTimer = GLOOMLING.attackCooldown;
          s.durability -= g.brute ? 2 : 1;
          events.wallHit = true;
          burst(state.particles, s.x, s.y - 10, '#c9a06a', 6, 70, random);
          if (s.durability <= 0) {
            s.broken = true;
            addFloat(state.floats, s.x, s.y - 30, 'WALL BROKEN!', '#ff5a3c');
          }
        }
      }
    }
    g.x = nx;
    g.y = ny;
    g.wobble += dt * 3;
    if (d < g.radius + PLAYER.radius + 4 && g.attackTimer <= 0 && p.invulnerable <= 0) {
      g.attackTimer = GLOOMLING.attackCooldown;
      p.health -= g.brute ? GLOOMLING.bruteDamage : GLOOMLING.damage;
      p.invulnerable = PLAYER.invulnerable;
      burst(state.particles, p.x, p.y, '#ff5a3c', 12, 120, random);
      addFloat(state.floats, p.x, p.y - 32, `-${g.brute ? GLOOMLING.bruteDamage : GLOOMLING.damage}`, '#ff5a3c');
      events.hurt = true;
    }
  }
  // Dawn dissolves any gloomling still out in the open. Dissolving ones
  // fade (rendered translucent) instead of vanishing between frames.
  if (state.phase === 'dawn' || state.phase === 'day') {
    for (let i = state.gloomlings.length - 1; i >= 0; i -= 1) {
      const g = state.gloomlings[i];
      g.dissolving = true;
      g.health -= 25 * dt;
      if (g.health <= 0) {
        dissolveBurst(state.particles, g.x, g.y, random);
        state.gloomlings.splice(i, 1);
        events.died = true;
      }
    }
  }
  return events;
}
