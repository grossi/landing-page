import * as THREE from 'three';
import { SUN_LAYER } from './shadows';
import { mulberry32 } from 'engine/core/rng';
import type { ResourceTracker } from 'engine/render/resourceTracker';
import type { Terrain } from './terrain';
import { Assembly, sceneryMaterial, type Point } from './assembly';
import { LandmarkModel } from './mechanisms';
import { Lanterns } from './lanterns';
import { carveVault, glowColor, HALF_PASS } from './cavern';
import { channelX, PLACES, STOP_Z } from './expeditions';

const gold = 0xffbc68,
  lamp = 0xffe5a2,
  bronze = 0xb7673f,
  patina = 0x438589;
const dark = 0x173244,
  ivory = 0xede1b7;
const floor: Point = [Math.PI / 2, 0, 0];

function lantern(m: Assembly, x: number, y: number, z: number, r: number) {
  m.add('pillar', dark, [x, y - r * 0.52, z], [r * 0.7, r * 1.2, r * 0.7]);
  m.add('pillar', gold, [x, y, z], [r, r * 0.24, r]);
  m.add('gem', lamp, [x, y + r * 0.86, z], [r * 0.75, r * 0.98, r * 0.75], undefined, -1);
  m.add('peak', bronze, [x, y + r * 2, z], [r, r * 0.7, r]);
}

function lighthouse(m: Assembly, x: number, z: number, h: number) {
  const s = h / 5;
  m.add('rock', dark, [x, -0.35, z], [1.6, 1.1, 1.4], [0, x, 0.2]);
  m.add('column', ivory, [x, h * 0.43, z], [s * 0.6, h * 1.16, s * 0.6]);
  for (const k of [0.29, 0.68, 0.96]) {
    const r = (0.66 - k * 0.13) * s;
    m.add('column', bronze, [x, h * k, z], [r, 0.48 * s, r]);
    m.add('pillar', dark, [x, h * k + 0.32 * s, z], [r * 1.12, 0.18 * s, r * 1.12]);
  }
  for (let i = 0; i < 4; i++) {
    m.add(
      'block',
      dark,
      [x, 0.9 + (i + 0.5) * 0.8 * s, z + (0.6 - i * 0.025) * s],
      [0.15 * s, 0.36 * s, 0.09 * s]
    );
  }
  m.add('pillar', lamp, [x, h + 0.74 * s, z], [0.39 * s, 0.72 * s, 0.39 * s], undefined, 1.25);
  m.add('peak', patina, [x, h + 1.48 * s, z], [s * 0.84, s * 0.89, s * 0.84]);
  m.add('gem', gold, [x, h + 2.12 * s, z], [s * 0.1, s * 0.54, s * 0.1], undefined, 0.55);
  for (let i = 0; i < 7; i++) {
    const a = (Math.PI * 2 * i) / 7;
    m.add(
      'pillar',
      dark,
      [x + 0.49 * s * Math.cos(a), h + 0.74 * s, z + 0.49 * s * Math.sin(a)],
      [s * 0.04, s * 0.8, s * 0.04]
    );
  }
}

function orrery(m: LandmarkModel, x: number, y: number, z: number, size: number, hue: number) {
  const c: Point = [x, y, z],
    d: Point = [size, size, size];
  m.add('rim', bronze, c, d);
  const dial = m.vertexCount;
  m.add('wheel', hue, c, [size * 0.86, size * 0.86, size * 0.86], undefined, 0.98);
  m.add('wheel', gold, c, [size * 1.2, size * 1.2, size * 1.2], [0.16, 0.42, 0.12], 0.28);
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    const u = Math.sin(a) * size,
      v = Math.cos(a) * size;
    m.add(
      'block',
      i % 4 === 0 ? hue : ivory,
      [x + u, y + v, z + 0.147 * size],
      [size * 0.043, size * (i % 4 === 0 ? 0.22 : 0.11), size * 0.026],
      [0, 0, -a],
      0.64
    );
    if (i % 4 === 0)
      m.add(
        'gem',
        hue,
        [x + u * 1.21, y + v * 1.21, z],
        [size * 0.09, size * 0.14, size * 0.09],
        [0, 0, -a],
        -1
      );
  }
  m.articulate(dial, c, 'dial');
}

