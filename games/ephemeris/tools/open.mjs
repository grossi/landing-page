// The open moons (src/hollow.blood): those in range of a game, those of a day, and how far a place is from their rock.
import { Game, e } from '../checks/core.mjs';

export const SHAPES = ['shell', 'halves', 'bored', 'cage', 'geode', 'nest'];
const ROOM = 100, EACH = 14, ONE = 8, CELL = 7 + 20 * ONE, room = e.blood_alloc(ROOM * EACH * 8, 16) >>> 0, cell = e.blood_alloc(CELL * 8, 16) >>> 0;
const f64 = (at, n) => Array.from(new Float64Array(e.memory.buffer, at, n));
/** As `eph_open_moons` has them. */
export const openMoons = (g) => { const v = f64(room, e.eph_open_moons(g.h, room, ROOM * EACH) * EACH), out = []; for (let i = 0; i < v.length; i += EACH) out.push({ at: v.slice(i, i + 3), r: v[i + 3], shape: v[i + 4], off: v[i + 5], eye: v[i + 6], made: !!v[i + 7], ship: v.slice(i + 8, i + 11), small: v.slice(i + 11, i + 14) }); return out; };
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
