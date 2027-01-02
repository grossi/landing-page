// EPHEMERIS leaves out what stands wholly behind a world. Nothing of it may be in sight.
import { expect, it } from 'vitest';
import { HEAD, PLANET, PROGRAM, SIGNALS, STRIDE } from '../../public/arcade/ephemeris/layout.js';
import { behind, wallOf, worldsBehind } from '../../public/arcade/ephemeris/wall.js';

type Vec = [number, number, number];
/** A list with a ball for each world: its middle from the eye, its radius, its tag. */
function listOf(...worlds: [Vec, number, number][]) {
  const d = new Float32Array(STRIDE * worlds.length);
  worlds.forEach(([place, radius, tag], i) => {
    d[i * STRIDE] = PROGRAM.GROUND;
    d.set(place, i * STRIDE + HEAD.place);
    d[i * STRIDE + PLANET.radius] = radius;
    d[i * STRIDE + PLANET.tag] = tag;
  });
  return d;
}
let seed = 1;
const roll = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
const way = (): Vec => {
  const v = [roll(), roll(), roll()], n = Math.hypot(...v) || 1;
  return v.map((x) => x / n) as Vec;
};

it('hides nothing of which a point can be seen', () => {
  const middle: Vec = [0, 0, -800], wall = wallOf(listOf([middle, 600, 1]), 1)!;
  let hidden = 0;
  for (let i = 0; i < 3000; i++) {
    const c = [roll() * 4000, roll() * 4000, -2500 + roll() * 2500] as Vec, r = 20 + 300 * Math.abs(roll());
    if (!behind(wall, c, r)) continue;
    hidden++;
    for (let k = 0; k < 40; k++) {
      const u = way(), p = c.map((v, j) => v + u[j] * r), far = Math.hypot(...p), along = (p[2] * middle[2]) / far, off = Math.sqrt(Math.max(0, 800 ** 2 - along ** 2));
      // the line from the eye to it goes into the ground of the world before it gets there
      expect(off).toBeLessThan(600);
      expect(along - Math.sqrt(600 ** 2 - off ** 2)).toBeLessThan(far);
    }
  }
  expect(hidden).toBeGreaterThan(100);
});

it('leaves what is before a world, or beside it, and the world itself', () => {
  const d = listOf([[0, 0, -800], 600, 1], [[0, 0, -3000], 300, 2], [[2600, 0, -3000], 300, 3], [[100, 0, -150], 40, 4]);
  expect([...worldsBehind(wallOf(d, 4), d, 4)]).toEqual([2]);
});

it('is no wall for who looks through a sea', () => {
  const d = listOf([[0, 0, -800], 600, 1]);
  d[PLANET.under] = 3;
  expect(wallOf(d, 1)).toBeNull();
});

it('hides less behind a planet that is no ball', () => {
  const d = listOf([[0, 0, -2000], 600, 1], [[900, 0, -5500], 250, 2]), EGG = 7;
  expect([...worldsBehind(wallOf(d, 2), d, 2)]).toEqual([2]);
  d[PLANET.kind] = 7;
  expect([...worldsBehind(wallOf(d, 2), d, 2)]).toEqual([2]);
  d[SIGNALS + 22] = EGG;
  expect(worldsBehind(wallOf(d, 2), d, 2).size).toBe(0);
  // (one with a landmark tells of its body in another number)
  d[SIGNALS + 22] = 0;
  d[SIGNALS + 18] = 3 + 16 * EGG + 256 + 0.25;
  expect(worldsBehind(wallOf(d, 2), d, 2).size).toBe(0);
});
