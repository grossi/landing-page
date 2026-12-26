/**
 * Pure, seeded radial displacement field for planet / asteroid surfaces.
 *
 * Given a body seed and a profile, `makeDisplacementField` returns a
 * deterministic function of a unit-sphere direction producing a radial
 * offset in [-1, 1]. The geometry builder applies it as
 * `r(dir) = R * (1 + amplitude * field(dir))`, so the same seed always
 * yields the exact same planet — the core seamless-engine guarantee.
 *
 * Implementation: 3D value noise (lattice corners hashed with the shared
 * `hashCoords`, smoothstep trilinear interpolation) summed as fBm, plus a
 * seeded crater field (smooth bowls with a rim bump). Everything is plain
 * math on numbers — no THREE, no DOM — so it unit-tests in node.
 */

import { hashCoords, mulberry32 } from 'engine/core/rng';

export interface DisplacementProfile {
  /** fBm octave count; 0 disables noise entirely (stars). */
  octaves: number;
  /** Frequency multiplier between octaves (~2.1 avoids lattice alignment). */
  lacunarity: number;
  /** Amplitude multiplier between octaves (0.5 = classic fBm). */
  gain: number;
  /** Lattice frequency of the first octave over the unit sphere. */
  baseFrequency: number;
  /**
   * Relative amplitude multiplier on the LOWEST octave only (1 = classic
   * fBm). Raising it makes continent-scale lumps dominate the normalized
   * sum, so silhouettes read at the 42/162-vert rungs — where only the
   * lowest frequencies survive sampling.
   */
  baseBoost: number;
  /** Number of seeded impact craters. */
  craterCount: number;
  /** Depth of a crater bowl in field units (before the geometry amplitude). */
  craterDepth: number;
}

/** A profile bundled with the radial amplitude (fraction of body radius). */
export interface DisplacementPreset extends DisplacementProfile {
  amplitude: number;
}

/**
 * Rocky planet: continents + rolling fBm terrain + a few craters, displaced
 * ±6% R total (the amplitude is a contract — the soft altitude floor and
 * the peaks band are tuned against 1.06R). Six octaves so rung 6's 40k
 * verts have real detail to resolve; the boosted base octave keeps the
 * continent shapes legible all the way down to the level-1/2 silhouettes.
 */
export const PLANET_PROFILE: DisplacementPreset = {
  octaves: 6,
  lacunarity: 2.1,
  gain: 0.5,
  baseFrequency: 2.0,
  baseBoost: 2.0,
  craterCount: 6,
  craterDepth: 0.4,
  amplitude: 0.06,
};

/** Asteroid: chunkier noise, deeper craters, displaced ±14% R. */
export const ASTEROID_PROFILE: DisplacementPreset = {
  octaves: 3,
  lacunarity: 2.1,
  gain: 0.55,
  baseFrequency: 2.0,
  baseBoost: 1,
  craterCount: 3,
  craterDepth: 0.7,
  amplitude: 0.14,
};

/** Star: perfect sphere — zero amplitude, the field is identically 0. */
export const STAR_PROFILE: DisplacementPreset = {
  octaves: 0,
  lacunarity: 2.0,
  gain: 0.5,
  baseFrequency: 2.0,
  baseBoost: 1,
  craterCount: 0,
  craterDepth: 0,
  amplitude: 0,
};

/**
 * Preset per LOD body archetype — the single source BOTH the LOD manager
 * (geometry) and the flight sim's terrain-following altitude floor
 * (engine/lod/surfaceFloor) resolve a body's field through, so the floor
 * always matches the rendered surface exactly.
 */
export const KIND_PRESETS: Record<'planet' | 'asteroid' | 'star', DisplacementPreset> = {
  planet: PLANET_PROFILE,
  asteroid: ASTEROID_PROFILE,
  star: STAR_PROFILE,
};

export interface CraterSpec {
  /** Unit direction of the crater center. */
  dir: readonly [number, number, number];
  /** Angular radius in radians, in [0.08, 0.3]. */
  radius: number;
}

/**
 * Seeded crater placements. Exported so tests (and debug tooling) can locate
 * the craters a field will carve. Each crater draws from its own
 * `mulberry32(hashCoords(i, 7, 13, seed))` stream, so crater i is independent
 * of crater count.
 */
export function getCraterSpecs(seed: number, craterCount: number): CraterSpec[] {
  const specs: CraterSpec[] = [];
  for (let i = 0; i < craterCount; i++) {
    const rand = mulberry32(hashCoords(i, 7, 13, seed));
    // Uniform point on the unit sphere.
    const z = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - z * z));
    specs.push({
      dir: [s * Math.cos(theta), s * Math.sin(theta), z],
      radius: 0.08 + rand() * 0.22,
    });
  }
  return specs;
}