const GATE_WIDTH = 3.4;
const COVE_WIDTH = 2.45;
const heights = [5.4, 9, 9, 5, 6.9, 6.6, 7.8];

// The hull can slide around the side of a tower or rise across its roof.
// Use the same envelopes for the trailing camera, with a smaller margin.
export function clearLandmarks(point: THREE.Vector3, type: number, margin: number) {
  const { x, y, z } = point;
  if (Math.abs(z) <= HALF_PASS && y < 3.5 && Math.abs(x) < 4) {
    const limit = (type === 4 || type === 5 ? 1.08 : 1.28) - margin;
    point.x = THREE.MathUtils.clamp(x, -limit, limit);
    return point.x !== x;
  }
  const gate = z > 0;
  const at = gate ? STOP_Z[0] : STOP_Z[2];
  const span = !gate && type >= 1 && type <= 5 ? 3 : 0;
  const bank = THREE.MathUtils.clamp(z, at - span, at + span);
  const dz = z - bank;
  if (Math.abs(dz) > 2.6 || y > 10) return false;
  const mid = channelX(type, bank);
  const dx = x - mid - (x < mid ? -1 : 1) * (gate ? GATE_WIDTH : COVE_WIDTH);
  const top = (gate ? heights[type] : 4.4) + margin;
  if (y >= top) return false;
  const radius = (gate && type === 6 && y > 0.65 ? 0.83 : span ? 0.98 : 1.17) + margin;
  const d = Math.hypot(dx, dz);
  if (d >= radius) return false;
  if (top - y < radius - d) point.y = top;
  else if (d < 0.0001) point.x += x < mid ? radius : -radius;
  else {
    point.x += dx * (radius / d - 1);
    point.z += dz * (radius / d - 1);
  }
  return true;
}

// Every home world has a unique coastal silhouette above its underground
// passage. The lamps along the fairway are small enough to follow at night.
function buildApproach(m: Assembly, type: number) {
  const hue = glowColor[type];
  for (const sign of [-1, 1]) {
    const x = sign * GATE_WIDTH,
      z = STOP_Z[0];
    switch (type) {
      case 0: // Smelting ovens capped by open, incandescent chimneys.
        for (let j = 0; j < 4; j++) {
          const h = 4.2 + Math.sin(j * 4 + sign) * 1.8,
            u = x + sign * j * 1.24;
          m.add('column', dark, [u, h * 0.34, z + j], [0.85, h * 1.52, 0.85]);
          for (const f of [0.57, 0.78, 1]) m.add('pillar', bronze, [u, h * f, z + j], [0.81, 0.27, 0.81]);
          m.add('pillar', hue, [u, h * 1.1, z + j], [0.51, 0.58, 0.51], undefined, 1.2);
        }
        break;
      case 1:
        m.add('column', bronze, [x, 2.6, z], [1.13, 7.2, 1.13], [0, 0.4, 0.09 * sign]);
        m.add('peak', gold, [x - 0.38 * sign, 7.6, z], [1, 3, 1]);
        m.add('wheel', lamp, [x, 4.9, z + 1], [0.68, 0.68, 0.68], undefined, 0.55);
        m.add('block', dark, [x, 1.4, z + 1], [0.42, 4, 0.23]);
        break;
      case 2: // Colossal, hollow trees with illuminated seed houses.
        m.add('column', 0x54352c, [x, 2.7, z], [0.89, 7.8, 0.84], [0, 0, 0.11 * sign]);
        for (let i = 0; i < 11; i++) {
          const a = i * 2.38,
            b = 5.4 + i * 0.32;
          const end: Point = [x + 1.8 * Math.sin(a), b, z + 1.8 * Math.cos(a)];
          m.beam(0x5c4231, [x, b - 2, z], end, 0.28);
          m.add('rock', i % 2 ? 0x3e9e6b : 0x93c65c, end, [2.1, 1.29, 2], [a, 0.3, a * 0.15]);
          m.add('gem', hue, [end[0], b - 1.68, end[2]], [0.23, 0.48, 0.23], undefined, 0.65);
        }
        break;
      case 3:
        for (let j = 0; j < 4; j++) {
          const h = 2.8 + j * 0.92;
          m.add(
            'gem',
            j % 2 ? 0x60b1dd : 0xa7ebfe,
            [x + sign * 0.67 * j, 1.4, z - j],
            [0.9, h, 0.88],
            [0.1 * j, 0, -sign * (0.18 + j * 0.071)]
          );
          m.add('wheel', hue, [x, 3 + j * 0.27, z], [1.36, 1.36, 1.36], floor, 0.84);
        }
        break;
      case 4:
        m.add('rock', 0x76435a, [x, 3.64, z], [1.8, 0.65, 2.45]);
        m.add('peak', 0x533456, [x, 2.2, z], [1.43, 3.2, 1.96], [Math.PI, 0, 0]);
        m.add('pillar', gold, [x, 5.1, z], [0.12, 3.5, 0.12]);
        m.add('wheel', lamp, [x, 5.7, z], [1.44, 1.44, 1.44], floor, 0.44);
        m.beam(bronze, [x, 3.6, z], [x, 0, z], 0.06);
        lantern(m, x, 6.8, z, 0.32);
        break;
      case 5:
        for (let j = 0; j < 4; j++) {
          const u = x + sign * j * 4.5;
          m.add('block', 0xb46442, [u, 2, z], [1.4, 7.8, 1.6]);
          m.add('block', ivory, [u, 5.9, z], [1.8, 0.45, 2]);
          m.add('arch', 0xd08a53, [u + sign * 2.25, 3.6, z], [2.25, 2.25, 3.6]);
          m.add('block', 0xce7d47, [u + sign * 2.25, 6.15, z], [4.6, 0.8, 1.7]);
        }
        break;
      case 6:
        lighthouse(m, x, z, sign < 0 ? 4.1 : 5.6);
        break;
    }
  }
  if (type === 5 || type === 1) {
    m.add('arch', type === 1 ? gold : 0xb46442, [0, 3.2, 18], [3.45, 3.45, 4.5]);
    m.add('arch', lamp, [0, 3.2, 18.8], [3.05, 3.05, 0.25], undefined, 0.6);
  }
}

