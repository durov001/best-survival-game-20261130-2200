// The four staged screenshot scenes behind ?shot=cover|day|dusk|dawn.
// Each one sets the real world to a moment a real game reaches — night 3's
// fight, a bright day's gathering, dusk's build scramble, dawn's tally —
// then lets the real rules run for half a second so embers, firelight and
// gloomlings are alive in the frame. The same seed always gives the same
// frame. Painted twice, then window.__shotReady is set by main.js.
//
// The numbers reconcile across the four shots (one night-3 run):
//   day 640 -> dusk 690 -> cover 690 (mid-fight, nothing scored yet)
//   -> dawn 690 + 250 night bonus + 5 walls x 40 = 1,140.
// Hunger: day 78 -> dusk 58 -> cover 54 (night drain) -> dawn 71, because
// Nia really eats a stew at dawn (26 drained + 45 from the stew = 71) and
// the "+45 HUNGER +25 HP" popup is the one eatFood() itself prints.
// Where a shot needs a pickup, a swing or a meal, it performs the real
// action through world.step instead of hardcoding the result.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { burst, dissolveBurst } from './particles.js';
import { SCREEN_PLAY } from './hud.js';

const CAMP = { x: 1300, y: 900 };
const IDLE = { move: { x: 0, y: 0 }, aim: null, attack: false, eat: false, craftId: null, feed: false, repair: false };

function idleSteps(world, n) {
  for (let i = 0; i < n; i += 1) world.step(STEP, IDLE);
}

function attackStep(world) {
  world.state.player.attackTimer = 0;
  world.step(STEP, { ...IDLE, attack: true });
}

/** The camp's walls as one contiguous palisade arc around the campfire —
 * five segments, tangent to a 120 px circle, not scattered singles. The
 * starter wall reset() adds is removed first, so the camp always holds
 * exactly five walls and the dawn tally's "5/5" is true. One segment
 * (the top one) is cracked at 2/5 durability. */
function stockCampWalls(world, damaged) {
  const s = world.state;
  s.structures = s.structures.filter((st) => st.kind !== 'wall');
  const fire = world.campfire();
  // Tight arc (radius 105, 25° steps): neighbouring 52 px planks overlap
  // slightly, so the five segments read as one contiguous palisade, not
  // scattered sticks.
  const angles = [-140, -115, -90, -65, -40].map((d) => (d * Math.PI) / 180);
  angles.forEach((a, i) => {
    s.structures.push({
      kind: 'wall',
      x: fire.x + Math.cos(a) * 105,
      y: fire.y + Math.sin(a) * 105,
      angle: a,
      durability: damaged && i === 2 ? 2 : 5,
      maxDurability: 5,
      broken: false,
    });
  });
}

function placeGloomling(world, x, y, opts) {
  const g = {
    x, y,
    health: opts.brute ? 90 : 30,
    maxHealth: opts.brute ? 90 : 30,
    brute: !!opts.brute,
    radius: opts.brute ? 26 : 18,
    attackTimer: opts.attackTimer ?? 1.5,
    wobble: opts.wobble ?? 0.7,
    flash: 0,
    eyesOnly: !!opts.eyesOnly,
    eyesTimer: 99,
  };
  world.state.gloomlings.push(g);
  return g;
}

/** Move a scattered gather node into the staged frame (a stump, a bush, a
 * stone) so the cover's lower half is a built camp, not empty ground. */
function moveNode(state, kind, x, y, dead) {
  const n = state.nodes.find((nd) => nd.kind === kind && nd.alive);
  if (!n) return null;
  n.x = x;
  n.y = y;
  n.hits = 0;
  if (dead) n.alive = false;
  return n;
}