/** Classic smoothstep on [0, 1]. */
const fade = (t: number): number => t * t * (3 - 2 * t);

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Hash a lattice corner to a deterministic value in [-1, 1]. */
const cornerValue = (ix: number, iy: number, iz: number, seed: number): number =>
  (hashCoords(ix, iy, iz, seed) / 4294967296) * 2 - 1;

/** Smoothstep-faded trilinear value noise at (x, y, z) for one octave seed. */
function valueNoise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);
  const c000 = cornerValue(ix, iy, iz, seed);
  const c100 = cornerValue(ix + 1, iy, iz, seed);
  const c010 = cornerValue(ix, iy + 1, iz, seed);
  const c110 = cornerValue(ix + 1, iy + 1, iz, seed);
  const c001 = cornerValue(ix, iy, iz + 1, seed);
  const c101 = cornerValue(ix + 1, iy, iz + 1, seed);
  const c011 = cornerValue(ix, iy + 1, iz + 1, seed);
  const c111 = cornerValue(ix + 1, iy + 1, iz + 1, seed);
  const x00 = lerp(c000, c100, fx);
  const x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx);
  const x11 = lerp(c011, c111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz);
}

/** Rim bump: smooth quartic hump centered on t = 0.9, zero outside ±0.25. */
function rimBump(t: number): number {
  const u = (t - 0.9) / 0.25;
  if (u <= -1 || u >= 1) return 0;
  const q = 1 - u * u;
  return q * q;
}

/** A field that can also fill a run of vertices at once, bit for bit the same. */
export interface BatchField {
  (x: number, y: number, z: number): number;
  /** out[i - start] = field(dirs[i]) for i in [start, end). */
  fill(dirs: Float32Array, start: number, end: number, out: Float64Array): void;
}

/** Maps a sign-flipped int32 hash onto [-1, 1): exactly cornerValue's arithmetic. */
const INT_TO_UNIT = 1 / 2147483648;

/**
 * Adds amp * valueNoise(dir * f) for a run of vertices, bit for bit. Neighbours
 * in an icosphere's vertex order often share a noise cell, so the eight corner
 * values are kept until the cell changes, and a new cell shares hashCoords' x
 * and y rounds between its corners (14 rounds instead of 24).
 */
function addOctave(
  dirs: Float32Array, start: number, end: number, out: Float64Array,
  f: number, amp: number, seed: number,
): void {
  let cx = NaN;
  let cy = NaN;
  let cz = NaN;
  let c000 = 0; let c100 = 0; let c010 = 0; let c110 = 0;
  let c001 = 0; let c101 = 0; let c011 = 0; let c111 = 0;
  for (let i = start, p = start * 3; i < end; i++, p += 3) {
    const x = dirs[p] * f;
    const y = dirs[p + 1] * f;
    const z = dirs[p + 2] * f;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (ix !== cx || iy !== cy || iz !== cz) {
      cx = ix;
      cy = iy;
      cz = iz;
      let h0 = Math.imul(seed ^ Math.imul(ix, 0x9e3779b1), 0x85ebca6b);
      h0 ^= h0 >>> 13;
      let h1 = Math.imul(seed ^ Math.imul(ix + 1, 0x9e3779b1), 0x85ebca6b);
      h1 ^= h1 >>> 13;
      const y0 = Math.imul(iy, 0xc2b2ae35);
      const y1 = Math.imul(iy + 1, 0xc2b2ae35);
      let h00 = Math.imul(h0 ^ y0, 0x27d4eb2f);
      h00 ^= h00 >>> 13;
      let h10 = Math.imul(h1 ^ y0, 0x27d4eb2f);
      h10 ^= h10 >>> 13;
      let h01 = Math.imul(h0 ^ y1, 0x27d4eb2f);
      h01 ^= h01 >>> 13;
      let h11 = Math.imul(h1 ^ y1, 0x27d4eb2f);
      h11 ^= h11 >>> 13;
      const z0 = Math.imul(iz, 0x165667b1);
      const z1 = Math.imul(iz + 1, 0x165667b1);
      let h = Math.imul(h00 ^ z0, 0x9e3779b1);
      c000 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h10 ^ z0, 0x9e3779b1);
      c100 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h01 ^ z0, 0x9e3779b1);
      c010 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h11 ^ z0, 0x9e3779b1);
      c110 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h00 ^ z1, 0x9e3779b1);
      c001 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h10 ^ z1, 0x9e3779b1);
      c101 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h01 ^ z1, 0x9e3779b1);
      c011 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
      h = Math.imul(h11 ^ z1, 0x9e3779b1);
      c111 = (h ^ (h >>> 16) ^ 0x80000000) * INT_TO_UNIT;
    }
    const tx = x - ix;
    const ty = y - iy;
    const tz = z - iz;
    const fx = tx * tx * (3 - 2 * tx);
    const fy = ty * ty * (3 - 2 * ty);
    const fz = tz * tz * (3 - 2 * tz);
    const x00 = c000 + (c100 - c000) * fx;
    const x10 = c010 + (c110 - c010) * fx;
    const x01 = c001 + (c101 - c001) * fx;
    const x11 = c011 + (c111 - c011) * fx;
    const near = x00 + (x10 - x00) * fy;
    out[i - start] += amp * (near + (x01 + (x11 - x01) * fy - near) * fz);
  }
}