function bell(m: LandmarkModel, x: number, y: number, z: number, size: number) {
  const shell = m.vertexCount;
  m.add('ball', bronze, [x, y + 0.48 * size, z], [0.48 * size, 0.38 * size, 0.48 * size]);
  m.add('column', gold, [x, y + 0.18 * size, z], [0.62 * size, 0.64 * size, 0.62 * size]);
  m.add('rim', bronze, [x, y - 0.14 * size, z], [0.61 * size, 0.61 * size, 0.61 * size], floor);
  m.add(
    'pillar',
    glowColor[0],
    [x, y - 0.14 * size, z],
    [0.58 * size, 0.05 * size, 0.58 * size],
    undefined,
    1
  );
  m.add('wheel', gold, [x, y + size, z], [size * 0.27, size * 0.27, size * 0.27]);
  m.articulate(shell, [x, y + size, z], 'bell');
}

function ferry(m: LandmarkModel, x: number, y: number, z: number, s: number) {
  const hull = m.vertexCount;
  m.add('ball', 0xcc7556, [x, y, z], [0.49 * s, 0.54 * s, 1.55 * s]);
  for (let i = -3; i <= 3; i++) {
    const radius = Math.sqrt(1 - (i * 0.28) ** 2);
    m.add(
      'wheel',
      i === 0 ? gold : ivory,
      [x, y, z + i * 0.43 * s],
      [0.51 * s * radius, 0.56 * s * radius, 0.83 * s]
    );
  }
  m.add('rock', bronze, [x, y - 0.88 * s, z], [0.38 * s, 0.25 * s, 1 * s]);
  m.add('block', dark, [x, y - 0.82 * s, z], [0.63 * s, 0.32 * s, 1.64 * s]);
  for (const d of [-1, 1]) {
    for (const j of [-1, 1]) {
      m.beam(
        gold,
        [x + d * 0.41 * s, y, z + j * 0.75 * s],
        [x + d * 0.25 * s, y - 0.9 * s, z + j * 0.66 * s],
        0.033 * s
      );
      m.add(
        'block',
        lamp,
        [x + d * 0.318 * s, y - 0.79 * s, z + j * 0.46 * s],
        [0.04 * s, 0.14 * s, 0.33 * s],
        undefined,
        0.83
      );
    }
  }
  m.add('gem', patina, [x, y + 0.08 * s, z - 1.36 * s], [0.06 * s, 0.89 * s, 0.56 * s], [0.34, 0, 0]);
  m.articulate(hull, [x, y, z], 'ferry');
}