function stageCover(world) {
  const s = world.state;
  world.reset();
  s.coverZoom = 1.6; // Close-up on the fight; the HUD stays at full scale.
  s.day = 3;
  s.night = 3;
  s.nightsSurvived = 2;
  s.time = 130; // Mid-night: the fight at its peak.
  s.phase = 'night';
  s.score = 689; // The real glowcap pickup below adds +1, showing 690.
  s.inv.wood = 14;
  s.inv.stone = 6;
  s.inv.fibre = 5;
  s.inv.glowcap = 2; // A real pickup below raises this to 4.
  s.inv.stew = 2;
  s.player.torches = 3;
  s.player.health = 81; // Shelter regen over the staging steps shows 82.
  s.player.hunger = 54;
  // The campfire anchors the camp, adjacent to Nia — not 200 px above her.
  const fire = world.campfire();
  fire.x = 1380;
  fire.y = 905;
  fire.fuel = 68;
  stockCampWalls(world, true);
  // Camp props fill the lower 40% of the zoomed frame (view x 930-1730,
  // y 665-1115 around Nia at 1330,890).
  moveNode(s, 'tree', 1000, 1040, true); // Chopped stump.
  moveNode(s, 'tree', 1620, 1060, true); // Chopped stump.
  moveNode(s, 'bush', 1100, 1070, false); // Berry bush.
  moveNode(s, 'bush', 1540, 1020, false); // Berry bush.
  moveNode(s, 'stone', 1480, 1080, false);
  // A real resource pickup nearby, so the cover proves gathering: Nia
  // swings once at the glowcap at her feet and really gains +2 glowcap.
  const pickup = moveNode(s, 'glowcap', 1260, 990, false);
  s.player.x = 1260;
  s.player.y = 940;
  s.player.angle = Math.PI / 2;
  if (pickup) attackStep(world);
  // The fight: Nia beside the cracked wall, mid-repair range of it, torch
  // raised at the gloomling lunging out of the firelight; one chews the
  // cracked wall, a second threat closes from the south-east, and eyes
  // watch from the treeline — placed where the HUD leaves the frame open
  // (top-centre gap, lower-left field), not behind a panel.
  s.player.x = 1330;
  s.player.y = 890;
  const lunging = placeGloomling(world, 1405, 855, { attackTimer: 2.2, wobble: 1.1 });
  placeGloomling(world, 1380, 785, { attackTimer: 1.2, wobble: 2.0 }); // At the cracked wall.
  placeGloomling(world, 1520, 980, { attackTimer: 1.8, wobble: 0.5 });
  placeGloomling(world, 1510, 710, { eyesOnly: true, wobble: 0.3 });
  placeGloomling(world, 1024, 915, { eyesOnly: true, wobble: 2.6 });
  s.player.angle = Math.atan2(lunging.y - s.player.y, lunging.x - s.player.x);
  s.player.swingAngle = s.player.angle;
  world.setHeadline('NIGHT 3 — THEY COME WITH THE DARK!', 4);
  s.message = 'Not tonight, shadows.';
  s.messageTimer = 4;
  s.waveTimer = 9999;
  s.nightSpawnTimer = 9999;
  burst(s.particles, lunging.x, lunging.y, '#b9a8ff', 10, 110, createRandom(7));
  // Prep first (embers and fireflies settle, the pack closes in), then one
  // real torch swing — and capture 0.07 s later, while the swing arc is
  // still mid-air and the struck gloomling is still flashing.
  idleSteps(world, 10);
  attackStep(world);
  idleSteps(world, 4);
  return { screen: SCREEN_PLAY, best: 1180 };
}

function stageDay(world) {
  const s = world.state;
  world.reset();
  s.day = 3;
  s.night = 3;
  s.nightsSurvived = 2;
  s.time = 48; // 0:42 of daylight left before dusk.
  s.phase = 'day';
  s.score = 639; // The real tree fell below adds +1, showing 640.
  s.inv.wood = 6; // A real chop below fells the tree and makes it 8.
  s.inv.stone = 3;
  s.inv.fibre = 2;
  s.inv.glowcap = 2;
  s.inv.stew = 0;
  s.player.torches = 0;
  s.player.health = 100;
  s.player.hunger = 78;
  // Put Nia beside a live emberwood tree, one chop from felling it, and
  // really fell it: the "+2 WOOD" popup and the wood count are the game's
  // own, not staged text.
  const tree = s.nodes.find((n) => n.kind === 'tree' && n.alive
    && Math.hypot(n.x - CAMP.x, n.y - CAMP.y) < 500);
  if (tree) {
    tree.hits = 2;
    s.player.x = tree.x - 52;
    s.player.y = tree.y + 30;
    s.player.angle = Math.atan2(tree.y - s.player.y, tree.x - s.player.x);
    // The swing hits the nearest node, so briefly hide any other node
    // inside swing range — the axe must land on this tree. (They revive
    // on the next updateGatherNodes pass, at their own spots.)
    for (const n of s.nodes) {
      if (n !== tree && n.alive && Math.hypot(n.x - s.player.x, n.y - s.player.y) < 130) {
        n.alive = false;
        n.respawn = 0.01;
      }
    }
    attackStep(world);
  }
  // A hollow grazer wanders into frame behind her.
  s.grazers[0].x = s.player.x + 260;
  s.grazers[0].y = s.player.y - 180;
  s.message = 'The hollow is bright. Gather while the sun lasts.';
  s.messageTimer = 4;
  idleSteps(world, 6);
  return { screen: SCREEN_PLAY, best: 1180 };
}

