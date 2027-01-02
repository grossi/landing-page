// The planets beyond home, and what each of them is made as, without a browser.
import { e, numbers, seedOf, string } from '../checks/core.mjs';

/** The name of what `eph_make` gives. */
const two = (n) => String(n).padStart(2, '0');
export const madeAs = (make) => {
  const kind = make % 16, form = make >> 4;
  if (kind !== 7) return kind === 8 ? 'giant' : `like${kind}`;
  // (one sort, two that meet, or one with its second family of things: `lands_of` in src/worlds/7_meets.blood)
  return form < 16 ? `sort${two(form)}` : form < 28 ? `pair${two(form - 16)}` : `more${two(form - 28)}`;
};
/** The colors of a bare planet, as `STRANGE_COLORS` in src/worlds/7_strange.blood has them; `make` is without them. */
export const HUES = ['sand', 'blue', 'green', 'red', 'pale', 'black', 'violet', 'teal'];
/** The shapes that a planet's ground may lie on, as src/worlds/7_body.blood numbers them. `dealt` is all that a planet is made by, as `eph_baker` wants it. */
export const BODIES = ['round', 'halves', 'ridge', 'swells', 'waist', 'die', 'corners', 'egg', 'bite'];
/** The landmarks and the clouds of the bare planets, as src/worlds/7_marks.blood numbers them. */
export const MARKS = ['none', 'basin', 'rift', 'peak', 'half', 'crown', 'tower', 'meet'], SKIES = ['clear', 'streaks', 'streets', 'puffs', 'swirls', 'storm', 'plumes', 'lace'];
/** Those of one: `mark`, the way to its middle in the planet's frame, `wide` (a share of the radius), `tall` (local km), `sky`. */
export function markOf(p) {
  if (p.make % 16 !== 7) return { mark: 'none', sky: 'clear' };
  const [kind, x, y, z, wide, tall, sky, , ...pole] = numbers([], 11, (a, n, o, m) => e.eph_mark(p.seed, p.make, p.radius, o, m));
  // (a quarter more than the number of its clouds says that it has polar lights: `polar_lights` in src/worlds/7_marks.blood)
  return { mark: MARKS[kind], way: [x, y, z], pole, wide, tall, sky: SKIES[Math.floor(sky)] };
}
/** `3` is `sort03`; any other name is itself. */
export const sortName = (text) => (/^\d+$/.test(text) ? `sort${text.padStart(2, '0')}` : text);

/** The planets of one cell on a day: name, place, size, seed, star, and `sort`. */
export function planetsOf(day, x, y, z) {
  const seed = seedOf(day), { pois } = JSON.parse(string((p, n) => e.eph_cell(seed, x, y, z, p, n)));
  const planets = pois.filter((p) => p.seed && /-\d+$/.test(p.name)), star = pois.find((p) => p.seed && !/-\d+$|·/.test(p.name))?.name ?? null;
  // (a planet that is alone is number 0, and those of a star count from 1)
  return planets.map((p, i) => { const dealt = e.eph_make(seed, x, y, z, star ? i + 1 : 0, p.radius), make = dealt % 1024, its = markOf({ ...p, make: dealt }); return { ...p, ...its, body: BODIES[make % 16 === 7 && ![10, 21, 25].includes(make >> 4) ? dealt >> 16 : 0], hue: make % 16 === 7 ? HUES[(dealt >> 10) % 8] : null, dealt, star, cell: [x, y, z], make, sort: madeAs(make), far: Math.hypot(p.x, p.y, p.z) }; });
}
/** The moon that has a ground on a day (`moon_ground` in src/world.blood), and the planet it goes round. Where it is now one has to ask the game. */
export function groundedMoon(day) {
  for (const planet of near(day, 4)) { const moon = !planet.star && JSON.parse(string((p, n) => e.eph_cell(seedOf(day), ...planet.cell, p, n))).pois.find((p) => p.seed && p.name.includes('·')); if (moon) return { planet, moon }; }
  return null;
}
/** All those up to `reach` cells from home, the nearest first. */
export function near(day, reach = 3) {
  const out = [];
  for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) for (let z = -reach; z <= reach; z++) if (!e.eph_kept(x, y, z)) out.push(...planetsOf(day, x, y, z));
  return out.sort((a, b) => a.far - b.far);
}
