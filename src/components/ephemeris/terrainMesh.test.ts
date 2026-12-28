import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeTerrain } from './terrain';
import { createTerrainMesh } from './terrainMesh';

// Match edges by the actual emitted float positions. Two tiles can use
// different indices for the same point, even on different cube faces.
function openEdges(geometry: THREE.BufferGeometry, up: THREE.Vector3) {
  const positions = geometry.getAttribute('position');
  const index = geometry.index!;
  const shared = new Map<string, number>();
  const ids = new Int32Array(positions.count).fill(-1);
  const vertex = new THREE.Vector3();
  function id(i: number) {
    if (ids[i] !== -1) return ids[i];
    vertex.fromBufferAttribute(positions, i);
    const key = vertex.toArray().join(',');
    if (!shared.has(key)) shared.set(key, i);
    return (ids[i] = shared.get(key)!);
  }

  const unmatched = new Set<number>();
  const count = positions.count;
  function edge(a: number, b: number) {
    if (!unmatched.delete(b * count + a)) unmatched.add(a * count + b);
  }
  for (let i = 0; i < geometry.drawRange.count; i += 3) {
    const a = id(index.getX(i)),
      b = id(index.getX(i + 1)),
      c = id(index.getX(i + 2));
    if (a === b || b === c || a === c) continue;
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  // Only open edges on the culled back of the planet are expected.
  return [...unmatched].filter(
    (key) =>
      vertex
        .fromBufferAttribute(positions, key % count)
        .normalize()
        .dot(up) > 0.45
  );
}

describe('adaptive terrain', () => {
  it('keeps a continuous surface while moving between a cube corner, unequal detail levels and the coast', () => {
    const surface = new THREE.ShaderMaterial();
    const body = { seed: 233, kind: 'planet' as const, radius: 1950, anchor: new THREE.Group(), surface };
    const world = makeTerrain(body, 6, true);
    const terrain = createTerrainMesh();
    try {
      for (const xyz of [
        [1, 1, 1],
        [-0.84, -0.66, 1],
        [-0.05, 0.27, 1],
        [-0.63, 0.21, 0.75],
      ]) {
        const up = new THREE.Vector3(...xyz).normalize();
        terrain.update(world, up, 0.38);
        const geometry = terrain.mesh.geometry;
        expect(geometry.drawRange.count).toBeGreaterThan(0);
        expect(geometry.drawRange.count).toBeLessThanOrEqual(geometry.index!.count);
        expect(openEdges(geometry, up)).toEqual([]);
        // Looking around from a hover mustn't stream or upload the mesh again.
        const position = geometry.getAttribute('position') as THREE.InterleavedBufferAttribute;
        const revision = position.data.version;
        terrain.update(world, up, 0.38);
        expect(position.data.version).toBe(revision);
      }
    } finally {
      terrain.dispose();
      surface.dispose();
    }
  });
});
