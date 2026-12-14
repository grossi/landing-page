import * as THREE from 'three';
import { channelX } from './expeditions';
import { mulberry32 } from 'engine/core/rng';
import { makeDisplacementField, PLANET_PROFILE } from 'engine/lod/displacement';
import type { LodRegistration } from 'engine/lod/lodManager';

const { smoothstep, lerp } = THREE.MathUtils;

// The seven survey basins are fixed in body coordinates. The observatory on
// VII faces the launch lane. The sun crosses the basin as the planet turns.
const basins = [
  [-0.92, 0.32, -0.25],
  [-0.48, 0.13, 0.88],
  [-0.72, 0.6, -0.42],
  [-0.38, 0.88, 0.22],
  [-0.54, -0.18, 0.82],
  [-0.93, -0.15, 0.36],
  [-0.63, 0.21, 0.75],
];

// A small lattice shared by every patch. Combining the slice offsets before
// the lookup makes this continuous across cube faces, the poles and re-entry.
const lattice = new Float32Array(65536);
const rand = mulberry32(0x92bd5);
for (let i = 0; i < lattice.length; i++) lattice[i] = rand() * 2 - 1;

function fade(t: number) {
  return t * t * (3 - 2 * t);
}

function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  const tx = fade(x - ix),
    ty = fade(y - iy),
    tz = fade(z - iz);
  const a = ix + iy * 271 + iz * 10937,
    b = a + 10937;
  return lerp(
    lerp(
      lerp(lattice[a & 65535], lattice[(a + 1) & 65535], tx),
      lerp(lattice[(a + 271) & 65535], lattice[(a + 272) & 65535], tx),
      ty
    ),
    lerp(
      lerp(lattice[b & 65535], lattice[(b + 1) & 65535], tx),
      lerp(lattice[(b + 271) & 65535], lattice[(b + 272) & 65535], tx),
      ty
    ),
    tz
  );
}

const vertical = new THREE.Vector3(0, 1, 0);

/** A local, right-handed frame in km. +Z is the seaward end of the pass. */
export class Basin {
  readonly up: THREE.Vector3;
  readonly right = new THREE.Vector3();
  readonly aft = new THREE.Vector3();
  readonly rotation = new THREE.Quaternion();
  readonly inverse = new THREE.Quaternion();
  readonly origin = new THREE.Vector3();

  constructor(
    type: number,
    public readonly level: number,
    public readonly scale: number
  ) {
    this.up = new THREE.Vector3(...basins[type]).normalize();
    this.right.crossVectors(vertical, this.up).normalize();
    this.aft.crossVectors(this.right, this.up);
    this.rotation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.right, this.up, this.aft));
    this.inverse.copy(this.rotation).invert();
    this.origin.copy(this.up).multiplyScalar(level);
  }

  toLocal(point: THREE.Vector3) {
    return point
      .sub(this.origin)
      .applyQuaternion(this.inverse)
      .multiplyScalar(1 / this.scale);
  }

  toPlanet(point: THREE.Vector3) {
    return point.multiplyScalar(this.scale).applyQuaternion(this.rotation).add(this.origin);
  }
}

/**
 * Single sampler for the close mesh, the altimeter, ground clearance and
 * rooted scenery. All inputs are unit directions in the rotating body frame.
 * Broad relief uses the same seed and field as the orbital icosphere.
 */
export function makeTerrain(body: LodRegistration, type: number, home: boolean) {
  const { radius, seed } = body;
  const field = makeDisplacementField(seed, PLANET_PROFILE);
  const continent = (dir: THREE.Vector3) =>
    radius * (1 + PLANET_PROFILE.amplitude * field(dir.x, dir.y, dir.z));
  const scale = Math.min(1, radius / 620);
  const site = home
    ? new Basin(type, continent(new THREE.Vector3(...basins[type]).normalize()), scale)
    : null;
  const offset = (seed % 5497) * 1.471;
  const sea = type === 2 || type === 6 || type === 0 || type === 4;
  const stretch = radius / scale;
  const hills = [1.15, 0.58, 0.85, 1.22, 0.7, 1.1, 1][type];

  // Reused output to keep tile generation and the per-frame probes allocation free.
  const sample = { height: 0, relief: 0, pass: 0 };
  function probe(dir: THREE.Vector3) {
    const x = dir.x * stretch + offset,
      y = dir.y * stretch,
      z = dir.z * stretch;
    const land = noise(x * 0.024, y * 0.024, z * 0.024);
    const fault = noise(x * 0.063, y * 0.063, z * 0.063);
    const ridge = 1 - Math.abs(fault + land * 0.34);
    const detail =
      noise(x * 0.17, y * 0.17, z * 0.17) * 0.83 +
      noise(x * 0.41, y * 0.41, z * 0.41) * 0.37 +
      noise(x * 1.12, y * 1.12, z * 1.12) * 0.135 +
      noise(x * 3.65, y * 3.65, z * 3.65) * 0.041;
    let relief = land * 4.8 + (ridge * ridge - 0.38) * 2.8 + detail;
    if (type === 5) relief += smoothstep(relief, 0, 1.5) * 2;
    if (type === 1) relief += 0.55 * Math.sin(0.43 * x + 0.22 * z + fault * 4);
    relief *= hills;
    let base = continent(dir);
    let pass = 0;
    // Carve an open-ended gorge below the rim. Its floor meets a locally
    // level channel, so a pilot can enter the caves from either side.
    if (site) {
      const cos = dir.dot(site.up);
      if (cos > 0.97) {
        const k = site.level / (cos * scale);
        const v = k * dir.dot(site.aft);
        const u = Math.abs(k * dir.dot(site.right) - channelX(type, v));
        const dist = Math.sqrt(u * u + v * v * 0.28);
        const basin = 1 - smoothstep(dist, 17, 40);
        if (basin > 0) {
          pass = 1 - smoothstep(u + fault * 0.65, 2.35, 4.9);
          const rim = (1 - smoothstep(Math.abs(v), 7, 17)) * (1 - smoothstep(u, 6, 10));
          const wall = smoothstep(u, 2.5, 4.9) * rim;
          const shore = smoothstep(u, 2.1, 12);
          const bed = -0.58 + detail * 0.18 + shore * (1.5 + 1.1 * land);
          const bank = Math.max(bed, relief + 1.1) * (1 - rim) + rim * (4.9 + 0.56 * detail + fault);
          relief = lerp(relief, lerp(bank, bed, pass) + wall * 0.8, basin);
          base = lerp(base, site.level / cos, basin);
          pass *= basin;
        }
      }
    }
    sample.pass = pass;
    sample.relief = relief;
    sample.height = base + scale * (sea ? Math.max(0, relief) : relief);
    return sample;
  }
  return { body, radius, type, scale, site, sea, continent, probe };
}

export type Terrain = ReturnType<typeof makeTerrain>;
