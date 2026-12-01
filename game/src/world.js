// EMBERWOOD's state and rules, orchestrating the one-job modules: the
// day/night clock (daynight.js), gathering (gather.js), gloomlings
// (creatures.js), needs (survival.js), crafting (crafting.js) and particles.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react (sounds, announcements) without the world knowing
// about screens or audio.

import { CAMPFIRE, DAY_LENGTH, GLOOMLING, LANTERN_POST, NIGHTS_TO_WIN, PLAYER, SCORE, TORCH_DURATION, WORLD } from './config.js';
import { darknessOf, inFirelight, phaseOf, secondsToPhaseEnd } from './daynight.js';
import { createGatherNodes, hitGatherNode, nearestGatherNode, updateGatherNodes } from './gather.js';
import { hitGloomling, spawnGloomlingPack, updateGloomlings } from './creatures.js';
import { applyNeeds, eatFood } from './survival.js';
import { craftRecipe, feedCampfire, repairWall } from './crafting.js';
import { addFloat, burst, emberDrift, updateFloats, updateParticles } from './particles.js';

export const EVENT_CHOP = 1;
export const EVENT_MINE = 2;
export const EVENT_PICKUP = 4;
export const EVENT_EAT = 8;
export const EVENT_CRAFT = 16;
export const EVENT_BUILD = 32;
export const EVENT_HURT = 64;
export const EVENT_GLOOMLING_DIE = 128;
export const EVENT_NIGHT = 256;
export const EVENT_DAWN = 512;
export const EVENT_OVER = 1024;
export const EVENT_DENIED = 2048;
export const EVENT_WIN = 4096;
export const EVENT_WALL_HIT = 8192;

