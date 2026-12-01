// Particles and floating pickup text. Lists live in the world state; these
// functions only push, age and cull them, so nothing here allocates per frame
// beyond the bursts themselves.

const TWO_PI = Math.PI * 2;

export function burst(list, x, y, color, n, speed, random) {
  for (let i = 0; i < n; i += 1) {
    const a = random() * TWO_PI;
    const s = speed * (0.4 + random() * 0.8);
    list.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 20,
      life: 0.5 + random() * 0.4,
      max: 0.9,
      color,
      size: 2 + random() * 3,
      kind: 'spark',
    });
  }
  if (list.length > 320) list.splice(0, list.length - 320);
}

export function emberDrift(list, x, y, random) {
  list.push({
    x: x + (random() - 0.5) * 60,
    y: y + (random() - 0.5) * 20,
    vx: (random() - 0.5) * 14,
    vy: -18 - random() * 26,
    life: 1.6 + random(),
    max: 2.6,
    color: random() < 0.5 ? '#ffb347' : '#ff7a3c',
    size: 1.5 + random() * 2,
    kind: 'ember',
  });
}

export function dissolveBurst(list, x, y, random) {
  for (let i = 0; i < 16; i += 1) {
    const a = random() * TWO_PI;
    const s = 30 + random() * 80;
    list.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 30,
      life: 0.8 + random() * 0.6,
      max: 1.4,
      color: i % 2 ? '#b9a8ff' : '#ffb347',
      size: 2 + random() * 3,
      kind: 'mote',
    });
  }
}

export function addFloat(list, x, y, text, color) {
  list.push({ x, y, text, color, life: 1.2 });
  if (list.length > 24) list.shift();
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') p.vy += 30 * dt;
    if (p.life <= 0) list.splice(i, 1);
  }
}

export function updateFloats(list, dt) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const f = list[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) list.splice(i, 1);
  }
}
