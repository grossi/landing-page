// What stands wholly behind a world is not drawn: from a third of a radius up one world fills
// the screen, and twenty more behind it, with all that stands on them, took up to 2.8 ms.
import { HEAD, PLANET, PROGRAM, STRIDE } from './layout.js';
import { dot } from './vectors.js';

const { GROUND } = PROGRAM;
/** So much of a world's radius is ground for certain. (The lowest land there is lies at 0.93; what
 *  one can see over the edge, or through a sea or a cleft in it, is past this.) */
const SOLID = 0.86;
/** How far out of its middle anything stands on a world, in its radii: a spire on the Dial, 1.24. */
const STANDS = 1.3;
const placeOf = (d, at) => d.subarray(at + HEAD.place, at + HEAD.place + 3);

/** The world that hides the most, as a ball, or null: seen from outside of it, and not through a sea. */
export function wallOf(d, count) {
  let best = null;
  for (let at = 0; at < count * STRIDE; at += STRIDE) {
    if (d[at] !== GROUND || d[at + HEAD.blend] !== 0) continue;
    if (d[at + PLANET.under] > 0) return null;
    const c = placeOf(d, at), far = Math.hypot(...c), r = d[at + PLANET.radius] * SOLID;
    if (far > r * 1.02 && (!best || r / far > best.r / best.far)) best = { c, far, r };
  }
  return best && { ...best, wide: Math.asin(best.r / best.far), edge: Math.sqrt(best.far ** 2 - best.r ** 2) };
}

/** Whether all of a ball lies in the shadow of that one, as seen from the eye: its middle from there, and its radius. */
export function behind(wall, c, r) {
  if (!wall) return false;
  const far = Math.hypot(...c);
  // (as far off as the edge that is seen, or farther)
  if (far - r < wall.edge) return false;
  return Math.acos(Math.min(1, Math.max(-1, dot(c, wall.c) / far / wall.far))) + Math.asin(r / far) < wall.wide;
}

/** The worlds that are, by their tags. */
export function worldsBehind(wall, d, count) {
  const out = new Set();
  if (wall) for (let at = 0; at < count * STRIDE; at += STRIDE) if (d[at] === GROUND && behind(wall, placeOf(d, at), d[at + PLANET.radius] * STANDS)) out.add(d[at + PLANET.tag]);
  return out;
}
