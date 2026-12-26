/**
 * Icosphere subdivision tables for the LOD ladder.
 *
 * Built by midpoint subdivision from the base icosahedron. New vertices are
 * always appended AFTER the existing ones, so level k's vertices are exactly
 * indices 0..V(k)-1 of level k+1 (V = 12, 42, 162, 642, 2562, 10242, 40962).
 * That subset property is what keeps silhouettes aligned across LOD transitions:
 * a displacement field sampled at every level produces geometrically nested
 * surfaces — higher levels only add detail between existing vertices.
 *
 * `edgeIndex` dedupes shared triangle edges (each edge appears once), so
 * displaced rungs render as THREE.LineSegments at half the vertex throughput
 * of `wireframe: true` with pixel-identical output.
 *
 * Tables are memoized per level at module scope (lazy — DEEP FIELD only ever
 * needs up to level 3). Plain typed arrays, no THREE — tests run in node.
 */

/** Subdivision levels supported by the ladder (level 0 is the shared dot). */
export type IcosphereLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface IcosphereTables {
  /** Subdivision level (1..6). */
  level: number;
  /** 10 * 4^level + 2. */
  vertexCount: number;
  /** vertexCount * 3 unit-sphere directions, subset-nested across levels. */
  dirs: Float32Array;
  /** 20 * 4^level triangles, 3 indices each. */
  triIndex: Uint32Array;
  /** 30 * 4^level unique edges, 2 indices each (deduped, a < b). */
  edgeIndex: Uint32Array;
}

/** Tables plus, per triangle, the ids of its (a,b), (b,c), (c,a) edges. */
interface LinkedTables extends IcosphereTables {
  /** Null on the top level: nothing subdivides it. */
  triEdges: Uint32Array | null;
}

const TOP_LEVEL = 6;
/** Edges or triangles handled between yields, so one step stays well inside a frame's job budget. */
const STEP = 1024;

/** Base icosahedron: 12 unit-normalized vertices, 20 triangles. */
function baseIcosahedron(): LinkedTables {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  // Float32 from the start, so every level sees bitwise the same base vertices
  // (the subset property is exact, not approximate).
  const dirs = new Float32Array(36);
  raw.forEach(([x, y, z], i) => {
    const inv = 1 / Math.hypot(x, y, z);
    dirs[i * 3] = x * inv;
    dirs[i * 3 + 1] = y * inv;
    dirs[i * 3 + 2] = z * inv;
  });
  const triIndex = Uint32Array.of(
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11,
    1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
    3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9,
    4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  );
  const edgeIndex = new Uint32Array(60);
  const triEdges = new Uint32Array(60);
  const ids = new Map<number, number>();
  for (let i = 0; i < 60; i++) {
    const a = triIndex[i];
    const b = triIndex[i % 3 === 2 ? i - 2 : i + 1];
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    let id = ids.get(lo * 12 + hi);
    if (id === undefined) {
      id = ids.size;
      ids.set(lo * 12 + hi, id);
      edgeIndex[id * 2] = lo;
      edgeIndex[id * 2 + 1] = hi;
    }
    triEdges[i] = id;
  }
  return { level: 0, vertexCount: 12, dirs, triIndex, edgeIndex, triEdges };
}

/**
 * One midpoint-subdivision pass; new vertices are appended after existing ones.
 *
 * Edges are numbered in the order the triangles first use them, which is also
 * the order their midpoints are created in. So the midpoint of edge e is vertex
 * V + e, its two halves are the only child edges on it, and finding either is
 * an array read instead of a Map or Set lookup.
 */
