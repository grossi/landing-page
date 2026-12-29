import { describe, expect, it } from 'vitest';
import { getIcosphereTables, type IcosphereLevel } from 'engine/lod/icosphere';

const LEVELS: IcosphereLevel[] = [1, 2, 3, 4, 5, 6];

describe('getIcosphereTables', () => {
  it('produces 10 * 4^n + 2 vertices at every level', () => {
    for (const level of LEVELS) {
      const t = getIcosphereTables(level);
      const expected = 10 * 4 ** level + 2;
      expect(t.vertexCount).toBe(expected);
      expect(t.dirs.length).toBe(expected * 3);
    }
  });

  it('produces 20 * 4^n triangles at every level', () => {
    for (const level of LEVELS) {
      expect(getIcosphereTables(level).triIndex.length).toBe(3 * 20 * 4 ** level);
    }
  });

  it('produces unit-length directions (within 1e-6)', () => {
    for (const level of LEVELS) {
      const { dirs } = getIcosphereTables(level);
      let invalidVertex: number | undefined;
      for (let i = 0; i < dirs.length; i += 3) {
        const len = Math.hypot(dirs[i], dirs[i + 1], dirs[i + 2]);
        if (!(Math.abs(len - 1) < 1e-6)) { invalidVertex = i / 3; break; }
      }
      expect(invalidVertex, `non-unit vertex at level ${level}`).toBeUndefined();
    }
  });

  it('nests vertices: level k dirs are exactly the first V(k)*3 floats of level k+1', () => {
    for (let k = 1; k < 6; k++) {
      const lo = getIcosphereTables(k as IcosphereLevel);
      const hi = getIcosphereTables((k + 1) as IcosphereLevel);
      expect(hi.dirs.subarray(0, lo.dirs.length)).toEqual(lo.dirs);
    }
  });

  it('dedupes edges to exactly 30 * 4^n pairs', () => {
    for (const level of LEVELS) {
      expect(getIcosphereTables(level).edgeIndex.length).toBe(2 * 30 * 4 ** level);
    }
  });

  it('has no duplicate unordered edge pairs and no degenerate edges', () => {
    for (const level of LEVELS) {
      const { edgeIndex, vertexCount } = getIcosphereTables(level);
      const seen = new Set<number>();
      let invalidEdge: { index: number; a: number; b: number; duplicate: boolean } | undefined;
      for (let i = 0; i < edgeIndex.length; i += 2) {
        const a = edgeIndex[i], b = edgeIndex[i + 1];
        const key = Math.min(a, b) * vertexCount + Math.max(a, b);
        const duplicate = seen.has(key);
        if (a === b || a >= vertexCount || b >= vertexCount || duplicate) {
          invalidEdge = { index: i / 2, a, b, duplicate }; break;
        }
        seen.add(key);
      }
      expect(invalidEdge, `invalid edge at level ${level}`).toBeUndefined();
    }
  });

  it('every triangle edge appears in the edge index', () => {
    const { triIndex, edgeIndex } = getIcosphereTables(2);
    const edges = new Set<string>();
    for (let i = 0; i < edgeIndex.length; i += 2) {
      const a = edgeIndex[i];
      const b = edgeIndex[i + 1];
      edges.add(`${Math.min(a, b)}:${Math.max(a, b)}`);
    }
    for (let i = 0; i < triIndex.length; i += 3) {
      const [a, b, c] = [triIndex[i], triIndex[i + 1], triIndex[i + 2]];
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        expect(edges.has(`${Math.min(u, v)}:${Math.max(u, v)}`)).toBe(true);
      }
    }
  });

  it('memoizes: repeated calls return the same table instance', () => {
    expect(getIcosphereTables(3)).toBe(getIcosphereTables(3));
  });
});

it('shares preparation safely when different levels are stepped in alternation', async () => {
  const { vi } = await import('vitest');
  vi.resetModules();
  const { prepareIcosphereTables, getIcosphereTables: get } = await import('engine/lod/icosphere');
  const high = prepareIcosphereTables(6), middle = prepareIcosphereTables(4);
  let hi = high.next(), mid = middle.next();
  for (let i = 0; i < 2000 && (!hi.done || !mid.done); i++) {
    if (!hi.done) hi = high.next();
    if (!mid.done) mid = middle.next();
  }
  expect(hi.done && mid.done).toBe(true);
  expect(hi.value).toBe(get(6));
  expect(mid.value).toBe(get(4));
  expect(get(6).dirs.subarray(0, get(4).dirs.length)).toEqual(get(4).dirs);
});

