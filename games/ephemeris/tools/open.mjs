// The open moons (src/hollow.blood): those in range of a game, those of a day, and how far a place is from their rock.
import { Game, e } from '../checks/core.mjs';

export const SHAPES = ['shell', 'halves', 'bored', 'cage', 'geode', 'nest'];
const ROOM = 100, EACH = 17, ONE = 8, CELL = 7 + 20 * ONE, room = e.blood_alloc(ROOM * EACH * 8, 16) >>> 0, cell = e.blood_alloc(CELL * 8, 16) >>> 0;
const f64 = (at, n) => Array.from(new Float64Array(e.memory.buffer, at, n));
/** As `eph_open_moons` has them. */
export const openMoons = (g) => { const v = f64(room, e.eph_open_moons(g.h, room, ROOM * EACH) * EACH), out = []; for (let i = 0; i < v.length; i += EACH) out.push({ at: v.slice(i, i + 3), r: v[i + 3], shape: v[i + 4], off: v[i + 5], eye: v[i + 6], made: !!v[i + 7], ship: v.slice(i + 8, i + 11), small: v.slice(i + 11, i + 14), lens: v.slice(i + 14, i + 17) }); return out; };
/** How far off the rock of one of that radius a ship is held, km: `ship_room` in src/hollow.blood. */
export const shipRoom = (r) => 0.45 + 0.012 * r;
/** The suns and lone planets within so many cells of home as a day deals them, the nearest first: each with its `open` moons. */
export function dealt(day, far = 3) {
  const g = new Game(day), all = [];
  for (let x = -far; x <= far; x++) for (let y = -far; y <= far; y++) for (let z = -far; z <= far; z++) {
    if (!e.eph_cell_moons(g.h, x, y, z, cell, CELL)) continue;
    const v = f64(cell, CELL);
    all.push({ cell: [x, y, z], planets: v[0], sun: v[1] === 1, plain: v[3], at: v.slice(4, 7), open: Array.from({ length: v[2] }, (_, k) => { const o = v.slice(7 + k * ONE, 7 + (k + 1) * ONE); return { at: o.slice(0, 3), r: o[3], shape: o[4], way: o[5], planet: o[6], clear: o[7] }; }) });
  }
  e.eph_free(g.h);
  return all.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
}
/** How far places are from the rock of a shape, all in radii. */
export function rock(shape, places) {
  const a = e.blood_alloc(places.length * 24, 16) >>> 0, o = e.blood_alloc(places.length * 8, 16) >>> 0;
  new Float64Array(e.memory.buffer, a, places.length * 3).set(places.flat());
  e.eph_open_at(shape, a, places.length * 3, o, places.length);
  const out = f64(o, places.length);
  e.blood_free(a, places.length * 24, 16); e.blood_free(o, places.length * 8, 16);
  return out;
}

/** The meshes of the six as the page gets them: of each its corners, and how a ray meets it. */
export function meshes(day) {
  const g = new Game(day), all = [];
  g.on = { mesh: (id, stride, points, faces) => { if (id >= 70 && id < 76) all[id - 70] = { points: points.slice(), faces: faces.slice() }; } };
  for (let i = 0; i < 4000 && Object.keys(all).length < 6; i++) g.frame(1 / 60, 0, 0, false);
  e.eph_free(g.h);
  return all.map(({ points, faces }) => {
    const n = faces.length / 3, P = new Float64Array(n * 9);
    for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) P[t * 9 + c * 3 + k] = points[faces[t * 3 + c] * 8 + k];
    /** The first face that a ray meets: how far off it is, and whether one sees its front. Null for the sky. */
    const ray = (o, d) => {
      let best = Infinity, front = false;
      for (let t = 0; t < n; t++) {
        const i = t * 9, ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az;
        const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
        if (Math.abs(det) < 1e-12) continue;
        const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det;
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
        if (v < -1e-9 || u + v > 1 + 1e-9) continue;
        const far = (vx * qx + vy * qy + vz * qz) / det;
        if (far > 1e-7 && far < best) { best = far; front = det > 0; }
      }
      return best < Infinity ? { far: best, front } : null;
    };
    /** How many of its edges have a face on one side only: where a mesh is torn or cut off. */
    const torn = () => { const at = (i) => `${P[i].toFixed(6)},${P[i + 1].toFixed(6)},${P[i + 2].toFixed(6)}`, all = new Map(); for (let t = 0; t < n; t++) { const c = [0, 3, 6].map((k) => at(t * 9 + k)); for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = c[a] < c[b] ? `${c[a]}|${c[b]}` : `${c[b]}|${c[a]}`; all.set(k, (all.get(k) ?? 0) + 1); } } return [...all.values()].filter((v) => v === 1).length; };
    return { P, n, ray, torn };
  });
}