function* subdivide(parent: LinkedTables): Generator<void, LinkedTables> {
  const level = parent.level + 1;
  const { vertexCount: base, triIndex: pt, edgeIndex: pe } = parent;
  const pte = parent.triEdges!;
  const parentEdges = pe.length / 2;
  const vertexCount = base + parentEdges;

  const dirs = new Float32Array(vertexCount * 3);
  dirs.set(parent.dirs);
  for (let from = 0; from < parentEdges; from += STEP) {
    const to = Math.min(from + STEP, parentEdges);
    for (let e = from; e < to; e++) {
      const a = pe[e * 2] * 3;
      const b = pe[e * 2 + 1] * 3;
      const x = dirs[a] + dirs[b];
      const y = dirs[a + 1] + dirs[b + 1];
      const z = dirs[a + 2] + dirs[b + 2];
      const inv = 1 / Math.sqrt(x * x + y * y + z * z);
      const o = (base + e) * 3;
      dirs[o] = x * inv;
      dirs[o + 1] = y * inv;
      dirs[o + 2] = z * inv;
    }
    yield;
  }

  const triIndex = new Uint32Array(pt.length * 4);
  const edgeIndex = new Uint32Array(pe.length * 4);
  const triEdges = level < TOP_LEVEL ? new Uint32Array(pt.length * 4) : null;
  // Child edge number + 1 of each parent edge's two halves; 0 = not numbered yet.
  const halves = new Uint32Array(parentEdges * 2);
  let next = 0;
  /** The half of parent edge e that touches parent vertex v. */
  const half = (v: number, e: number): number => {
    const slot = pe[e * 2] === v ? e * 2 : e * 2 + 1;
    const seen = halves[slot];
    if (seen !== 0) return seen - 1;
    edgeIndex[next * 2] = v;
    edgeIndex[next * 2 + 1] = base + e;
    halves[slot] = ++next;
    return next - 1;
  };
  /** An edge between two midpoints; exactly one corner triangle introduces it. */
  const inner = (p: number, q: number): number => {
    edgeIndex[next * 2] = p < q ? p : q;
    edgeIndex[next * 2 + 1] = p < q ? q : p;
    return next++;
  };
  yield;

  for (let from = 0; from < pt.length; from += STEP * 3) {
    const to = Math.min(from + STEP * 3, pt.length);
    for (let i = from; i < to; i += 3) {
      const a = pt[i];
      const b = pt[i + 1];
      const c = pt[i + 2];
      const eab = pte[i];
      const ebc = pte[i + 1];
      const eca = pte[i + 2];
      const ab = base + eab;
      const bc = base + ebc;
      const ca = base + eca;
      const o = i * 4;
      triIndex[o] = a; triIndex[o + 1] = ab; triIndex[o + 2] = ca;
      triIndex[o + 3] = b; triIndex[o + 4] = bc; triIndex[o + 5] = ab;
      triIndex[o + 6] = c; triIndex[o + 7] = ca; triIndex[o + 8] = bc;
      triIndex[o + 9] = ab; triIndex[o + 10] = bc; triIndex[o + 11] = ca;
      const e0 = half(a, eab);
      const e1 = inner(ab, ca);
      const e2 = half(a, eca);
      const e3 = half(b, ebc);
      const e4 = inner(bc, ab);
      const e5 = half(b, eab);
      const e6 = half(c, eca);
      const e7 = inner(ca, bc);
      const e8 = half(c, ebc);
      if (triEdges !== null) {
        triEdges[o] = e0; triEdges[o + 1] = e1; triEdges[o + 2] = e2;
        triEdges[o + 3] = e3; triEdges[o + 4] = e4; triEdges[o + 5] = e5;
        triEdges[o + 6] = e6; triEdges[o + 7] = e7; triEdges[o + 8] = e8;
        triEdges[o + 9] = e4; triEdges[o + 10] = e7; triEdges[o + 11] = e1;
      }
    }
    yield;
  }
  return { level, vertexCount, dirs, triIndex, edgeIndex, triEdges };
}

// Both completed tables and in-progress work are shared across body jobs.
const tables = new Map<number, LinkedTables>();
const preparations = new Map<number, Generator<void, LinkedTables>>();

function* buildTables(level: IcosphereLevel): Generator<void, LinkedTables> {
  if (level === 1) return yield* subdivide(baseIcosahedron());
  yield* prepareIcosphereTables((level - 1) as IcosphereLevel);
  return yield* subdivide(tables.get(level - 1)!);
}

/**
 * Resumable topology preparation. Each yield bounds the work to 1024
 * triangles or edges; geometry jobs charge these steps to their frame budget too.
 * Interleaved requests share progress, so canceling a body never wastes tables.
 */
export function* prepareIcosphereTables(level: IcosphereLevel): Generator<void, IcosphereTables> {
  while (!tables.has(level)) {
    let task = preparations.get(level);
    if (!task) {
      task = buildTables(level);
      preparations.set(level, task);
    }
    const step = task.next();
    if (step.done) {
      tables.set(level, step.value);
      preparations.delete(level);
    } else yield;
  }
  return tables.get(level)!;
}

/** Synchronous access for tiny rungs, tests, or tables already prepared by a job. */
export function getIcosphereTables(level: IcosphereLevel): IcosphereTables {
  const cached = tables.get(level);
  if (cached) return cached;
  const preparation = prepareIcosphereTables(level);
  let step = preparation.next();
  while (!step.done) step = preparation.next();
  return step.value;
}
