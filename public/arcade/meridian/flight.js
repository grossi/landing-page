// Metres, seconds. Flight height is clearance above the valley floor.
// Banking, camera follow and everything else visual live outside the simulation.
export const sectors = ['Solar Strait', 'Vector City', 'Frostline', 'Ember Dunes'];
export const spacing = 184;
export const span = spacing * 8;
export const sideSpeed = 28;
export const liftSpeed = 17;
export const skim = 6;
export const radius = { x: 12, y: 8 };
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export function smooth(v) {
  v = clamp(v, 0, 1);
  return v * v * (3 - 2 * v);
}
export function random(i) {
  const n = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export function region(d) {
  const i = Math.floor(Math.max(d, 0) / span);
  return { index: i % sectors.length, blend: smooth((d / span - i - 0.8) * 5) };
}

function relief(i, d) {
  if (i === 0) return 0;
  if (i === 1) return 1;
  if (i === 2) return 7 + 5 * Math.sin(d / 94) + 2 * Math.sin(d / 47);
  return 6 + 4 * Math.sin(d / 63) + 1.6 * Math.sin(d / 38);
}
export function floorAt(d) {
  const { index, blend } = region(d);
  return relief(index, d) * (1 - blend) + relief((index + 1) % sectors.length, d) * blend;
}

// Waypoints also define the clear corridor. Later laps vary the line while
// keeping the largest move within reach after a short reaction delay.
const lines = [
  [0, -7, -19, -10, 6, 19, 7, -9],
  [-19, 0, 19, 4, -17, -6, 16, 9],
  [-10, -22, -2, 19, 6, -16, 1, 21],
  [6, -14, -20, 2, 21, 5, -14, -5],
];
const heights = [
  [8.5, 8.5, 9, 12, 15, 10, 8.5, 9],
  [9, 10, 9, 9, 12, 9, 9, 11],
  [15, 11, 9, 16, 19, 12, 9, 9],
  [10, 16, 12, 9, 13, 18, 12, 9],
];
export function gate(i, seed) {
  const sector = Math.floor(i / 8) % 4;
  const k = i % 8;
  const lap = Math.floor(i / 32);
  const mirror = random(seed + lap) < 0.5 ? -1 : 1;
  const x = lines[sector][k] * mirror;
  const variation = lap ? 2 * (random(seed + i) - 0.5) : 0;
  const d = 150 + i * spacing;
  return { i, d, x: x + variation, h: heights[sector][k], sector };
}

// All solid objects are axis-aligned. One list drives both drawing and hits.
// Tall towers close off the sides. Short blocks allow an escape overhead.
export function obstacles(g, seed) {
  const city = g.sector === 1;
  const blocks = [];
  function pair(d, x, gap, depth, low) {
    for (const side of [-1, 1]) {
      const edge = x + side * gap;
      const w = 64 - side * edge;
      if (w <= 0) continue;
      const n = random(d + seed + side * 13);
      const h = low ? 11 + 7 * n : 36 + n * 44;
      blocks.push({ x: edge + (side * w) / 2, d, w, depth, h, base: floorAt(d) });
    }
  }
  if (city) {
    pair(g.d, g.x, 15, 36, false);
    const next = gate(g.i + 1, seed);
    pair(g.d + spacing / 2, (g.x + next.x) / 2, 20, 26, true);
  } else if (g.i >= 4 && g.i % 3 !== 0) {
    pair(g.d, g.x, g.sector === 0 ? 23 : 16, 16, true);
  }
  return blocks;
}

export function newFlight(seed = 1) {
  const state = {
    seed,
    time: 0,
    d: 0,
    x: 0,
    h: 7,
    vx: 0,
    vy: 0,
    speed: 78,
    score: 0,
    chain: 0,
    passed: 0,
    charge: 3,
    end: '',
    rush: 0,
    gates: [],
    blocks: [],
    next: 0,
  };
  stream(state);
  return state;
}

function stream(s) {
  while (s.gates[0]?.d < s.d - 60) s.gates.shift();
  while (s.blocks[0]?.d < s.d - 60) s.blocks.shift();
  while (s.gates.length < 6) {
    const g = gate((s.gates.at(-1)?.i ?? -1) + 1, s.seed);
    s.gates.push(g);
    s.blocks.push(...obstacles(g, s.seed));
  }
}

function approach(v, target, dt) {
  const tau = target === 0 || v * target < 0 ? 0.065 : 0.105;
  return target + (v - target) * Math.exp(-dt / tau);
}

// Integrate in small steps even if a slow frame spans an obstacle.
export function fly(s, seconds, stick, notify = () => {}) {
  const count = Math.ceil(seconds * 120);
  const dt = seconds / count;
  for (let i = 0; i < count && !s.end; i++) {
    const { x, y } = stick(dt, s);
    s.time += dt;
    s.rush = Math.max(0, s.rush - dt * 1.6);
    s.speed = Math.min(110, 78 + s.d / 250) + s.rush * 9;
    s.vx = approach(s.vx, x * sideSpeed, dt);
    s.vy = approach(s.vy, y * liftSpeed, dt);
    s.x = clamp(s.x + s.vx * dt, -44, 44);
    s.h = clamp(s.h + s.vy * dt, 2.3, 27);
    if (Math.abs(s.x) === 44) s.vx = 0;
    if (s.h === 2.3 || s.h === 27) s.vy = 0;
    const previous = s.d;
    s.d += s.speed * dt;
    s.score += s.speed * dt * (s.h <= skim ? 3 : 1);
    for (const b of s.blocks) {
      if (b.d - s.d > 24) break;
      const clearance = Math.max(Math.abs(s.x - b.x) - b.w / 2, floorAt(s.d) + s.h - b.base - b.h);
      if (Math.abs(s.d - b.d) <= b.depth / 2 + 1 && clearance < 1) {
        s.end = 'Impact';
        return;
      }
      const exit = b.d + b.depth / 2 + 1;
      if (previous <= exit && s.d > exit && clearance < 4) {
        s.score += 350;
        notify('Close pass', 350);
      }
    }
    const g = s.gates[s.next - s.gates[0].i];
    if (s.d >= g.d) {
      const offset = Math.hypot((s.x - g.x) / radius.x, (s.h - g.h) / radius.y);
      s.next++;
      if (offset <= 1) {
        s.passed++;
        s.chain++;
        s.rush = 1;
        const repair = s.chain % 5 === 0 && s.charge < 3;
        if (repair) s.charge++;
        const points = (offset < 0.32 ? 200 : 100) * Math.min(s.chain, 8);
        s.score += points;
        notify(repair ? 'Recharged' : offset < 0.32 ? 'Perfect' : 'Gate', points);
      } else {
        s.chain = 0;
        s.charge--;
        notify('Missed', 0);
        if (!s.charge) s.end = 'Signal lost';
      }
    }
    stream(s);
  }
}

export function autopilot(dt, s) {
  const target = s.gates.find((g) => g.i === s.next);
  const seconds = Math.max(0.3, (target.d - s.d) / s.speed - 0.2);
  return {
    x: clamp((target.x - s.x) / (sideSpeed * seconds), -1, 1),
    y: clamp((target.h - s.h) / (liftSpeed * seconds), -1, 1),
  };
}

export function steering() {
  const held = new Set();
  let horizontal = 0,
    vertical = 0;
  let drag = null;
  const keyAxis = (a, b) => Number(held.has(a) || held.has(b));
  function ramp(age, sign, dt) {
    if (!sign) return 0;
    return sign * (Math.max(0, age * sign) + dt);
  }
  return {
    key(code, down) {
      if (down) {
        held.add(code);
        drag = null;
      } else held.delete(code);
    },
    pointer(x, y) {
      held.clear();
      horizontal = vertical = 0;
      // A neutral zone lets the thumb rest, with fine control near centre.
      const r = Math.hypot(x, y);
      const gain = r ? Math.pow(clamp((r - 0.06) / 0.94, 0, 1), 1.32) / r : 0;
      drag = { x: x * gain, y: y * gain };
    },
    reset() {
      held.clear();
      horizontal = vertical = 0;
      drag = null;
    },
    read(dt) {
      if (drag) return drag;
      horizontal = ramp(horizontal, keyAxis('ArrowRight', 'KeyD') - keyAxis('ArrowLeft', 'KeyA'), dt);
      vertical = ramp(vertical, keyAxis('ArrowUp', 'KeyW') - keyAxis('ArrowDown', 'KeyS'), dt);
      return {
        x: Math.sign(horizontal) * (0.16 + 0.84 * smooth(Math.abs(horizontal) / 0.4)),
        y: Math.sign(vertical) * (0.25 + 0.75 * smooth(Math.abs(vertical) / 0.27)),
      };
    },
  };
}
