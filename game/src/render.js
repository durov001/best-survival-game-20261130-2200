// Drawing only: the hollow, its light and its weather, pixels out. The camera
// follows Nia; night is a dark-teal wash with holes of warm firelight punched
// through it, so the world stays legible after dark — never a black frame.

import { CAMPFIRE, PALETTE, VIEW, WORLD } from './config.js';
import { campfireLightRadius } from './daynight.js';
import { wallGhostPosition } from './crafting.js';

const TWO_PI = Math.PI * 2;

function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas');
  mask.width = VIEW.width;
  mask.height = VIEW.height;
  const mctx = mask.getContext('2d');
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  const view = { scale: 1, x: 0, y: 0 };
  // World zoom for staged close-ups (cover): 1 everywhere else. The HUD is
  // drawn after draw() restores the plain view transform, so it never zooms.
  let zoomF = 1;
  let viewW = VIEW.width;
  let viewH = VIEW.height;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * ratio);
    const h = Math.round(window.innerHeight * ratio);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / VIEW.width, h / VIEW.height);
    view.x = (w - VIEW.width * view.scale) / 2;
    view.y = (h - VIEW.height * view.scale) / 2;
  }

  function screenToWorld(sx, sy) {
    const lx = (sx * (window.devicePixelRatio || 1) - view.x) / view.scale;
    const ly = (sy * (window.devicePixelRatio || 1) - view.y) / view.scale;
    return { x: lx / zoomF + camera.x - viewW / 2, y: ly / zoomF + camera.y - viewH / 2 };
  }

  function updateCamera(state) {
    zoomF = state.coverZoom || 1;
    viewW = VIEW.width / zoomF;
    viewH = VIEW.height / zoomF;
    camera.x = Math.max(viewW / 2, Math.min(WORLD.width - viewW / 2, state.player.x));
    camera.y = Math.max(viewH / 2, Math.min(WORLD.height - viewH / 2, state.player.y));
  }

  function ground(state, darkness) {
    const ox = camera.x - viewW / 2;
    const oy = camera.y - viewH / 2;
    const dayGround = darkness < 0.5 ? PALETTE.dayGround : PALETTE.nightGround;
    ctx.fillStyle = dayGround;
    // Offset coords: (0,0) is the camera corner, like every other draw call.
    ctx.fillRect(0, 0, viewW, viewH);
    // Irregular ground patches (small, varied ellipses — not the old big
    // polka-dot circles), plus grass tufts, so the day ground reads as a
    // forest floor instead of flat dots.
    const patchA = darkness < 0.5 ? PALETTE.dayGround2 : '#1a3a42';
    const patchB = darkness < 0.5 ? '#8fbf68' : '#1e4048';
    const tuft = darkness < 0.5 ? '#5d8a42' : '#22484e';
    const step = 56;
    const x0 = Math.floor(ox / step) * step;
    const y0 = Math.floor(oy / step) * step;
    for (let wy = y0; wy < oy + viewH + step; wy += step) {
      for (let wx = x0; wx < ox + viewW + step; wx += step) {
        const h = hash(wx / step, wy / step);
        const cx = wx + 12 + h * 32 - ox;
        const cy = wy + 10 + hash(wx, wy) * 36 - oy;
        if (h < 0.16) {
          ctx.fillStyle = patchA;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 10 + h * 60, 6 + h * 30, h * 3, 0, TWO_PI);
          ctx.fill();
        } else if (h > 0.9) {
          ctx.fillStyle = patchB;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 8 + h * 10, 5 + h * 6, h * 2, 0, TWO_PI);
          ctx.fill();
        } else if (h > 0.55 && h < 0.68) {
          // Grass tufts: three short strokes.
          ctx.strokeStyle = tuft;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let b = -1; b <= 1; b += 1) {
            ctx.moveTo(cx + b * 5, cy + 6);
            ctx.lineTo(cx + b * 6, cy - 4 - Math.abs(b) * -2);
          }
          ctx.stroke();
        }
      }
    }
    // A worn dirt path from the campfire south-east through the hollow.
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      ctx.fillStyle = darkness < 0.5 ? '#a98a5a' : '#2c4a4e';
      for (let i = 0; i < 16; i += 1) {
        const px = fire.x - 40 + i * 30 - ox;
        const py = fire.y + 70 + Math.sin(i * 0.9) * 34 + i * 7 - oy;
        ctx.beginPath();
        ctx.ellipse(px, py, 24 + hash(i, 3) * 10, 13 + hash(i, 5) * 6, 0.2, 0, TWO_PI);
        ctx.fill();
      }
    }
    // The pond, north-west.
    const pond = state.pond;
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.beginPath();
    ctx.arc(pond.x - ox, pond.y - oy, pond.r, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    ctx.beginPath();
    ctx.arc(pond.x - ox, pond.y - oy, pond.r - 14, 0, TWO_PI);
    ctx.fill();
    // The stone ring, south-east.
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TWO_PI;
      const sx = state.stoneRing.x + Math.cos(a) * state.stoneRing.r - ox;
      const sy = state.stoneRing.y + Math.sin(a) * state.stoneRing.r - oy;
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.arc(sx, sy, 16, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.arc(sx - 3, sy - 4, 11, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawTree(n, ox, oy, time) {
    const x = n.x - ox;
    const y = n.y - oy;
    if (!n.alive) {
      ctx.fillStyle = '#5a3a1e';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#8a6a42';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, TWO_PI);
      ctx.fill();
      return;
    }
    // Trees vary in size and canopy shape so the wood never reads as
    // identical lollipops.
    const ts = 0.8 + hash(n.x, n.y) * 0.55;
    const tall = hash(n.y, n.x) > 0.5 ? 1.25 : 1;
    const sway = Math.sin(time * 0.8 + n.wobble) * 3;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 6 * ts, y - 18 * ts * tall, 12 * ts, 34 * ts);
    const leaf = n.tint < 0.4 ? PALETTE.emberLeaf : PALETTE.treeLeaf;
    const leaf2 = n.tint < 0.4 ? '#f09a3e' : PALETTE.treeLeaf2;
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.arc(x + sway, y - 34 * ts * tall, 26 * ts, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = leaf2;
    ctx.beginPath();
    ctx.arc(x - 12 * ts + sway, y - 22 * ts, 18 * ts, 0, TWO_PI);
    ctx.arc(x + 14 * ts + sway, y - 22 * ts, 18 * ts, 0, TWO_PI);
    ctx.arc(x + (hash(n.x, 7) - 0.5) * 30 * ts + sway, y - 44 * ts * tall, 13 * ts, 0, TWO_PI);
    ctx.fill();
    if (n.tint < 0.4) {
      ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
      ctx.beginPath();
      ctx.arc(x + sway, y - 34, 5 + Math.sin(time * 3 + n.wobble) * 1.5, 0, TWO_PI);
      ctx.fill();
    }
    if (n.hits > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 6);
      ctx.lineTo(x + 8, y + 4);
      ctx.stroke();
    }
  }

  function drawNodes(state, ox, oy, time) {
    for (const n of state.nodes) {
      const x = n.x - ox;
      const y = n.y - oy;
      if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
      if (n.kind === 'tree') { drawTree(n, ox, oy, time); continue; }
      if (n.kind === 'stone') {
        if (!n.alive) continue;
        // Darker rim + bright top highlight so stone nodes stop blending
        // into the grass.
        ctx.fillStyle = '#454a51';
        ctx.beginPath();
        ctx.arc(x, y, 24, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.arc(x - 3, y - 4, 17, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(x - 8, y - 10, 6, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(x + 6, y + 6, 4, 0, TWO_PI);
        ctx.fill();
        continue;
      }
      if (n.kind === 'glowcap') {
        if (!n.alive) continue;
        const pulse = 0.7 + Math.sin(time * 2.4 + n.wobble) * 0.3;
        ctx.fillStyle = PALETTE.glowcapStem;
        ctx.fillRect(x - 3, y - 6, 6, 14);
        ctx.fillStyle = PALETTE.glowcap;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(x, y - 8, 11, Math.PI, 0);
        ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      // Berry bush.
      if (!n.alive) continue;
      ctx.fillStyle = PALETTE.bush;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, TWO_PI);
      ctx.arc(x - 12, y + 6, 12, 0, TWO_PI);
      ctx.arc(x + 12, y + 6, 12, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ff7d9c';
      ctx.beginPath();
      ctx.arc(x - 6, y - 4, 3.5, 0, TWO_PI);
      ctx.arc(x + 7, y - 2, 3.5, 0, TWO_PI);
      ctx.arc(x + 1, y + 6, 3.5, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawCampfire(s, ox, oy, time) {
    const x = s.x - ox;
    const y = s.y - oy;
    ctx.fillStyle = '#5f646b';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#8a8f96';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, TWO_PI);
    ctx.fill();
    if (s.fuel <= 0) {
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.arc(x, y - 4, 8, 0, TWO_PI);
      ctx.fill();
      return;
    }
    const flick = Math.sin(time * 11) * 3 + Math.sin(time * 23) * 2;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(x - 14, y);
    ctx.quadraticCurveTo(x - 10, y - 26 - flick, x, y - 34 - flick);
    ctx.quadraticCurveTo(x + 10, y - 26 - flick, x + 14, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 6, y - 18 - flick, x, y - 24 - flick);
    ctx.quadraticCurveTo(x + 6, y - 18 - flick, x + 9, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(x, y - 6, 6 + flick * 0.3, 0, TWO_PI);
    ctx.fill();
    // Crossed logs.
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 4);
    ctx.lineTo(x + 16, y - 2);
    ctx.moveTo(x + 16, y + 4);
    ctx.lineTo(x - 16, y - 2);
    ctx.stroke();
  }

  function drawStructures(state, ox, oy, time) {
    for (const s of state.structures) {
      const x = s.x - ox;
      const y = s.y - oy;
      if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
      if (s.kind === 'campfire') { drawCampfire(s, ox, oy, time); continue; }
      if (s.kind === 'lantern') {
        const lit = (s.fuel ?? 100) > 0;
        ctx.strokeStyle = '#4a3220';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, y + 14);
        ctx.lineTo(x, y - 26);
        ctx.stroke();
        ctx.fillStyle = '#2a1f14';
        ctx.fillRect(x - 10, y - 38, 20, 16);
        if (lit) {
          ctx.fillStyle = PALETTE.fireCore;
          ctx.beginPath();
          ctx.arc(x, y - 30, 6 + Math.sin(time * 6 + x) * 1, 0, TWO_PI);
          ctx.fill();
        } else {
          // Spent post: a dead grey ember, no glow — the light is gone.
          ctx.fillStyle = '#5a5a55';
          ctx.beginPath();
          ctx.arc(x, y - 30, 4, 0, TWO_PI);
          ctx.fill();
        }
        continue;
      }
      // Palisade wall: banded timber, cracks show damage.
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.angle + Math.PI / 2);
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(-26, -12, 52, 24);
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(-26, -12, 52, 8);
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 16, -12);
        ctx.lineTo(i * 16, 12);
        ctx.stroke();
      }
      ctx.strokeStyle = '#e8b23a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();
      if (s.durability < s.maxDurability) {
        ctx.strokeStyle = 'rgba(20,10,5,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -12);
        ctx.lineTo(-2, -2);
        ctx.lineTo(-10, 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, -10);
        ctx.lineTo(6, 2);
        ctx.lineTo(12, 10);
        ctx.stroke();
      }
      ctx.restore();
      // Durability pips above a hurt wall.
      if (s.durability < s.maxDurability) {
        for (let i = 0; i < s.maxDurability; i += 1) {
          ctx.fillStyle = i < s.durability ? '#7ddb6a' : '#ff5a3c';
          ctx.fillRect(x - 22 + i * 9, y - 34, 7, 7);
        }
      }
    }
  }

  function drawGrazer(g, ox, oy, time) {
    const x = g.x - ox;
    const y = g.y - oy;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 20, 6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(g.angle);
    ctx.fillStyle = PALETTE.grazerBody;
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, TWO_PI);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, -2, 8, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.moveTo(22, -8);
    ctx.lineTo(28, -18);
    ctx.lineTo(26, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.lineTo(20, -18);
    ctx.lineTo(24, -7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGloomling(g, ox, oy, time) {
    const x = g.x - ox;
    const y = g.y - oy;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    // Eyes first: gloomlings announce themselves from the treeline.
    if (g.eyesOnly) {
      const bob = Math.sin(time * 2 + g.wobble) * 2;
      ctx.fillStyle = PALETTE.gloomlingEye;
      ctx.beginPath();
      ctx.arc(x - 6, y - 8 + bob, 3.5, 0, TWO_PI);
      ctx.arc(x + 6, y - 8 + bob, 3.5, 0, TWO_PI);
      ctx.fill();
      return;
    }
    const s = (g.brute ? 1.5 : 1) * 1.25;
    const sway = Math.sin(g.wobble) * 3;
    // A gloomling dissolving at dawn fades out instead of vanishing —
    // still solid enough to read as a body, wreathed in embers.
    if (g.dissolving) ctx.globalAlpha = 0.7;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 20 * s, 18 * s, 6, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = g.flash > 0 ? '#c9b8ff' : PALETTE.gloomlingBody;
    ctx.beginPath();
    ctx.moveTo(x - 12 * s, y + 20 * s);
    ctx.quadraticCurveTo(x - 16 * s + sway, y - 18 * s, x - 6 * s, y - 30 * s);
    ctx.quadraticCurveTo(x, y - 38 * s, x + 6 * s, y - 30 * s);
    ctx.quadraticCurveTo(x + 16 * s + sway, y - 18 * s, x + 12 * s, y + 20 * s);
    ctx.closePath();
    ctx.fill();
    // Ragged arms reaching for the light.
    ctx.strokeStyle = g.flash > 0 ? '#c9b8ff' : PALETTE.gloomlingBody;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(x - 10 * s, y - 8 * s);
    ctx.lineTo(x - 24 * s + sway, y + 4 * s);
    ctx.moveTo(x + 10 * s, y - 8 * s);
    ctx.lineTo(x + 24 * s + sway, y + 4 * s);
    ctx.stroke();
    if (g.brute) {
      ctx.strokeStyle = '#d8c8ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 8 * s, y - 32 * s);
      ctx.lineTo(x - 16 * s, y - 46 * s);
      ctx.moveTo(x + 8 * s, y - 32 * s);
      ctx.lineTo(x + 16 * s, y - 46 * s);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gloomlingEye;
    ctx.beginPath();
    ctx.arc(x - 5 * s, y - 24 * s, 3.5 * s, 0, TWO_PI);
    ctx.arc(x + 5 * s, y - 24 * s, 3.5 * s, 0, TWO_PI);
    ctx.fill();
    if (g.health < g.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 18 * s, y - 48 * s, 36 * s, 5);
      ctx.fillStyle = '#b9a8ff';
      ctx.fillRect(x - 18 * s, y - 48 * s, 36 * s * (g.health / g.maxHealth), 5);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(state, ox, oy, time) {
    const p = state.player;
    const x = p.x - ox;
    const y = p.y - oy;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 18, 6, 0, 0, TWO_PI);
    ctx.fill();
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    if (blink) return;
    // Nia is drawn 1.5x her collision size: the hero must read large
    // centre-frame, not as a small dot in an empty field.
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.5, 1.5);
    ctx.translate(-x, -y);
    const bob = p.moving ? Math.sin(time * 10) * 2 : Math.sin(time * 2) * 1;
    // Torch swing arc.
    if (p.swing > 0) {
      const t = 1 - p.swing / 0.24;
      const a0 = p.swingAngle - 1.1 + t * 2.2;
      ctx.strokeStyle = 'rgba(255, 210, 122, 0.9)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(x, y - 6, 44, a0 - 0.5, a0 + 0.5);
      ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(x + Math.cos(a0) * 44, y - 6 + Math.sin(a0) * 44, 7, 0, TWO_PI);
      ctx.fill();
    }
    // Cloak and dress.
    ctx.fillStyle = PALETTE.playerDress;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 14);
    ctx.quadraticCurveTo(x - 14, y - 8, x - 6, y - 12);
    ctx.lineTo(x + 6, y - 12);
    ctx.quadraticCurveTo(x + 14, y - 8, x + 12, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 10);
    ctx.quadraticCurveTo(x - 16, y + 8, x - 10, y + 12);
    ctx.lineTo(x + 10, y + 12);
    ctx.quadraticCurveTo(x + 16, y + 8, x + 13, y - 10);
    ctx.closePath();
    ctx.fill();
    // Head with hood.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 20, 9, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(x, y - 22, 11, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 22);
    ctx.quadraticCurveTo(x - 4, y - 36, x + 2, y - 30);
    ctx.lineTo(x + 11, y - 22);
    ctx.closePath();
    ctx.fill();
    // Lantern glow in the left hand, torch in the right when carried.
    const lx = x + Math.cos(p.angle + 2.4) * 16;
    const ly = y - 4 + Math.sin(p.angle + 2.4) * 10;
    ctx.fillStyle = '#2a1f14';
    ctx.fillRect(lx - 4, ly - 8, 8, 12);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(lx, ly - 2, 4 + Math.sin(time * 6) * 0.8, 0, TWO_PI);
    ctx.fill();
    if (p.torches > 0) {
      const tx = x + Math.cos(p.angle) * 20;
      const ty = y - 6 + Math.sin(p.angle) * 14;
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(p.angle) * 8, y - 6 + Math.sin(p.angle) * 6);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(tx, ty - 3, 5 + Math.sin(time * 9) * 1, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
    void bob;
  }

  function drawDarkness(state, time) {
    const darkness = state.darknessValue ?? 0;
    if (darkness <= 0.02) return;
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.globalCompositeOperation = 'source-over';
    mctx.clearRect(0, 0, VIEW.width, VIEW.height);
    mctx.fillStyle = `rgba(10, 34, 44, ${0.88 * darkness})`;
    mctx.fillRect(0, 0, VIEW.width, VIEW.height);
    mctx.globalCompositeOperation = 'destination-out';
    const ox = camera.x - viewW / 2;
    const oy = camera.y - viewH / 2;
    function punch(wx, wy, r, strength) {
      // Mask pixels are VIEW space; the visible world is viewW wide, so
      // world offsets scale by zoomF into the mask.
      const x = (wx - ox) * zoomF;
      const y = (wy - oy) * zoomF;
      const rr = r * zoomF;
      const g = mctx.createRadialGradient(x, y, rr * 0.15, x, y, rr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = g;
      mctx.beginPath();
      mctx.arc(x, y, rr, 0, TWO_PI);
      mctx.fill();
    }
    const fire = state.structures.find((s) => s.kind === 'campfire');
    if (fire && fire.fuel > 0) punch(fire.x, fire.y, campfireLightRadius(fire.fuel) + 40, 0.95);
    for (const s of state.structures) {
      // Spent lanterns punch no hole in the dark.
      if (s.kind === 'lantern' && (s.fuel ?? 100) > 0) punch(s.x, s.y - 20, 170, 0.9);
    }
    punch(state.player.x, state.player.y - 6, 150, 0.85);
    if (state.player.torches > 0) punch(state.player.x, state.player.y - 6, 210, 0.9);
    for (const n of state.nodes) {
      if (n.kind === 'glowcap' && n.alive) punch(n.x, n.y - 8, 46, 0.55);
    }
    // The mask covers exactly the visible world rect: offset coords (0,0)
    // to (viewW, viewH) under the zoom transform.
    ctx.drawImage(mask, 0, 0, viewW, viewH);
  }

  function drawWeather(state, time) {
    const ox = camera.x - viewW / 2;
    const oy = camera.y - viewH / 2;
    // Fireflies: golden dots drifting near the player, night only.
    if (state.phase === 'night' || state.phase === 'dusk') {
      for (let i = 0; i < 26; i += 1) {
        const fx = ((hash(i, 7) * 2600 + time * 12 * (0.5 + hash(i, 3))) % 1200) + 40;
        const fy = ((hash(i, 11) * 1800 + Math.sin(time * 0.7 + i) * 30) % 680) + 20;
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.8 + i * 1.7));
        ctx.fillStyle = `rgba(255, 220, 130, ${glow})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, TWO_PI);
        ctx.fill();
      }
    }
    // Rain streaks on night 4.
    if (state.rain) {
      ctx.strokeStyle = 'rgba(180, 210, 220, 0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 60; i += 1) {
        const rx = (hash(i, 21) * 1400 + time * 260) % 1320 - 20;
        const ry = (hash(i, 29) * 900 + time * 520) % 760 - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 8, ry + 22);
        ctx.stroke();
      }
    }
    // Fog at the treeline edges.
    ctx.fillStyle = 'rgba(200, 220, 215, 0.06)';
    for (let i = 0; i < 5; i += 1) {
      const fx = (hash(i, 41) * VIEW.width + time * 8) % VIEW.width;
      ctx.beginPath();
      ctx.ellipse(fx, 60 + i * 140, 260, 44, 0, 0, TWO_PI);
      ctx.fill();
    }
    void ox;
    void oy;
  }

  function drawParticles(state, ox, oy) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - ox, p.y - oy, p.size, 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloats(state, ox, oy) {
    // High-contrast popups: thick dark outline + bright amber/white fill,
    // so "+45 HUNGER +25 HP" reads on any ground.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#14100a';
      ctx.strokeText(f.text, f.x - ox, f.y - oy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - ox, f.y - oy);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(state, ox, oy) {
    if (!state.ghostKind) return;
    const g = wallGhostPosition(state);
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#7ddb6a';
    ctx.translate(g.x - ox, g.y - oy);
    ctx.rotate(g.angle + Math.PI / 2);
    ctx.fillRect(-26, -12, 52, 24);
    ctx.restore();
    // Clicking attacks — there is no placement confirmation — so the label
    // says what key 2 actually does, on a dark pill in bright amber.
    const label = '[2] Build wall — 3 wood';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 28;
    ctx.fillStyle = 'rgba(10, 20, 24, 0.88)';
    ctx.fillRect(g.x - ox - w / 2, g.y - oy - 62, w, 32);
    ctx.strokeStyle = '#e8b23a';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x - ox - w / 2, g.y - oy - 62, w, 32);
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(label, g.x - ox, g.y - oy - 40);
  }

  function draw(state, time) {
    updateCamera(state);
    const darkness = state.darknessValue ?? 0;
    const scale = view.scale * zoomF;
    // Offset coords throughout: every draw call already subtracts the camera
    // corner, so the translate stays the plain view offset — only the scale
    // zooms. (Subtracting the corner here too shifted the whole world
    // off-screen.)
    ctx.setTransform(scale, 0, 0, scale, view.x, view.y);
    const ox = camera.x - viewW / 2;
    const oy = camera.y - viewH / 2;
    ground(state, darkness);
    drawNodes(state, ox, oy, time);
    drawStructures(state, ox, oy, time);
    for (const g of state.grazers) drawGrazer(g, ox, oy, time);
    for (const g of state.gloomlings) drawGloomling(g, ox, oy, time);
    drawPlayer(state, ox, oy, time);
    drawGhost(state, ox, oy);
    drawParticles(state, ox, oy);
    drawFloats(state, ox, oy);
    drawDarkness(state, time);
    // Dusk/dawn washes go ON TOP of the darkness overlay, so the amber-
    // violet dusk and the gold dawn read as light, not as mud under it.
    if (state.phase === 'dusk') {
      const grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, 'rgba(255, 170, 80, 0.34)');
      grad.addColorStop(0.55, 'rgba(224, 122, 62, 0.16)');
      grad.addColorStop(1, 'rgba(90, 60, 140, 0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
      const fire = state.structures.find((s) => s.kind === 'campfire');
      if (fire && fire.fuel > 0) {
        const fx = fire.x - ox;
        const fy = fire.y - oy;
        const glow = ctx.createRadialGradient(fx, fy, 10, fx, fy, 320);
        glow.addColorStop(0, 'rgba(255, 180, 90, 0.28)');
        glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    } else if (state.phase === 'dawn') {
      const grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, 'rgba(255, 214, 130, 0.42)');
      grad.addColorStop(0.5, 'rgba(255, 190, 100, 0.22)');
      grad.addColorStop(1, 'rgba(255, 170, 80, 0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    // Weather is screen-space: paint it under the plain view transform.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWeather(state, time);
    // Restore the plain transform so the HUD (drawn next, same context)
    // stays at its designed 1280x720 scale even on a zoomed cover.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToWorld, camera };
}