function house(m: Assembly, x: number, y: number, z: number, s: number) {
  m.add('block', 0xc47651, [x, y, z], [s, 0.79 * s, 0.85 * s]);
  m.add('block', bronze, [x, y + 0.42 * s, z], [1.18 * s, 0.13 * s, s]);
  m.add('peak', patina, [x, y + 0.76 * s, z], [0.68 * s, 0.7 * s, 0.68 * s]);
  for (let i = -1; i <= 1; i++) {
    m.add(
      'block',
      lamp,
      [x + i * 0.28 * s, y, z + 0.43 * s],
      [0.11 * s, 0.24 * s, 0.04 * s],
      undefined,
      0.73
    );
    m.add(
      'block',
      gold,
      [x - Math.sign(x) * 0.5 * s, y, z + i * 0.24 * s],
      [0.04 * s, 0.28 * s, 0.12 * s],
      undefined,
      0.84
    );
  }
}

function chamber(m: LandmarkModel, lights: Lanterns, type: number, rand: () => number) {
  const hue = glowColor[type];
  for (const sign of [-1, 1]) {
    // Irregular rock shelves, ledges, pools of light and hanging minerals.
    for (let i = 0; i < 85; i++) {
      const z = rand() * 21 - 10.5,
        x = sign * (2.55 + rand() * 0.74),
        y = rand() * 2.9;
      const r = 0.16 + rand() * 0.68;
      const color = type === 3 ? 0x75c4e6 : type === 5 || type === 1 ? 0x9e4c35 : 0x223d47;
      m.add('rock', color, [x, y, z], [r, 0.51 * r, r * 1.6], [rand() * 0.44, rand(), rand() * 0.21]);
      if (i % 4 === 0) {
        const c: Point = [x * 0.84, y + 0.14, z];
        m.add('gem', hue, c, [0.057, r * 0.47, 0.1], [0.25, z, 0.43 * sign], 0.77);
        lights.add(c, hue, r * 0.65);
      }
    }
    const x = sign * 1.8;
    for (let i = 0; i < 7; i++) {
      const z = 5.8 - i * 1.96;
      switch (type) {
        case 0:
          m.beam(bronze, [x, 2.8, z], [x, 1.6, z], 0.034);
          if (i !== 3) bell(m, x, 1.27, z, 0.65);
          m.add('column', dark, [x, -0.18, z], [0.48, 0.92, 0.48]);
          m.add('pillar', hue, [x, 0.32, z], [0.38, 0.12, 0.38], undefined, 1);
          lights.add([x, 0.45, z], hue, 1.15);
          for (let j = 0; j < 6; j++) lights.add([x, 0.4, z], lamp, 0.13, 'ember', i * 0.16 + j / 6);
          break;
        case 1: {
          const r = 0.5 + 0.32 * rand();
          orrery(m, x * 1.13, 1.2, z, r, hue);
          m.add('pillar', bronze, [x * 1.13, 0.25, z], [0.18, 1.38, 0.18]);
          break;
        }
        case 2: {
          const y = 0.73 + rand() * 0.75;
          m.add('column', patina, [x, y * 0.42, z], [0.34, y, 0.34]);
          m.add('wheel', gold, [x, y, z], [0.32, 0.32, 0.32], floor, 0.32);
          const seed = m.vertexCount;
          m.add('ball', 0x257b66, [x, y + 0.16, z], [0.34, 0.41, 0.34], undefined, 0.24);
          m.add('gem', hue, [x, y + 0.25, z], [0.28, 0.48, 0.28], undefined, 0.71);
          m.articulate(seed, [x, y, z], 'seed');
          m.add('column', bronze, [x, 2.46, z], [0.025, 1.51, 0.025]);
          lights.add([x, y + 0.28, z], hue, 1.15);
          break;
        }
        case 3:
          for (let j = 0; j < 4; j++) {
            const d = z + 0.47 * j;
            m.add(
              'gem',
              j % 2 ? hue : 0x568beb,
              [x, 0.27, d],
              [0.35, 1 + rand() * 1.45, 0.35],
              [0.15, 0, -sign * rand() * 0.37],
              0.26
            );
            m.beam(hue, [x * 0.79, 0, d], [x * 0.79, 3, d], 0.017, 0.78);
            lights.add([x * 0.79, 0, d], 0xcfffff, 0.57, 'string', d * 0.09);
          }
          lights.add([x, 0.82, z], hue, 0.83);
          break;
        case 4:
          m.add('block', bronze, [x, 0.13, z], [1.45, 0.19, 1.97]);
          m.add('pillar', patina, [x * 0.67, 0, z], [0.088, 1.62, 0.088]);
          if (i % 2 === 0) ferry(m, x, 1.59, z, 1);
          break;
        case 5:
          for (let j = 0; j < 3; j++) house(m, x + j * sign * 0.22, 0.35 + j * 0.82, z + j * 0.38, 0.86);
          m.add('block', bronze, [x, 0.1, z], [1.65, 0.31, 2.3]);
          break;
        case 6:
          m.add('column', patina, [x * 1.11, 0.08, z], [0.25, 1 + rand() * 0.72, 0.28]);
          m.add('wheel', gold, [x * 1.11, 0.6, z], [0.41, 0.41, 0.42], floor, 0.21);
          if (i % 2 === 0) {
            const orb: Point = [x, 1 + rand() * 0.75, z];
            m.add('ball', i === 0 ? hue : gold, orb, [0.15, 0.15, 0.15], undefined, 0.94);
            m.add('wheel', gold, orb, [0.39, 0.39, 0.39], [1, 0, sign * 0.33]);
            m.beam(bronze, orb, [x, 3, z], 0.016);
            lights.add(orb, hue, 0.77);
          }
      }
    }
  }
  if (type === 1 || type === 6) {
    orrery(m, 0, 0.85, STOP_Z[1], 1.62, hue);
  } else {
    for (const z of [-6.5, 6.5]) {
      m.add('arch', bronze, [0, 0.27, z], [2.55, 2.46, 1.18]);
      m.add('arch', hue, [0, 0.28, z + 0.23], [2.18, 2.09, 0.29], undefined, 0.24);
    }
  }
  for (let i = 0; i < 240; i++) {
    const p: Point = [(rand() - 0.5) * 4.5, rand() * 2.63, (rand() - 0.5) * 19];
    lights.add(p, i % 3 === 0 ? gold : hue, -(0.02 + rand() * 0.073));
  }
}

