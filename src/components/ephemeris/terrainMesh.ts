import * as THREE from 'three';
import { SUN_LAYER } from './shadows';
import type { Terrain } from './terrain';

// Each leaf is a square on the unit cube, projected out onto the planet.
// Stitch T-junctions between unlike resolutions. All visible leaves
// share one index buffer and one draw, even at the intersection of 3 faces.
const N = 12;
const SIDE = N + 1;
const VERTICES = SIDE * SIDE;
const STRIDE = 4;
const TILE = VERTICES * STRIDE;
const CAPACITY = 600;

const INDEX_COUNT = 6 * N * N;

// The inner square is regular. Each of the four border strips joins it to
// a neighbour at equal, half or quarter resolution. Triangulate those strips
// independently, sharing the diagonals at the corners. Collapsing vertices
// in a regular grid can turn a corner triangle inside out.
const patterns = new Map<number, Uint16Array>();
function tileIndices(mask: number) {
  const cached = patterns.get(mask);
  if (cached) return cached;
  const index = new Uint16Array(INDEX_COUNT);
  let n = 0;
  for (let y = 1; y < N - 1; y++) {
    for (let x = 1; x < N - 1; x++) {
      const i = y * SIDE + x;
      index.set([i, i + 1, i + SIDE, i + 1, i + SIDE + 1, i + SIDE], n);
      n += 6;
    }
  }
  for (let e = 0; e < 4; e++) {
    const stride = 1 << ((mask >> (2 * e)) & 3);
    const start = [0, N, VERTICES - 1, N * SIDE][e];
    const along = [1, SIDE, -1, -SIDE][e];
    const inward = [SIDE, -1, -SIDE, 1][e];
    let outer = 0,
      inner = 1;
    while (outer < N || inner < N - 1) {
      const a = start + outer * along;
      const b = start + inner * along + inward;
      index[n++] = a;
      if (inner === N - 1 || outer + stride <= inner + 1) {
        index[n++] = a + stride * along;
        outer += stride;
      } else {
        index[n++] = b + along;
        inner++;
      }
      index[n++] = b;
    }
  }
  // Any unused slots are zero-area triangles to keep patch offsets fixed.
  patterns.set(mask, index);
  return index;
}
const direction = new THREE.Vector3();

function cube(face: number, x: number, y: number) {
  const side = (face & 1) === 0 ? 1 : -1;
  if (face < 2) return direction.set(x * side, y, side);
  if (face < 4) return direction.set(side, x * side, y);
  return direction.set(y, side, x * side);
}

function fill(out: Float32Array, terrain: Terrain, face: number, u: number, v: number, width: number) {
  let cursor = 0;
  for (let j = 0; j <= N; j++) {
    const y = v + width * (j / N - 0.5);
    for (let i = 0; i <= N; i++) {
      const dir = cube(face, u + width * (i / N - 0.5), y).normalize();
      const { height, relief } = terrain.probe(dir);
      out[cursor++] = dir.x * height;
      out[cursor++] = dir.y * height;
      out[cursor++] = dir.z * height;
      out[cursor++] = relief;
    }
  }
}

// Cube corners live on an exact power-of-two lattice. Packing all three
// coordinates also matches edges straddling two different cube faces.
function corner(face: number, u: number, v: number) {
  const p = cube(face, u, v);
  return ((p.x * 32768 + p.y) * 32768 + p.z) * 4096;
}