const TWO_PI = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, vx: 0, vy: 0,
    angle: -Math.PI / 2, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    invulnerable: 0, swing: 0, swingAngle: 0, attackTimer: 0,
    torches: 0, torchTimer: 0, buff: null, buffTimer: 0, gloomlingsBanished: 0,
  };
  const inv = { wood: 0, stone: 0, fibre: 0, glowcap: 0, stew: 0 };
  const state = {
    player, inv,
    nodes: [], gloomlings: [], grazers: [], structures: [],
    particles: [], floats: [],
    time: 0.08 * DAY_LENGTH, day: 1, night: 1, phase: 'day',
    score: 0, over: false, won: false,
    nightSpawnTimer: 0, packSpawned: false, waveTimer: 0,
    message: '', messageTimer: 0,
    headline: '', headlineTimer: 0,
    warning: '', warningTimer: 0,
    tally: null, tallyTimer: 0,
    craftMenuOpen: false, ghostKind: null,
    sheltered: false, rain: false,
    nightsSurvived: 0,
    totals: { gathered: 0, built: 0, cooked: 0 },
    pond: { x: WORLD.width * 0.24, y: WORLD.height * 0.26, r: 150 },
    stoneRing: { x: WORLD.width * 0.78, y: WORLD.height * 0.74, r: 90 },
    emberTimer: 0, best: 0,
  };

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.invulnerable = 0;
    player.swing = 0;
    player.attackTimer = 0;
    player.torches = 0;
    player.torchTimer = 0;
    player.buff = null;
    player.buffTimer = 0;
    player.gloomlingsBanished = 0;
    inv.wood = 0;
    inv.stone = 0;
    inv.fibre = 0;
    inv.glowcap = 0;
    inv.stew = 0;
    state.nodes = createGatherNodes(random);
    state.gloomlings = [];
    state.structures = [];
    state.particles = [];
    state.floats = [];
    state.time = 0.08 * DAY_LENGTH;
    state.day = 1;
    state.night = 1;
    state.phase = 'day';
    state.score = 0;
    state.over = false;
    state.won = false;
    state.nightSpawnTimer = 0;
    state.packSpawned = false;
    state.waveTimer = 0;
    state.message = '';
    state.messageTimer = 0;
    state.headline = '';
    state.headlineTimer = 0;
    state.warning = '';
    state.warningTimer = 0;
    state.tally = null;
    state.tallyTimer = 0;
    state.craftMenuOpen = false;
    state.ghostKind = null;
    state.sheltered = false;
    state.rain = false;
    state.emberTimer = 0;
    state.nightsSurvived = 0;
    state.coverZoom = 1;
    state.totals = { gathered: 0, built: 0, cooked: 0 };
    // The camp the game starts in: one campfire, two lantern posts, one wall.
    state.structures.push({ kind: 'campfire', x: WORLD.width / 2, y: WORLD.height / 2 - 90, fuel: 78, maxFuel: 100 });
    state.structures.push({ kind: 'lantern', x: WORLD.width / 2 - 120, y: WORLD.height / 2 + 40, durability: 99, maxDurability: 99, broken: false, fuel: LANTERN_POST.fuelMax });
    state.structures.push({ kind: 'lantern', x: WORLD.width / 2 + 120, y: WORLD.height / 2 + 40, durability: 99, maxDurability: 99, broken: false, fuel: LANTERN_POST.fuelMax });
    state.structures.push({ kind: 'wall', x: WORLD.width / 2 - 170, y: WORLD.height / 2 - 40, angle: Math.PI, durability: 5, maxDurability: 5, broken: false });
    // Two hollow grazers wander the bright woodland by day.
    state.grazers = [
      { x: WORLD.width / 2 + 320, y: WORLD.height / 2 - 260, angle: 0.6, speed: 22, wobble: 0 },
      { x: WORLD.width / 2 - 380, y: WORLD.height / 2 + 220, angle: 2.4, speed: 18, wobble: 2 },
    ];
  }

  function setHeadline(text, seconds) {
    state.headline = text;
    state.headlineTimer = seconds;
  }

  function attack() {
    if (player.attackTimer > 0 || state.over) return 0;
    player.attackTimer = PLAYER.attackCooldown;
    player.swing = PLAYER.swingTime;
    player.swingAngle = player.angle;
    let events = 0;
    const dmg = player.torches > 0 ? 18 : 11;
    const reach = PLAYER.attackRange;
    const node = nearestGatherNode(state.nodes, player.x, player.y, reach + 30, null);
    if (node) {
      const a = Math.atan2(node.y - player.y, node.x - player.x);
      let diff = Math.abs(a - player.angle);
      if (diff > Math.PI) diff = TWO_PI - diff;
      if (diff < PLAYER.attackArc && dist(player.x, player.y, node.x, node.y) < reach + 28) {
        const result = hitGatherNode(state, node, random);
        if (result === 'chop') events |= EVENT_CHOP;
        else if (result === 'mine') events |= EVENT_MINE;
        else if (result === 'pickup') { events |= EVENT_PICKUP; state.score += SCORE.gather; }
        return events;
      }
    }
    for (const g of state.gloomlings) {
      if (g.eyesOnly) continue;
      const d = dist(player.x, player.y, g.x, g.y);
      if (d > reach + g.radius) continue;
      const a = Math.atan2(g.y - player.y, g.x - player.x);
      let diff = Math.abs(a - player.angle);
      if (diff > Math.PI) diff = TWO_PI - diff;
      if (diff < PLAYER.attackArc) {
        const result = hitGloomling(state, g, dmg, random);
        if (result === 'die') events |= EVENT_GLOOMLING_DIE;
        else events |= EVENT_CHOP;
      }
    }
    return events;
  }

  function step(dt, input) {
    let events = 0;
    if (state.over) return events;
    const prevPhase = state.phase;
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.night = state.day;
    }
    state.phase = phaseOf(state.time);
    state.rain = state.night === 4 && (state.phase === 'night' || state.phase === 'dusk');

    // Phase changes drive the drama: dusk warns, night attacks, dawn pays out.
    if (prevPhase !== 'dusk' && state.phase === 'dusk') {
      state.warning = 'THEY SMELL THE FIRE…';
      state.warningTimer = 10;
      setHeadline('DUSK — GET TO THE FIRE', 3);
    }
    if (prevPhase !== 'night' && state.phase === 'night') {
      events |= EVENT_NIGHT;
      const pack = Math.min(GLOOMLING.maxPack, GLOOMLING.basePack + GLOOMLING.perNight * (state.night - 1));
      spawnGloomlingPack(state, pack, state.night >= 3, random);
      state.packSpawned = true;
      state.waveTimer = 22;
      setHeadline(`NIGHT ${state.night} — THEY COME WITH THE DARK!`, 4);
      state.message = 'Stay in the firelight. Swing your torch. Feed the fire.';
      state.messageTimer = 4;
    }
    if (prevPhase !== 'dawn' && state.phase === 'dawn') {
      events |= EVENT_DAWN;
      state.nightsSurvived += 1;
      const walls = state.structures.filter((s) => s.kind === 'wall' && !s.broken).length;
      const wallsTotal = state.structures.filter((s) => s.kind === 'wall').length;
      const bonus = SCORE.nightBonus + walls * SCORE.wallHeld;
      state.score += bonus;
      state.tally = {
        night: state.night,
        nightBonus: SCORE.nightBonus,
        wallsHeld: walls,
        wallsTotal,
        wallsBonus: walls * SCORE.wallHeld,
        total: state.score,
        nextNight: state.night + 1,
        nextPreview: state.night + 1 === 4 ? 'NIGHT 4 — RAIN COMING' : state.night + 1 > NIGHTS_TO_WIN ? 'THE GREAT LANTERN AWAITS' : `NIGHT ${state.night + 1} — THE PACK GROWS BOLDER`,
      };
      state.tallyTimer = 9;
      setHeadline(`SURVIVED NIGHT ${state.night}!`, 4);
      state.message = 'Dawn breaks over the hollow. The gloomlings dissolve.';
      state.messageTimer = 4;
      if (state.night >= NIGHTS_TO_WIN) {
        state.won = true;
        state.over = true;
        events |= EVENT_WIN | EVENT_OVER;
        setHeadline('THE GREAT LANTERN BURNS AGAIN!', 6);
      }
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.headlineTimer > 0) state.headlineTimer -= dt;
    if (state.warningTimer > 0) state.warningTimer -= dt;
    if (state.tallyTimer > 0) state.tallyTimer -= dt;

    // Second wave halfway through the night.
    if (state.phase === 'night' && state.packSpawned) {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        const pack = Math.min(4, 1 + state.night);
        spawnGloomlingPack(state, pack, false, random);
        state.waveTimer = 9999;
        state.warning = 'MORE EYES IN THE TREES…';
        state.warningTimer = 4;
      }
    }

    // Campfire fuel burns; rain burns it faster. An empty fire is no safety.
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      const drain = CAMPFIRE.fuelDrain * (state.rain ? CAMPFIRE.rainFuelMul : 1)
        * (state.phase === 'day' ? 0.4 : 1);
      fire.fuel = Math.max(0, fire.fuel - drain * dt);
      if (fire.fuel <= 0 && !fire.outAnnounced) {
        fire.outAnnounced = true;
        state.message = 'The fire has gone out! Feed it with wood (F).';
        state.messageTimer = 4;
      }
      if (fire.fuel > 5) fire.outAnnounced = false;
    }

    // Lantern posts burn fuel while they shine (dusk/night only). A spent
    // post is dark: inFirelight already ignores it, so the camp's safe
    // bubble shrinks unless the player spends wood on a new post.
    if (state.phase === 'dusk' || state.phase === 'night') {
      for (const s of state.structures) {
        if (s.kind !== 'lantern' || (s.fuel ?? 0) <= 0) continue;
        s.fuel = Math.max(0, s.fuel - LANTERN_POST.fuelDrain * dt);
        if (s.fuel <= 0 && !s.outAnnounced) {
          s.outAnnounced = true;
          state.message = 'A lantern post has gone dark!';
          state.messageTimer = 3;
        }
      }
    }

    // Carried torches burn out one at a time; the next torch lights itself.
    if (player.torches > 0) {
      if (player.torchTimer <= 0) player.torchTimer = TORCH_DURATION;
      player.torchTimer -= dt;
      if (player.torchTimer <= 0) {
        player.torches -= 1;
        player.torchTimer = player.torches > 0 ? TORCH_DURATION : 0;
        if (player.torches <= 0) {
          state.message = 'Your last torch has burned out.';
          state.messageTimer = 3;
        }
      }
    }

    state.sheltered = inFirelight(state.structures, player.x, player.y);
    applyNeeds(state, dt, state.phase === 'night', random);

    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.swing > 0) player.swing -= dt;

    // Movement, clamped to the hollow, blocked by the pond and standing walls.
    const speed = PLAYER.speed * (player.hunger < 25 ? 0.8 : 1);
    player.vx = input.move.x * speed;
    player.vy = input.move.y * speed;
    player.moving = input.move.x !== 0 || input.move.y !== 0;
    if (input.aim !== null && input.aim !== undefined) player.angle = input.aim;
    else if (player.moving) player.angle = Math.atan2(input.move.y, input.move.x);
    let nx = clamp(player.x + player.vx * dt, 30, WORLD.width - 30);
    let ny = clamp(player.y + player.vy * dt, 30, WORLD.height - 30);
    if (dist(nx, ny, state.pond.x, state.pond.y) < state.pond.r - 6) { nx = player.x; ny = player.y; }
    for (const s of state.structures) {
      if (s.kind === 'wall' && !s.broken && dist(nx, ny, s.x, s.y) < 34) { nx = player.x; ny = player.y; }
    }
    player.x = nx;
    player.y = ny;

    if (input.attack) events |= attack();
    if (events & EVENT_PICKUP) state.totals.gathered += 1;
    if (input.eat) {
      const r = eatFood(state, random);
      if (r === 'eat') events |= EVENT_EAT;
      else if (r === 'denied') events |= EVENT_DENIED;
    }
    if (input.craftId) {
      const r = craftRecipe(state, input.craftId, random);
      if (r === 'craft') {
        events |= EVENT_CRAFT;
        if (input.craftId === 'stew') state.totals.cooked += 1;
      } else if (r === 'build') {
        events |= EVENT_BUILD;
        state.totals.built += 1;
      } else events |= EVENT_DENIED;
    }
    if (input.feed) {
      const r = feedCampfire(state, random);
      if (r === 'craft') events |= EVENT_CRAFT;
      else events |= EVENT_DENIED;
    }
    if (input.repair) {
      const r = repairWall(state, random);
      if (r === 'build') events |= EVENT_BUILD;
      else events |= EVENT_DENIED;
    }

    updateGatherNodes(state.nodes, dt);
    const gloom = updateGloomlings(state, dt, random);
    if (gloom.hurt) events |= EVENT_HURT;
    if (gloom.died) events |= EVENT_GLOOMLING_DIE;
    if (gloom.wallHit) events |= EVENT_WALL_HIT;

    // Broken walls fall away.
    for (let i = state.structures.length - 1; i >= 0; i -= 1) {
      if (state.structures[i].kind === 'wall' && state.structures[i].broken) {
        burst(state.particles, state.structures[i].x, state.structures[i].y, '#8a6a42', 12, 80, random);
        state.structures.splice(i, 1);
      }
    }

    // Hollow grazers wander by day and flee from Nia.
    for (const g of state.grazers) {
      g.wobble += dt;
      const d = dist(g.x, g.y, player.x, player.y);
      if (d < 160) g.angle = Math.atan2(g.y - player.y, g.x - player.x);
      else if (random() < dt * 0.2) g.angle += (random() - 0.5) * 1.6;
      g.x = clamp(g.x + Math.cos(g.angle) * g.speed * dt, 60, WORLD.width - 60);
      g.y = clamp(g.y + Math.sin(g.angle) * g.speed * dt, 60, WORLD.height - 60);
      if (dist(g.x, g.y, state.pond.x, state.pond.y) < state.pond.r) {
        g.angle += Math.PI / 2;
      }
    }

    // Campfire embers drift up through the night.
    state.emberTimer -= dt;
    if (fire && fire.fuel > 0 && state.emberTimer <= 0) {
      emberDrift(state.particles, fire.x, fire.y - 10, random);
      state.emberTimer = 0.25;
    }

    updateParticles(state.particles, dt);
    updateFloats(state.floats, dt);

    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, setHeadline,
    darkness() { return darknessOf(state.time); },
    secondsToPhaseEnd() { return secondsToPhaseEnd(state.time); },
    campfire() { return state.structures.find((s) => s.kind === 'campfire'); },
  };
}
