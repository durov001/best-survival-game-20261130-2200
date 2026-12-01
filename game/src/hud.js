// The HUD, in the same wood-and-brass storybook art as the world: health
// hearts and hunger bar top-left, the sun/moon dial top-centre, score and
// lanterns top-right, objectives on the left, the fire gauge on the right,
// and the six-slot hotbar along the bottom. Everything is chunky — nothing
// essential is carried by text smaller than 20 px.

import { PALETTE, RECIPES, VIEW } from './config.js';
import { canAfford, recipeById } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

export function createHud() {
  function panel(x, y, w, h, border) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border || PALETTE.hudBorder;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  function text(value, x, y, size, color, align, bold) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawHeart(x, y, size, full) {
    ctx.fillStyle = full ? PALETTE.barHealth : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x + size / 2, y + size * 0.9);
    ctx.bezierCurveTo(x - size * 0.1, y + size * 0.45, x + size * 0.15, y - size * 0.1, x + size / 2, y + size * 0.25);
    ctx.bezierCurveTo(x + size * 0.85, y - size * 0.1, x + size * 1.1, y + size * 0.45, x + size / 2, y + size * 0.9);
    ctx.fill();
  }

  function drawItemIcon(kind, x, y, size) {
    const s = size;
    if (kind === 'wood') {
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(x, y + s * 0.3, s, s * 0.4);
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.arc(x + s, y + s * 0.5, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stone') {
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s / 2, s * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#646a72';
      ctx.beginPath();
      ctx.arc(x + s * 0.35, y + s * 0.4, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'fibre') {
      ctx.strokeStyle = '#7ddb6a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + s * 0.2 + i * s * 0.25, y + s * 0.85);
        ctx.quadraticCurveTo(x + s * 0.3 + i * s * 0.2, y + s * 0.3, x + s * 0.15 + i * s * 0.3, y + s * 0.15);
        ctx.stroke();
      }
    } else if (kind === 'glowcap') {
      ctx.fillStyle = '#e8f5e0';
      ctx.fillRect(x + s * 0.42, y + s * 0.45, s * 0.16, s * 0.4);
      ctx.fillStyle = '#7ee0c2';
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s * 0.45, s * 0.36, Math.PI, 0);
      ctx.fill();
    } else if (kind === 'torch') {
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + s / 2, y + s * 0.9);
      ctx.lineTo(x + s / 2, y + s * 0.45);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s * 0.32, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stew') {
      ctx.fillStyle = '#c96a2e';
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s * 0.55, s * 0.36, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#ff7d9c';
      ctx.beginPath();
      ctx.arc(x + s * 0.35, y + s * 0.5, s * 0.1, 0, Math.PI * 2);
      ctx.arc(x + s * 0.65, y + s * 0.5, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The sun/moon dial: two rows — the day and countdown on top, the
   * sun→moon arc below it, so nothing ever overlaps the arc. */
  function drawDayNightDial(state, cx, cy) {
    const f = ((state.time % 180) + 180) % 180 / 180;
    panel(cx - 190, cy - 8, 380, 100);
    text(`DAY ${state.day}`, cx - 178, cy + 28, 26, PALETTE.text, 'left', true);
    const secs = Math.ceil(state.secondsToPhaseEndValue || 0);
    const mm = Math.floor(secs / 60);
    const ss = String(secs % 60).padStart(2, '0');
    const label = state.phase === 'day' ? `NIGHT IN ${mm}:${ss}`
      : state.phase === 'dusk' ? 'DUSK!'
      : state.phase === 'night' ? `NIGHT ${state.night} — ${mm}:${ss} LEFT`
      : 'DAWN BREAKS';
    text(label, cx + 178, cy + 28, 18, state.phase === 'night' ? '#ffb347' : PALETTE.text, 'right', true);
    // Arc with sun and moon at the ends.
    const ax = cx;
    const ay = cy + 80;
    const r = 26;
    ctx.strokeStyle = PALETTE.textDim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay, r, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(ax - r, ay, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfd8ff';
    ctx.beginPath();
    ctx.arc(ax + r, ay, 8, 0, Math.PI * 2);
    ctx.fill();
    const a = Math.PI + f * Math.PI;
    const mx = ax + Math.cos(a) * r;
    const my = ay + Math.sin(a) * r;
    ctx.fillStyle = f < 0.5 ? '#ffd27a' : '#cfd8ff';
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx, my, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawObjectives(state) {
    const walls = state.structures.filter((s) => s.kind === 'wall').length;
    // "Survive the night" only ticks once a night has actually been survived
    // (nightsSurvived counts dawns) and never during the day — the day shot
    // used to tick it at noon.
    const survived = (state.nightsSurvived || 0) > 0
      && (state.phase === 'night' || state.phase === 'dawn');
    const rows = [
      { done: state.inv.wood >= 6, label: `Chop 6 wood  ${Math.min(6, state.inv.wood)}/6` },
      { done: walls >= 2, label: `Build 2 walls  ${Math.min(2, walls)}/2` },
      { done: state.inv.stew >= 1, label: `Cook a stew  ${Math.min(1, state.inv.stew)}/1` },
      { done: survived, label: `Survive the night` },
    ];
    // Moved down to y=190 so the headline bar (y=124-178) clears the title.
    panel(16, 190, 272, 34 + rows.length * 30);
    text('LANTERNKEEPER\'S TASKS', 30, 218, 17, PALETTE.hudBorder, 'left', true);
    rows.forEach((r, i) => {
      const y = 246 + i * 30;
      ctx.fillStyle = r.done ? PALETTE.ok : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(32, y - 6, 8, 0, Math.PI * 2);
      ctx.fill();
      if (r.done) {
        ctx.strokeStyle = '#0e2016';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(27, y - 6);
        ctx.lineTo(31, y - 2);
        ctx.lineTo(38, y - 11);
        ctx.stroke();
      }
      text(r.label, 48, y, 19, r.done ? PALETTE.ok : PALETTE.text, 'left');
    });
  }

  function drawHotbar(state) {
    const slots = [
      { kind: 'wood', count: state.inv.wood, label: 'WOOD' },
      { kind: 'stone', count: state.inv.stone, label: 'STONE' },
      { kind: 'fibre', count: state.inv.fibre, label: 'FIBRE' },
      { kind: 'glowcap', count: state.inv.glowcap, label: 'GLOWCAP' },
      { kind: 'torch', count: state.player.torches, label: 'TORCH' },
      { kind: 'stew', count: state.inv.stew, label: 'STEW' },
    ];
    const w = 78;
    const gap = 8;
    const total = slots.length * w + (slots.length - 1) * gap;
    const x0 = (VIEW.width - total) / 2;
    const y = VIEW.height - 92;
    slots.forEach((s, i) => {
      const x = x0 + i * (w + gap);
      const selected = state.hotbarSelected === i;
      ctx.fillStyle = selected ? 'rgba(232, 178, 58, 0.35)' : PALETTE.hudPanel;
      ctx.fillRect(x, y, w, 78);
      ctx.strokeStyle = selected ? '#ffd27a' : PALETTE.hudBorder;
      ctx.lineWidth = selected ? 4 : 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, 76);
      drawItemIcon(s.kind, x + 19, y + 6, 40);
      text(String(s.count), x + w - 8, y + 26, 24, PALETTE.text, 'right', true);
      text(s.label, x + 8, y + 70, 14, PALETTE.textDim, 'left', true);
      text(`[${i + 1}]`, x + 8, y + 18, 15, PALETTE.textDim, 'left');
    });
  }

  function drawFireGauge(state) {
    const fire = state.structures.find((s) => s.kind === 'campfire');
    const fuel = fire ? fire.fuel : 0;
    const x = VIEW.width - 64;
    const y = 196;
    const h = 150;
    panel(x - 8, y - 34, 48, h + 66);
    text('FIRE', x + 16, y - 12, 18, PALETTE.text, 'center', true);
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(x, y, 32, h);
    const fh = (fuel / 100) * h;
    ctx.fillStyle = fuel < 25 ? PALETTE.danger : '#ff9a3c';
    ctx.fillRect(x, y + h - fh, 32, fh);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 32, h);
    text(`${Math.round(fuel)}%`, x + 16, y + h + 24, 20, fuel < 25 ? PALETTE.danger : PALETTE.text, 'center', true);
    if (fuel < 25) text('FEED IT! (F)', x + 16, y + h + 46, 15, PALETTE.danger, 'center', true);
  }

  function drawCraftMenu(state) {
    if (!state.craftMenuOpen) return;
    const w = 420;
    const h = 46 + RECIPES.length * 52;
    const x = VIEW.width - w - 16;
    const y = 380;
    panel(x, y, w, h);
    text('CRAFT — AT THE CAMPFIRE', x + 16, y + 30, 20, PALETTE.hudBorder, 'left', true);
    RECIPES.forEach((r, i) => {
      const ry = y + 44 + i * 52;
      const ok = canAfford(state.inv, r);
      drawItemIcon(r.id === 'wall' ? 'wood' : r.id, x + 16, ry, 34);
      text(`[${r.key}] ${r.name}`, x + 58, ry + 20, 20, ok ? PALETTE.text : PALETTE.textDim, 'left', true);
      const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      text(cost, x + w - 16, ry + 20, 18, ok ? PALETTE.ok : PALETTE.danger, 'right');
      text(r.blurb, x + 58, ry + 42, 15, PALETTE.textDim, 'left');
    });
  }

  function drawHeadline(state) {
    if (state.headlineTimer > 0 && state.headline) {
      const alpha = Math.min(1, state.headlineTimer);
      ctx.globalAlpha = alpha;
      ctx.font = `bold 36px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 20, 24, 0.85)';
      const w = ctx.measureText(state.headline).width + 48;
      // y=124 sits in the gap between the dial (ends 116) and the objectives
      // panel (starts 190) — the headline no longer clips the panel title.
      ctx.fillRect((VIEW.width - w) / 2, 124, w, 54);
      ctx.strokeStyle = PALETTE.hudBorder;
      ctx.lineWidth = 3;
      ctx.strokeRect((VIEW.width - w) / 2 + 1.5, 125.5, w - 3, 51);
      ctx.fillStyle = '#ffd27a';
      ctx.fillText(state.headline, VIEW.width / 2, 162);
      ctx.globalAlpha = 1;
    }
    if (state.warningTimer > 0 && state.warning) {
      ctx.font = `bold 26px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.danger;
      ctx.fillText(state.warning, VIEW.width / 2, 214);
    }
    if (state.messageTimer > 0 && state.message) {
      ctx.font = `20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.message, VIEW.width / 2, VIEW.height - 114);
    }
  }

  function drawTally(state) {
    if (!state.tally || state.tallyTimer <= 0) return;
    const t = state.tally;
    const w = 460;
    const h = 240;
    // Down-left, clear of Nia centre-frame and of the objectives panel above
    // (objectives now end at y=344).
    const x = 40;
    const y = 356;
    panel(x, y, w, h);
    text(`NIGHT ${t.night} TALLY`, x + w / 2, y + 38, 28, PALETTE.hudBorder, 'center', true);
    text(`Night bonus  +${t.nightBonus}`, x + 30, y + 80, 22, PALETTE.text, 'left');
    text(`Walls held ${t.wallsHeld}/${t.wallsTotal}  +${t.wallsBonus}`, x + 30, y + 112, 22, PALETTE.text, 'left');
    text(`Gloomlings banished  ${state.player.gloomlingsBanished}`, x + 30, y + 144, 22, PALETTE.text, 'left');
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.beginPath();
    ctx.moveTo(x + 30, y + 162);
    ctx.lineTo(x + w - 30, y + 162);
    ctx.stroke();
    text(`TOTAL  ${t.total.toLocaleString('en-US')}`, x + w / 2, y + 200, 30, '#ffd27a', 'center', true);
    text(t.nextPreview, x + w / 2, y + 230, 18, PALETTE.textDim, 'center', true);
  }

  function drawEdgeArrows(state) {
    // Red arrows at the screen edge point at gloomlings the camera cannot see.
    const cam = state.cameraValue;
    if (!cam) return;
    for (const g of state.gloomlings) {
      const sx = g.x - (cam.x - VIEW.width / 2);
      const sy = g.y - (cam.y - VIEW.height / 2);
      if (sx > 40 && sx < VIEW.width - 40 && sy > 40 && sy < VIEW.height - 40) continue;
      // Clamped into the open field, clear of every HUD panel: the top
      // bars (y<190), the objectives panel (x<288), the fire gauge and
      // craft menu (x>830), and the hotbar (y>610). An arrow on a panel
      // reads as a glitch, not a warning.
      let cx = Math.max(320, Math.min(830, sx));
      let cy = Math.max(210, Math.min(600, sy));
      if (state.tally && state.tallyTimer > 0 && cx < 500 && cy > 356) cy = 340;
      const a = Math.atan2(sy - cy, sx - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.danger;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawScreen(state, screen, best) {
    // Top-left: each label gets its own row above its bar — HEALTH no longer
    // shares a row with the hearts, HUNGER no longer collides with its bar.
    panel(16, 16, 340, 156);
    text('HEALTH', 30, 40, 17, PALETTE.textDim, 'left', true);
    const hearts = Math.ceil(state.player.health / 20);
    for (let i = 0; i < 5; i += 1) drawHeart(30 + i * 34, 48, 26, i < hearts);
    text(`${Math.ceil(state.player.health)}/100`, 326, 70, 20, PALETTE.text, 'right', true);
    text('HUNGER', 30, 102, 17, PALETTE.textDim, 'left', true);
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(30, 110, 190, 20);
    ctx.fillStyle = PALETTE.barHunger;
    ctx.fillRect(30, 110, 190 * (state.player.hunger / 100), 20);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 110, 190, 20);
    text(`${Math.round(state.player.hunger)}%`, 232, 128, 20, PALETTE.text, 'left', true);
    if (state.player.buff) {
      text('STEW BUFF +RESTED', 30, 152, 17, PALETTE.ok, 'left', true);
    } else if (state.sheltered) {
      text('SHELTERED +RESTED', 30, 152, 17, PALETTE.ok, 'left', true);
    }
    drawDayNightDial(state, 640, 24);
    // Top-right: score, then LANTERNS on its own row, its progress dots on
    // the next row, and the nights count on the last row — nothing shares a
    // row with the dots any more. Widened to 260 so the label clears them.
    const survived = Math.min(5, state.nightsSurvived || 0);
    panel(VIEW.width - 276, 16, 260, 156);
    text('SCORE', VIEW.width - 262, 42, 18, PALETTE.textDim, 'left', true);
    text(state.score.toLocaleString('en-US'), VIEW.width - 30, 74, 36, '#ffd27a', 'right', true);
    text('LANTERNS', VIEW.width - 262, 104, 17, PALETTE.textDim, 'left', true);
    for (let i = 0; i < 5; i += 1) {
      const lx = VIEW.width - 262 + i * 26;
      ctx.fillStyle = i < survived ? '#ffd27a' : 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.arc(lx + 8, 124, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text(`${survived}/5 NIGHTS`, VIEW.width - 30, 152, 16, PALETTE.textDim, 'right');
    drawObjectives(state);
    drawFireGauge(state);
    drawHotbar(state);
    drawCraftMenu(state);
    drawEdgeArrows(state);
    drawHeadline(state);
    drawTally(state);
  }

  function drawTitlePanel(best) {
    ctx.fillStyle = 'rgba(10, 26, 32, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('EMBERWOOD', VIEW.width / 2, 190, 84, '#ffd27a', 'center', true);
    text('Lanternkeeper of the Hollow', VIEW.width / 2, 240, 32, PALETTE.text, 'center');
    text('You are Nia, last lanternkeeper of a glowing hollow forest.', VIEW.width / 2, 300, 22, PALETTE.textDim, 'center');
    text('Gather by day. Build by dusk. Survive five nights — and relight the Great Lantern.', VIEW.width / 2, 332, 22, PALETTE.textDim, 'center');
    text('WASD move  •  Mouse aim, click to swing  •  1-4 craft  •  Q eat  •  F feed fire  •  R repair', VIEW.width / 2, 400, 20, PALETTE.text, 'center');
    text('Press Space or click to begin', VIEW.width / 2, 460, 26, '#ffd27a', 'center', true);
    if (best > 0) text(`Best score ${best.toLocaleString('en-US')}`, VIEW.width / 2, 510, 20, PALETTE.textDim, 'center');
  }

  function drawEndPanel(state, best, won) {
    ctx.fillStyle = 'rgba(10, 26, 32, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const title = won ? 'THE GREAT LANTERN BURNS AGAIN!' : 'THE HOLLOW CLAIMS ANOTHER KEEPER';
    text(title, VIEW.width / 2, 210, 44, won ? '#ffd27a' : PALETTE.danger, 'center', true);
    text(won ? 'Five nights survived. Dawn belongs to the hollow once more.' : `Nia fell on night ${state.night}, day ${state.day}.`, VIEW.width / 2, 260, 22, PALETTE.text, 'center');
    text(`Score ${state.score.toLocaleString('en-US')}   •   Gloomlings banished ${state.player.gloomlingsBanished}`, VIEW.width / 2, 320, 24, PALETTE.text, 'center', true);
    text(`Best ${Math.max(best, state.score).toLocaleString('en-US')}`, VIEW.width / 2, 360, 20, PALETTE.textDim, 'center');
    text('Press Space or click to play again', VIEW.width / 2, 430, 26, '#ffd27a', 'center', true);
  }

  function drawPausedPanel() {
    ctx.fillStyle = 'rgba(10, 26, 32, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text('PAUSED', VIEW.width / 2, 300, 56, PALETTE.text, 'center', true);
    text('The gloomlings wait for no one — except now.', VIEW.width / 2, 350, 22, PALETTE.textDim, 'center');
    text('Press P to resume', VIEW.width / 2, 410, 24, '#ffd27a', 'center', true);
  }

  let ctx;
  return {
    bind(context) { ctx = context; },
    drawScreen, drawTitlePanel, drawEndPanel, drawPausedPanel, drawItemIcon,
  };
}
