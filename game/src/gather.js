// Gathering: the forest's nodes — emberwood trees, glowcap clusters, stone
// and berry bushes — and the rules for hitting them, picking them up and
// regrowing them. A swing that lands on a node yields resources and a popup;
// the world only asks this module what the swing hit.

import { NODE, WORLD } from './config.js';
import { addFloat, burst } from './particles.js';

const TWO_PI = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createGatherNodes(random) {
  const nodes = [];
  function scatter(count, minR, maxR, kind) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TWO_PI;
      const r = minR + random() * (maxR - minR);
      const x = clamp(WORLD.width / 2 + Math.cos(a) * r, 60, WORLD.width - 60);
      const y = clamp(WORLD.height / 2 + Math.sin(a) * r, 60, WORLD.height - 60);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < 130) continue;
      nodes.push({ kind, x, y, hits: 0, alive: true, respawn: 0, wobble: random() * TWO_PI, tint: random() });
    }
  }
  scatter(46, 140, 1150, 'tree');
  scatter(22, 140, 1100, 'glowcap');
  scatter(24, 140, 1100, 'stone');
  scatter(22, 120, 1050, 'bush');
  return nodes;
}

export function nearestGatherNode(nodes, x, y, maxDist, kinds) {
  let best = null;
  let bestD = maxDist;
  for (const n of nodes) {
    if (!n.alive || (kinds && !kinds.includes(n.kind))) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/**
 * One axe swing landing on `node`: chips fly, hits accumulate, and when the
 * node is spent it yields its resources into `inv` and starts regrowing.
 * Returns 'chop' | 'mine' | 'pickup' | null.
 */
export function hitGatherNode(state, node, random) {
  const { inv, particles, floats } = state;
  node.hits += 1;
  node.wobble = 0;
  if (node.kind === 'tree') {
    burst(particles, node.x, node.y - 10, '#8fce6a', 8, 90, random);
    if (node.hits >= NODE.tree.hits) {
      node.alive = false;
      node.respawn = NODE.tree.respawn;
      inv.wood += NODE.tree.wood;
      inv.fibre += NODE.tree.fibre;
      addFloat(floats, node.x, node.y - 34, `+${NODE.tree.wood} WOOD`, '#ffd27a');
      return 'pickup';
    }
    return 'chop';
  }
  if (node.kind === 'stone') {
    burst(particles, node.x, node.y - 10, '#c9cdd4', 8, 90, random);
    if (node.hits >= NODE.stone.hits) {
      node.alive = false;
      node.respawn = NODE.stone.respawn;
      inv.stone += NODE.stone.stone;
      addFloat(floats, node.x, node.y - 34, `+${NODE.stone.stone} STONE`, '#dfe3e8');
      return 'pickup';
    }
    return 'mine';
  }
  if (node.kind === 'glowcap') {
    burst(particles, node.x, node.y, '#7ee0c2', 10, 70, random);
    node.alive = false;
    node.respawn = NODE.glowcap.respawn;
    inv.glowcap += NODE.glowcap.glowcap;
    addFloat(floats, node.x, node.y - 30, `+${NODE.glowcap.glowcap} GLOWCAP`, '#7ee0c2');
    return 'pickup';
  }
  // Berry bush: a quick pick of glowcaps and fibre.
  burst(particles, node.x, node.y, '#ff7d9c', 10, 70, random);
  node.alive = false;
  node.respawn = NODE.bush.respawn;
  inv.glowcap += NODE.bush.glowcap;
  inv.fibre += NODE.bush.fibre;
  addFloat(floats, node.x, node.y - 30, `+${NODE.bush.glowcap} GLOWCAP`, '#7ee0c2');
  return 'pickup';
}

export function updateGatherNodes(nodes, dt) {
  for (const n of nodes) {
    if (!n.alive) {
      n.respawn -= dt;
      if (n.respawn <= 0) { n.alive = true; n.hits = 0; }
    }
  }
}
