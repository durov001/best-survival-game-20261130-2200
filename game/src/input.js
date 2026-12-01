// Keyboard and mouse input. Held keys steer; one-shot presses (confirm,
// pause, eat, feed, repair, craft menu, craft recipes) are queued as flags
// and taken once by the loop, so a press between two frames is never lost and
// never counted twice. The mouse aims: Nia faces the cursor and a click
// swings the torch there.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_ATTACK = 8;
export const ACTION_FEED = 16;
export const ACTION_REPAIR = 32;
export const ACTION_CRAFT_MENU = 64;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyQ']);
const FEED = new Set(['KeyF']);
const REPAIR = new Set(['KeyR']);
const CRAFT_MENU = new Set(['KeyC']);
const CRAFT = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);

export function createInput(canvas, onAim) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let craftKey = null;
  let mouseDown = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (FEED.has(event.code)) {
      if (!event.repeat) actions |= ACTION_FEED;
    } else if (REPAIR.has(event.code)) {
      if (!event.repeat) actions |= ACTION_REPAIR;
    } else if (CRAFT_MENU.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CRAFT_MENU;
    } else if (CRAFT.has(event.code)) {
      if (!event.repeat) craftKey = event.code.replace('Digit', '');
    } else if (event.code === 'KeyM') {
      if (!event.repeat) window.dispatchEvent(new CustomEvent('emberwood-mute'));
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = false;
    mouseDown = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    onAim(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onAim(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    mouseDown = true;
    actions |= ACTION_ATTACK | ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeCraft() {
      const taken = craftKey;
      craftKey = null;
      return taken;
    },
    mouseHeld() { return mouseDown; },
  };
}