/**
 * Midpoint subdivision written the plain way, with a Map per pass: vertices in
 * the order triangles first need them, edges in the order triangles first use
 * them. Stored planets and their seeds depend on exactly this order.
 */
function referenceTables(level: number) {
  const base = getIcosphereTables(1);
  // level 1 keeps the icosahedron as its first 12 vertices, and each of its
  // faces as four consecutive triangles (a ab ca, b bc ab, c ca bc, ab bc ca)
  const dirs = Array.from(base.dirs.subarray(0, 36));
  let tris: number[] = [];
  for (let i = 0; i < base.triIndex.length; i += 12) {
    tris.push(base.triIndex[i], base.triIndex[i + 3], base.triIndex[i + 6]);
  }
  const key = (a: number, b: number) => `${Math.min(a, b)}:${Math.max(a, b)}`;
  for (let k = 0; k < level; k++) {
    const midpoints = new Map<string, number>();
    const midpoint = (a: number, b: number) => {
      const known = midpoints.get(key(a, b));
      if (known !== undefined) return known;
      const sum = [0, 1, 2].map((axis) => dirs[a * 3 + axis] + dirs[b * 3 + axis]);
      const inv = 1 / Math.hypot(sum[0], sum[1], sum[2]);
      const index = dirs.length / 3;
      for (const v of sum) dirs.push(Math.fround(v * inv));
      midpoints.set(key(a, b), index);
      return index;
    };
    const next: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, c] = tris.slice(i, i + 3);
      const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    tris = next;
  }
  const seen = new Set<string>();
  const edges: number[] = [];
  for (let i = 0; i < tris.length; i++) {
    const a = tris[i], b = tris[i % 3 === 2 ? i - 2 : i + 1];
    if (seen.has(key(a, b))) continue;
    seen.add(key(a, b));
    edges.push(Math.min(a, b), Math.max(a, b));
  }
  return { dirs: Float32Array.from(dirs), triIndex: Uint32Array.from(tris), edgeIndex: Uint32Array.from(edges) };
}

/** First differing index, compared as raw bits; -1 when identical. */
function firstDifference(a: Float32Array | Uint32Array, b: Float32Array | Uint32Array): number {
  if (a.length !== b.length) return Math.min(a.length, b.length);
  const x = new Uint32Array(a.buffer, a.byteOffset, a.length), y = new Uint32Array(b.buffer, b.byteOffset, b.length);
  return x.findIndex((word, i) => word !== y[i]);
}

it.each([1, 2, 3, 4, 5, 6] as IcosphereLevel[])('level %i matches plain subdivision bit for bit, order included', (level) => {
  const expected = referenceTables(level), actual = getIcosphereTables(level);
  expect(firstDifference(actual.dirs, expected.dirs)).toBe(-1);
  expect(firstDifference(actual.triIndex, expected.triIndex)).toBe(-1);
  expect(firstDifference(actual.edgeIndex, expected.edgeIndex)).toBe(-1);
});

it('starts from a regular icosahedron', () => {
  const { dirs } = getIcosphereTables(1);
  const t = (1 + Math.sqrt(5)) / 2, inv = 1 / Math.hypot(1, t);
  expect(Array.from(dirs.subarray(0, 3))).toEqual([-1 * inv, t * inv, 0].map(Math.fround));
});

it('splits the work for the top level into many small steps', async () => {
  const { vi } = await import('vitest');
  vi.resetModules();
  const { prepareIcosphereTables } = await import('engine/lod/icosphere');
  const task = prepareIcosphereTables(6);
  let steps = 0;
  while (!task.next().done) steps++;
  // 30,690 new vertices and 27,300 parent triangles over six levels, at most 1,024 per step
  expect(steps).toBeGreaterThanOrEqual(60);
});
