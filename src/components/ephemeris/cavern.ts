import * as THREE from 'three';
import { mulberry32 } from 'engine/core/rng';
import type { Terrain } from './terrain';
import { Assembly, type Point } from './assembly';

const roofColor = [0x593338, 0xcc804e, 0x344948, 0x75bee6, 0x7c4c69, 0xa4472d, 0x354553];
const rockColor = [0x342331, 0x9f5b41, 0x21403e, 0x8bd5ed, 0x574167, 0x812e25, 0x193348];
export const glowColor = [0xff712b, 0xffdd79, 0x96fba6, 0x9fffff, 0xffabd4, 0xffb451, 0x56f6ef];
export const HALF_PASS = 7.6;

// The same cross section builds the rock and constrains flight. The ends
// are open. The crown slopes down to meet the banks, high above the stream.
function vault(x: number, z: number, type: number) {
  const ridge = Math.sin(z * 1.28 + type) * Math.cos(x * 2.05 + z * 0.7);
  const arch = Math.sqrt(Math.max(0, 1 - (x / 3.95) ** 2));
  return 0.42 + 2.73 * arch + 0.24 * ridge + 0.3 * Math.sin(z * 0.52);
}

function crown(x: number, z: number, type: number) {
  return 5.56 + 0.39 * Math.cos(x + type) + 0.34 * Math.sin(1.2 * z + x * 2) + 0.16 * Math.cos(z * 3);
}

/** Keep a hull below the vault or above the ridge, according to its entry. */
export function shelter(point: THREE.Vector3, type: number, margin: number) {
  const { x, y, z } = point;
  if (Math.abs(x) >= 4.15 || Math.abs(z) > HALF_PASS || y > 8) return 0;
  const low = vault(x, z, type) - margin;
  const high = crown(x, z, type) + margin;
  return y < (low + high) / 2 ? Math.min(0, low - y) : Math.max(0, high - y);
}

export function carveVault(model: Assembly, terrain: Terrain) {
  const { type } = terrain;
  const rand = mulberry32(terrain.body.seed ^ 0xec401);
  const stone = rockColor[type],
    rim = roofColor[type];
  const nx = 28,
    nz = 40;
  for (const top of [false, true]) {
    const vertex = (i: number, j: number): Point => {
      const x = (i / nx - 0.5) * 10;
      const z = (j / nz - 0.5) * 2 * HALF_PASS;
      return [x, top ? crown(x, z, type) : vault(x, z, type), z];
    };
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        model.quad(
          rand() > 0.88 ? rim : stone,
          vertex(i, j),
          vertex(i + 1, j),
          vertex(i + 1, j + 1),
          vertex(i, j + 1)
        );
      }
    }
  }
  for (const sign of [-1, 1]) {
    const z = HALF_PASS * sign;
    for (let i = 0; i < nx; i++) {
      const x = (i / nx - 0.5) * 10,
        right = x + 10 / nx;
      const low = vault(x, z, type),
        high = crown(x, z, type);
      model.quad(
        stone,
        [x, low, z],
        [right, vault(right, z, type), z],
        [right, crown(right, z, type), z],
        [x, high, z]
      );
      // Uneven columns spanning the lintel break up its silhouette.
      const d = high - low;
      const r = 0.23 + rand() * 0.32;
      model.add(
        'column',
        rand() > 0.57 ? stone : rim,
        [x, low + d * 0.52, z],
        [r, d * (0.96 + rand() * 0.29), r * 1.8],
        [rand() * 0.16, rand(), 0.14 - rand() * 0.28]
      );
      model.add('rock', rim, [x, high, z], [r * 2, 0.25 + rand() * 0.82, r * 2], [0, rand(), 0.28]);
    }
    for (let j = 0; j < nz; j++) {
      const a = (j / nz - 0.5) * 2 * HALF_PASS,
        b = a + (2 * HALF_PASS) / nz;
      const x = 5 * sign;
      model.quad(
        stone,
        [x, vault(x, a, type), a],
        [x, vault(x, b, type), b],
        [x, crown(x, b, type), b],
        [x, crown(x, a, type), a]
      );
    }
  }
  for (let i = 0; i < 260; i++) {
    const z = (rand() - 0.5) * 14.8,
      x = (rand() - 0.5) * 6.6;
    const length = 0.18 + rand() * (0.31 + Math.abs(x) * 0.29);
    const r = 0.06 + rand() * 0.22;
    const color = rand() < 0.11 ? glowColor[type] : stone;
    model.add(
      'peak',
      color,
      [x, vault(x, z, type) - length * 0.33, z],
      [r, length, r],
      [Math.PI, rand() * 3, 0.09 - rand() * 0.18],
      color === stone ? 0 : 0.47
    );
  }
}