/** A single reusable surface for the body currently being explored. */
export function createTerrainMesh() {
  const geometry = new THREE.BufferGeometry();
  const data = new THREE.InterleavedBuffer(new Float32Array(TILE * CAPACITY), STRIDE);
  data.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
  geometry.setAttribute('relief', new THREE.InterleavedBufferAttribute(data, 1, 3));
  const index = new Uint32Array(INDEX_COUNT * CAPACITY);
  const faces = new THREE.BufferAttribute(index, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setIndex(faces);
  const corners = new Float64Array(CAPACITY * 4);
  const masks = new Int16Array(CAPACITY).fill(-1);
  const split = new Map<number, number>();

  function stitch(count: number) {
    split.clear();
    for (let i = 0; i < count * 4; i++) {
      const a = corners[i],
        b = corners[i % 4 === 3 ? i - 3 : i + 1];
      // Neighbour midpoints in the edge's shared cube coordinates.
      const eighth = (b - a) / 8;
      split.set(a + 2 * eighth, 1);
      split.set(a + 6 * eighth, 1);
      split.set(a + eighth, 2);
      split.set(a + 3 * eighth, 2);
      split.set(a + 5 * eighth, 2);
      split.set(a + 7 * eighth, 2);
    }
    for (let slot = 0; slot < count; slot++) {
      let mask = 0;
      for (let e = 0; e < 4; e++) {
        const mid = (corners[slot * 4 + e] + corners[slot * 4 + ((e + 1) % 4)]) * 0.5;
        mask |= (split.get(mid) ?? 0) << (2 * e);
      }
      if (masks[slot] === mask) continue;
      masks[slot] = mask;
      const pattern = tileIndices(mask);
      for (let j = 0; j < pattern.length; j++)
        index[slot * pattern.length + j] = pattern[j] + slot * VERTICES;
      faces.addUpdateRange(slot * INDEX_COUNT, INDEX_COUNT);
    }
    faces.needsUpdate = true;
  }
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial());
  mesh.name = 'Planet terrain';
  mesh.layers.enable(SUN_LAYER);
  mesh.frustumCulled = false;
  const material = mesh.material;
  let current = '';
  let warmBudget = Infinity;
  const tiles = new Map<number, Float32Array>();
  const pool: Float32Array[] = [];
  const keys: number[] = [];
  const eye = new THREE.Vector3();
  let leaves = 0,
    minWidth = 0;
  let changed = false;

  function visit(terrain: Terrain, face: number, key: number, u: number, v: number, width: number) {
    const dir = cube(face, u, v);
    const r = dir.length();
    const dot = eye.dot(dir) / r;
    // The entire far cap is below the horizon, even from the cutover altitude.
    if (dot < -0.74 * width) return;
    const span = width / r;
    if (width > 0.5 || (span > minWidth && 2 - 2 * dot < (1.45 * span) ** 2)) {
      const d = width * 0.25;
      visit(terrain, face, key * 4, u - d, v - d, width * 0.5);
      visit(terrain, face, key * 4 + 1, u + d, v - d, width * 0.5);
      visit(terrain, face, key * 4 + 2, u - d, v + d, width * 0.5);
      visit(terrain, face, key * 4 + 3, u + d, v + d, width * 0.5);
      return;
    }
    if (!warmBudget) return;
    const slot = leaves++;
    if (keys[slot] === key) return;
    let tile = tiles.get(key);
    if (!tile) {
      tile = pool.pop() ?? new Float32Array(TILE);
      fill(tile, terrain, face, u, v, width);
      tiles.set(key, tile);
      warmBudget--;
    }
    if (warmBudget !== Infinity) return;
    const h = width / 2;
    corners[slot * 4] = corner(face, u - h, v - h);
    corners[slot * 4 + 1] = corner(face, u + h, v - h);
    corners[slot * 4 + 2] = corner(face, u + h, v + h);
    corners[slot * 4 + 3] = corner(face, u - h, v + h);
    keys[slot] = key;
    data.array.set(tile, slot * TILE);
    changed = true;
  }

  function bind(terrain: Terrain) {
    if (current === terrain.body.anchor.uuid) return;
    current = terrain.body.anchor.uuid;
    keys.length = 0;
    for (const tile of tiles.values()) pool.push(tile);
    tiles.clear();
    const surface = terrain.body.surface as THREE.ShaderMaterial;
    material.vertexShader = surface.vertexShader;
    material.fragmentShader = surface.fragmentShader;
    material.defines = { TERRAIN: 1 };
    // WebGLRenderer caches the uniform table with its program. Preserve
    // the table identity across planets and swap the live bindings.
    Object.assign(material.uniforms, surface.uniforms);
    material.needsUpdate = true;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), terrain.radius * 1.15);
  }

  return {
    mesh,
    bind,
    update(terrain: Terrain, dir: THREE.Vector3, altitude: number, budget = Infinity) {
      bind(terrain);
      warmBudget = budget;
      eye.copy(dir);
      minWidth = Math.max(1.55 * terrain.scale, 0.5 * altitude) / terrain.radius;
      leaves = 0;
      changed = false;
      for (let i = 0; i < 6; i++) visit(terrain, i, 8 + i, 0, 0, 2);
      if (budget !== Infinity) return warmBudget > 0;
      if (!changed && leaves === keys.length) return true;
      keys.length = leaves;
      faces.clearUpdateRanges();
      stitch(leaves);
      geometry.setDrawRange(0, leaves * INDEX_COUNT);
      data.clearUpdateRanges();
      data.addUpdateRange(0, leaves * TILE);
      data.needsUpdate = true;
      if (tiles.size > leaves + 90) {
        const live = new Set(keys);
        for (const [key, tile] of tiles) {
          if (live.has(key)) continue;
          tiles.delete(key);
          pool.push(tile);
        }
      }
      return true;
    },
    reset() {
      // Retain only the last planet's numeric tiles for a second pass. No
      // reference to a streaming sector's anchor survives its eviction.
      mesh.removeFromParent();
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
