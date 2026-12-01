// The sun/moon cycle: which phase the clock is in, how dark the world is,
// how long until the next phase, and how far firelight reaches. No drawing
// and no game state here — pure functions of time and fuel.

import { CAMPFIRE, DAY_LENGTH, PHASES } from './config.js';

export function phaseOf(time) {
  const f = ((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH / DAY_LENGTH;
  if (f < PHASES.dusk.start) return 'day';
  if (f < PHASES.night.start) return 'dusk';
  if (f < PHASES.dawn.start) return 'night';
  return 'dawn';
}

export function phaseFraction(time) {
  return (((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH) / DAY_LENGTH;
}

/** Seconds until the current phase ends. */
export function secondsToPhaseEnd(time) {
  const f = phaseFraction(time);
  const phase = phaseOf(time);
  const end = PHASES[phase].end;
  return Math.max(0, (end - f) * DAY_LENGTH);
}

/** 0 = full daylight, 1 = deepest night. Never 1: night stays legible teal. */
export function darknessOf(time) {
  const f = phaseFraction(time);
  if (f < PHASES.dusk.start) return 0;
  if (f < PHASES.night.start) return ((f - PHASES.dusk.start) / (PHASES.night.start - PHASES.dusk.start)) * 0.82;
  if (f < PHASES.dawn.start) return 0.82 + ((f - PHASES.night.start) / (PHASES.dawn.start - PHASES.night.start)) * 0.08;
  return 0.9 - ((f - PHASES.dawn.start) / (1 - PHASES.dawn.start)) * 0.9;
}

/** Firelight radius for a campfire with this much fuel (0..100). */
export function campfireLightRadius(fuel) {
  if (fuel <= 0) return 0;
  return CAMPFIRE.lightRadius * (0.45 + 0.55 * (fuel / CAMPFIRE.maxFuel));
}

/** True when the point is inside any lit fire: campfire or a lantern post
 * that still has fuel. An extinguished lantern gives no shelter. */
export function inFirelight(structures, x, y) {
  for (const s of structures) {
    if (s.kind === 'campfire' && s.fuel > 0) {
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < campfireLightRadius(s.fuel) ** 2) return true;
    }
    if (s.kind === 'lantern' && (s.fuel ?? 100) > 0) {
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < 150 * 150) return true;
    }
  }
  return false;
}