function stageDusk(world) {
  const s = world.state;
  world.reset();
  s.day = 3;
  s.night = 3;
  s.nightsSurvived = 2;
  s.time = 99; // Mid-dusk: amber-violet sky, eyes in the treeline.
  s.phase = 'dusk';
  s.score = 690;
  s.inv.wood = 9;
  s.inv.stone = 4;
  s.inv.fibre = 3;
  s.inv.glowcap = 3;
  s.inv.stew = 1;
  s.player.torches = 1;
  s.player.health = 91; // Shelter regen over the staging steps shows 92.
  s.player.hunger = 58;
  s.player.x = CAMP.x - 40;
  s.player.y = CAMP.y + 90;
  s.player.angle = -Math.PI / 2;
  const fire = world.campfire();
  fire.fuel = 55;
  stockCampWalls(world, false);
  s.craftMenuOpen = true;
  s.ghostKind = 'wall';
  s.hotbarSelected = 1;
  // Glowing eyes gather in the treeline: two inside the frame this time
  // (the old staging put all four outside it, leaving only edge arrows),
  // two far enough out that red edge arrows point at them. The in-frame
  // pair sits in open field — right of the fire gauge, below the objectives
  // — not at the top edge where panels hide them.
  placeGloomling(world, CAMP.x + 500, CAMP.y, { eyesOnly: true, wobble: 0.4 });
  placeGloomling(world, CAMP.x - 550, CAMP.y + 150, { eyesOnly: true, wobble: 1.8 });
  placeGloomling(world, CAMP.x - 740, CAMP.y + 200, { eyesOnly: true, wobble: 2.9 });
  placeGloomling(world, CAMP.x + 760, CAMP.y - 90, { eyesOnly: true, wobble: 0.9 });
  world.setHeadline('DUSK — GET TO THE FIRE', 3);
  s.warning = 'THEY SMELL THE FIRE…';
  s.warningTimer = 8;
  s.message = 'Wall or firewood? Spend the wood where it saves you.';
  s.messageTimer = 4;
  s.waveTimer = 9999;
  s.nightSpawnTimer = 9999;
  idleSteps(world, 18);
  return { screen: SCREEN_PLAY, best: 1180 };
}

function stageDawn(world) {
  const s = world.state;
  world.reset();
  s.day = 4;
  s.night = 3;
  s.nightsSurvived = 3;
  s.time = 174; // Dawn: golden light, the night just survived.
  s.phase = 'dawn';
  s.score = 1140; // 690 + 250 night bonus + 5 walls x 40 = 1,140.
  s.inv.wood = 6;
  s.inv.stone = 4;
  s.inv.fibre = 2;
  s.inv.glowcap = 1;
  s.inv.stew = 2; // One is really eaten below, leaving 1.
  s.player.torches = 2;
  s.player.health = 62; // +25 stew + ~1 shelter regen over the steps = 88.
  s.player.hunger = 26; // +45 from the stew below = 71.
  s.player.x = CAMP.x;
  s.player.y = CAMP.y + 30;
  s.player.angle = -Math.PI / 2;
  const fire = world.campfire();
  fire.fuel = 41;
  stockCampWalls(world, true);
  s.player.gloomlingsBanished = 7;
  s.tally = {
    night: 3,
    nightBonus: 250,
    wallsHeld: 5,
    wallsTotal: 5,
    wallsBonus: 200,
    total: 1140,
    nextNight: 4,
    nextPreview: 'NIGHT 4 — RAIN COMING',
  };
  s.tallyTimer = 9;
  // One last gloomling, full-bodied and dissolving in the sunrise: 30 HP,
  // so the dawn drain (25/s) leaves it visibly fading — not dead — at
  // capture, wreathed in ember motes.
  const last = placeGloomling(world, CAMP.x + 260, CAMP.y - 80, { attackTimer: 5, wobble: 1.3 });
  last.health = 30;
  last.dissolving = true;
  dissolveBurst(s.particles, last.x, last.y, createRandom(21));
  burst(s.particles, last.x, last.y, '#ffb347', 24, 110, createRandom(23));
  world.setHeadline('SURVIVED NIGHT 3!', 4);
  s.message = 'Dawn breaks over the hollow. The gloomlings dissolve.';
  s.messageTimer = 4;
  // Nia really eats the stew: hunger, health and the popup all come from
  // eatFood(), so the numbers reconcile with the cover (54 -> 26 drained
  // overnight -> 71 after the meal).
  world.step(STEP, { ...IDLE, eat: true });
  idleSteps(world, 12);
  return { screen: SCREEN_PLAY, best: 1180 };
}

/**
 * Set `world` to the named scene (cover, day, dusk or dawn; any other name
 * is the cover) and return the screen to draw over it and the best score.
 */
export function stageShot(name, world) {
  if (name === 'day') return stageDay(world);
  if (name === 'dusk') return stageDusk(world);
  if (name === 'dawn') return stageDawn(world);
  return stageCover(world);
}