/**
 * Build the displacement field for one body.
 *
 * @param seed     32-bit body seed (drawn from the sector's mulberry32 stream)
 * @param profile  noise + crater parameters (see presets)
 * @returns `(x, y, z) => offset` — unit direction in, radial offset in [-1, 1]
 *          out. Same seed + profile is bitwise-identical, always.
 */
export function makeDisplacementField(
  seed: number,
  profile: DisplacementProfile,
): BatchField {
  const { octaves, lacunarity, gain, baseFrequency, baseBoost, craterDepth } = profile;

  // Per-octave seeds and amplitudes, precomputed. Golden-ratio stride
  // decorrelates octaves; the base boost weights octave 0 only. The sum is
  // normalized by `norm`, so boosting redistributes energy toward the
  // continent scale without ever growing the total amplitude.
  const octaveSeeds: number[] = [];
  const octaveAmps: number[] = [];
  let norm = 0;
  let amp = 1;
  for (let o = 0; o < octaves; o++) {
    octaveSeeds.push((seed ^ Math.imul(o + 1, 0x9e3779b9)) >>> 0);
    octaveAmps.push(o === 0 ? amp * baseBoost : amp);
    norm += octaveAmps[o];
    amp *= gain;
  }

  const craters = getCraterSpecs(seed, profile.craterCount);

  // acos is monotone, so a direction whose dot is safely below a crater's
  // outer cosine can only take the `t >= 1.15` exit.
  const outerCos = craters.map((c) => Math.cos(1.15 * c.radius) - 1e-9);

  const field = ((x: number, y: number, z: number): number => {
    let value = 0;

    if (norm > 0) {
      let f = baseFrequency;
      let sum = 0;
      for (let o = 0; o < octaves; o++) {
        sum += octaveAmps[o] * valueNoise(x * f, y * f, z * f, octaveSeeds[o]);
        f *= lacunarity;
      }
      value = sum / norm;
    }

    for (let i = 0; i < craters.length; i++) {
      const c = craters[i];
      const dot = clamp(x * c.dir[0] + y * c.dir[1] + z * c.dir[2], -1, 1);
      const t = Math.acos(dot) / c.radius;
      if (t >= 1.15) continue;
      // Smooth bowl: full depth at the center, C1-flat at the rim (t = 1).
      if (t < 1) value -= craterDepth * (1 - fade(t));
      value += 0.25 * craterDepth * rimBump(t);
    }

    return clamp(value, -1, 1);
  }) as BatchField;

  field.fill = (dirs, start, end, out) => {
    const count = end - start;
    out.fill(0, 0, count);
    if (norm > 0) {
      let f = baseFrequency;
      for (let o = 0; o < octaves; o++) {
        addOctave(dirs, start, end, out, f, octaveAmps[o], octaveSeeds[o] | 0);
        f *= lacunarity;
      }
      for (let i = 0; i < count; i++) out[i] /= norm;
    }
    for (let k = 0; k < craters.length; k++) {
      const { dir, radius } = craters[k];
      const [dx, dy, dz] = dir;
      const outer = outerCos[k];
      for (let i = 0, p = start * 3; i < count; i++, p += 3) {
        const raw = dirs[p] * dx + dirs[p + 1] * dy + dirs[p + 2] * dz;
        if (raw < outer) continue;
        const t = Math.acos(clamp(raw, -1, 1)) / radius;
        if (t >= 1.15) continue;
        if (t < 1) out[i] -= craterDepth * (1 - fade(t));
        out[i] += 0.25 * craterDepth * rimBump(t);
      }
    }
    for (let i = 0; i < count; i++) out[i] = clamp(out[i], -1, 1);
  };
  return field;
}