function cove(m: LandmarkModel, lights: Lanterns, type: number) {
  const z = STOP_Z[2],
    x = channelX(type, z),
    hue = glowColor[type];
  for (const s of [-1, 1]) {
    // Follow the last bend rather than laying the near end of a jetty or
    // a row of lamps across the incoming flight path.
    const bank = (at: number) => channelX(type, at) + s * COVE_WIDTH;
    const u = bank(z);
    m.add('rock', dark, [u, -0.25, z], [1.2, 0.77, 1.35]);
    switch (type) {
      case 0:
        m.add('pillar', patina, [u, 2.1, z], [0.27, 5.2, 0.27]);
        m.beam(bronze, [u, 4.63, z], [x, 4.63, z], 0.32);
        break;
      case 1:
        for (let i = 0; i < 11; i++) {
          const at = z + 3 - i * 0.7;
          m.add('block', i % 2 ? 0xb88051 : 0xd69452, [bank(at), 0.16 * i, at], [1.7, i * 0.42 + 0.68, 0.75]);
          lantern(m, bank(at), 0.37 * i + 0.39, at, 0.1);
        }
        break;
      case 2:
        for (let i = 0; i < 6; i++) {
          const h = 3 + Math.cos(i * 2.38);
          const at = z + 3 - i;
          const root = bank(at);
          m.add('column', 0x674239, [root, h * 0.38, at], [0.36, h * 1.11, 0.36]);
          m.add('rock', 0x408e51, [root, h, at], [1.4, 0.97, 1.5]);
          m.add('ball', 0xffb351, [root - s * 0.65, h - 0.83, at], [0.19, 0.23, 0.19], undefined, 0.76);
        }
        break;
      case 3:
        for (let i = 0; i < 8; i++) {
          m.add(
            'gem',
            i % 2 ? 0x97ddff : 0x599fcd,
            [bank(z + 4 - i), 0.2, z + 4 - i],
            [0.71, 3.4 + Math.sin(i), 0.86],
            [0.09, i, -s * 0.38],
            0.15
          );
        }
        break;
      case 4:
        for (let i = -8; i <= 8; i++) {
          const at = z + i * 0.4;
          m.add('block', bronze, [bank(at), 0.06, at], [1.3, 0.52, 0.39]);
          if (i % 4 === 0) m.add('pillar', dark, [bank(at) + s * 0.56, 0.12, at], [0.09, 1.17, 0.09]);
        }
        if (s === 1) ferry(m, u, 3.55, z, 2.56);
        break;
      case 5:
        for (let j = 0; j < 4; j++) {
          const at = z + 3 - j * 2;
          house(m, bank(at), 1, at, 1.55);
          m.add('rim', gold, [bank(at), 3.02, at], [0.92, 0.92, 0.92], floor);
          for (let k = 0; k < 9; k++) {
            const phase = k * 2.4 + at;
            lights.add(
              [bank(at) + 0.49 * Math.cos(phase), 6.6, at + 0.56 * Math.sin(phase)],
              0xa6f4ff,
              0.16,
              'drop',
              phase
            );
          }
        }
        break;
      case 6:
        m.add('pillar', patina, [u, 0.2, z], [0.52, 3.35, 0.52]);
        orrery(m, u, 2, z, 0.89, hue);
    }
    const post = bank(z + 3.8);
    m.add('column', dark, [post, -0.47, z + 3.8], [0.27, 2.3, 0.28]);
    lantern(m, post, 0.74, z + 3.8, 0.24);
    lights.add([post, 1, z + 3.8], gold, 1.45);
  }
  if (type === 0) bell(m, x, 2.72, z, 1.88);
  if (type === 6 || type === 3) orrery(m, x, 1.04, z, 2.46, hue);
}

