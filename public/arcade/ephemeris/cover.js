// What stands before the sun, seen from under a world's sky. The star itself is hidden by depth;
// the light that a sky paints round the sun has to be told (`sunned` in shaders/world.js).
import { HEAD, PLANET, PROGRAM, STRIDE } from './layout.js';
import { dot, long } from './vectors.js';

const { WEATHER, GROUND, MOON, STAR } = PROGRAM;
const between = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(a, b) / (long(a) * long(b)))));
/** (A long moon counts as wide as it is across.)
 *  The planet or moon that hides the most of the sun: the way to it and radians across half of it,
 *  and how much of the sun it hides, 0 to 1. All are 0 where there is none, or no sky. */
export function sunCover(d, count) {
  const cover = { before: [0, 0, 0, 0], hides: 0 }, end = count * STRIDE, placeOf = (k) => d.subarray(k + HEAD.place, k + HEAD.place + 3);
  let sky = 0;
  while (sky < end && d[sky] !== WEATHER) sky += STRIDE;
  if (sky >= end) return cover;
  const sun = d.subarray(sky + PLANET.sunDirection, sky + PLANET.sunDirection + 3), wide = d[sky + PLANET.sunWide];
  // how far off the star of this sky is: others are out there too
  let star = 0, off = 0.1;
  for (let k = 0; k < end; k += STRIDE) {
    if (d[k] !== STAR) continue;
    const aside = between(placeOf(k), sun);
    if (aside < off) { off = aside; star = long(placeOf(k)); }
  }
  for (let k = 0; k < end; k += STRIDE) {
    if ((d[k] !== GROUND && d[k] !== MOON) || d[k + HEAD.mode] < 8 || d[k + HEAD.blend]) continue;
    const place = placeOf(k), away = long(place);
    if (away >= star) continue;
    const half = Math.asin(Math.min(1, (d[k] === GROUND ? d[k + PLANET.radius] : long(d.subarray(k + HEAD.model + 4, k + HEAD.model + 7))) / away)), least = Math.abs(half - wide);
    const x = Math.min(1, Math.max(0, (between(place, sun) - least) / (half + wide - least))), hides = Math.min(1, (half / wide) ** 2) * (1 - x * x * (3 - 2 * x));
    if (hides > cover.hides) Object.assign(cover, { hides, before: [place[0] / away, place[1] / away, place[2] / away, half] });
  }
  return cover;
}
