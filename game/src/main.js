// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, game over and victory (five
// nights survived, the Great Lantern relit).
//
// ?seed=N fixes the island. ?shot=cover|day|dusk|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUILD, EVENT_CHOP, EVENT_CRAFT, EVENT_DAWN, EVENT_DENIED, EVENT_EAT,
  EVENT_GLOOMLING_DIE, EVENT_HURT, EVENT_MINE, EVENT_NIGHT, EVENT_OVER,
  EVENT_PICKUP, EVENT_WALL_HIT, EVENT_WIN, createWorld,
} from './world.js';
import { createAudio } from './audio.js';
import {
  ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_MENU, ACTION_EAT, ACTION_FEED,
  ACTION_PAUSE, ACTION_REPAIR, createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { createHud, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './hud.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const RECIPE_KEYS = { 1: 'torch', 2: 'wall', 3: 'stew', 4: 'lantern' };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
window.__emberwood = world;
const renderer = createRenderer(canvas);
const hud = createHud();
hud.bind(canvas.getContext('2d'));
const audio = createAudio();

/** Values the renderer and HUD read off the state each frame. */
function syncDerived() {
  const s = world.state;
  s.darknessValue = world.darkness();
  s.secondsToPhaseEndValue = world.secondsToPhaseEnd();
  s.cameraValue = renderer.camera;
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    syncDerived();
    renderer.draw(world.state, performance.now() / 1000);
    hud.drawScreen(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let aimAngle = null;
  let lastMouseMove = 0;
  const input = createInput(canvas, (sx, sy) => {
    const w = renderer.screenToWorld(sx, sy);
    const p = world.state.player;
    aimAngle = Math.atan2(w.y - p.y, w.x - p.x);
    lastMouseMove = performance.now();
  });
  window.addEventListener('emberwood-mute', () => {
    const muted = audio.toggleMute();
    world.state.message = muted ? 'Sound muted (M to unmute).' : 'Sound on.';
    world.state.messageTimer = 2;
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood before night falls.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `Victory! The Great Lantern burns again. Score ${world.state.score}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function playEventSound(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_GLOOMLING_DIE) audio.gloomlingDie();
    if (events & EVENT_WALL_HIT) audio.wallHit();
    if (events & EVENT_NIGHT) audio.nightfall();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_DENIED) audio.denied();
    if (events & EVENT_WIN) audio.dawn();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const craftKey = input.takeCraft();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_CRAFT_MENU) {
        world.state.craftMenuOpen = !world.state.craftMenuOpen;
        world.state.ghostKind = world.state.craftMenuOpen ? 'wall' : null;
      }
      if (craftKey && RECIPE_KEYS[craftKey]) {
        world.state.hotbarSelected = Number(craftKey) - 1;
      }
      const aimExpired = now - lastMouseMove > 2500;
      const stepInput = {
        move: input.move(),
        aim: aimExpired ? null : aimAngle,
        attack: Boolean(actions & ACTION_ATTACK) || input.mouseHeld(),
        eat: Boolean(actions & ACTION_EAT),
        craftId: craftKey ? RECIPE_KEYS[craftKey] || null : null,
        feed: Boolean(actions & ACTION_FEED),
        repair: Boolean(actions & ACTION_REPAIR),
      };
      while (accumulator >= STEP) {
        const events = world.step(STEP, stepInput);
        playEventSound(events);
        if (events & EVENT_OVER) {
          endGame(Boolean(events & EVENT_WIN));
          break;
        }
        // One-shot inputs are consumed by the first step, not every step.
        stepInput.attack = false;
        stepInput.eat = false;
        stepInput.craftId = null;
        stepInput.feed = false;
        stepInput.repair = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.setNight(world.darkness(), world.state.sheltered);
    syncDerived();
    renderer.draw(world.state, now / 1000);
    if (screen === SCREEN_TITLE) hud.drawTitlePanel(best);
    else if (screen === SCREEN_PAUSED) hud.drawPausedPanel();
    else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      hud.drawScreen(world.state, screen, best);
      hud.drawEndPanel(world.state, best, screen === SCREEN_WIN);
    } else {
      hud.drawScreen(world.state, screen, best);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwood. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