export function makeLandmarks(terrain: Terrain, tracker: ResourceTracker, scope: string) {
  const site = terrain.site!;
  const { type } = terrain;
  const rand = mulberry32(terrain.body.seed ^ 0x851a);
  const m = new LandmarkModel();
  const lights = new Lanterns();
  carveVault(m, terrain);
  buildApproach(m, type);
  if (type === 6) {
    lights.lighthouse([-GATE_WIDTH, 4.71, STOP_Z[0]], lamp, 4.2);
    lights.lighthouse([GATE_WIDTH, 6.43, STOP_Z[0]], lamp, 5.1);
  }
  // A broken string of tiny lights, including the turn beyond the exit.
  for (let z = 31; z >= -26; z -= 1.8 + rand() * 0.76) {
    if (Math.abs(z) < 7) continue;
    const x = channelX(type, z) + (rand() > 0.5 ? -1 : 1) * (1.46 + 0.32 * rand());
    const y = terrain.sea ? 0.07 : -0.27;
    m.add('column', dark, [x, y - 0.41, z], [0.069, 1, 0.069]);
    lantern(m, x, y + 0.13, z, 0.063);
    lights.add([x, y + 0.21, z], gold, 0.94);
  }
  chamber(m, lights, type, rand);
  cove(m, lights, type);
  const group = new THREE.Group();
  group.name = 'Survey basin';
  group.position.copy(site.origin);
  group.quaternion.copy(site.rotation);
  group.scale.setScalar(site.scale);
  const material = tracker.track(sceneryMaterial(terrain), scope);
  const geometry = tracker.track(m.build(), scope);
  const animate = m.bind(geometry, material);
  const structure = new THREE.Mesh(geometry, material);
  structure.layers.enable(SUN_LAYER);
  group.add(structure, lights.build(tracker, scope, material));
  terrain.body.anchor.add(group);
  return {
    group,
    update(visited: ReadonlySet<number>, position: THREE.Vector3, dt: number) {
      if (!group.visible) return;
      animate?.(position, dt);
      const lit = material.uniforms.lit.value as THREE.Vector3;
      const id = type * PLACES;
      lit.set(+visited.has(id), +visited.has(id + 1), +visited.has(id + 2));
    },
  };
}
