// The planets beyond home, and what each of them is made as, without a browser.
import { e, seedOf, string } from '../checks/core.mjs';

/** The name of what `eph_make` gives. */
export const madeAs = (make) => (make % 16 === 7 ? `sort${String(make >> 4).padStart(2, '0')}` : make === 8 ? 'giant' : `like${make}`);
/** `3` is `sort03`; any other name is itself. */
export const sortName = (text) => (/^\d+$/.test(text) ? `sort${text.padStart(2, '0')}` : text);

/** The planets of one cell on a day: name, place, size, seed, star, and `sort`. */
export function planetsOf(day, x, y, z) {
  const seed = seedOf(day), { pois } = JSON.parse(string((p, n) => e.eph_cell(seed, x, y, z, p, n)));
  const planets = pois.filter((p) => p.seed && /-\d+$/.test(p.name)), star = pois.find((p) => p.seed && !/-\d+$/.test(p.name))?.name ?? null;
  // (a planet that is alone is number 0, and those of a star count from 1)
  return planets.map((p, i) => { const make = e.eph_make(seed, x, y, z, star ? i + 1 : 0, p.radius); return { ...p, star, cell: [x, y, z], make, sort: madeAs(make), far: Math.hypot(p.x, p.y, p.z) }; });
}
/** All those up to `reach` cells from home, the nearest first. */
export function near(day, reach = 3) {
  const out = [];
  for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) for (let z = -reach; z <= reach; z++) if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1) out.push(...planetsOf(day, x, y, z));
  return out.sort((a, b) => a.far - b.far);
}
