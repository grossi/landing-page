// The part of the screen that a soft effect is painted on has to hold all of it.
import { expect, it } from 'vitest';
import { inView, spanOf } from '../../public/arcade/ephemeris/vectors.js';

let last = 7;
const dice = () => ((last = (last * 48271) % 2147483647) / 2147483647) * 2 - 1;
const turn = (x: number, y: number) => {
  const [a, b, c, d] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y)];
  return [c, b * d, -a * d, 0, a, b, d, -b * c, a * c]; // by columns
};

it('holds every point of a ball that is on the screen', () => {
  let on = 0, small = 0, out = 0;
  for (let k = 0; k < 1500; k++) {
    const s = { view: turn(dice() * 3, dice() * 3), lens: [1 + 0.5 * dice(), 1.6 + 0.5 * dice(), 0.2 * dice(), 0.2 * dice()] }, r = 1 + dice() * 0.9, c = [dice() * 9, dice() * 9, dice() * 9];
    const span = spanOf(c, r, s);
    if (span && (span[2] - span[0]) * (span[3] - span[1]) < 0.2) small++;
    for (let i = 0; i < 40; i++) {
      const way = [dice(), dice(), dice()], n = Math.hypot(...way), p = c.map((v, j) => v + (way[j] / n) * r);
      const v = [0, 1, 2].map((j) => s.view[j] * p[0] + s.view[j + 3] * p[1] + s.view[j + 6] * p[2]), w = -v[2];
      const at = [0, 1].map((j) => 0.5 + (0.5 * (v[j] * s.lens[j] + v[2] * s.lens[j + 2])) / w);
      if (w <= 1e-6 || at.some((x) => x < 0 || x > 1)) continue;
      on++;
      if (!inView(c, r, s) || !span || [0, 1].some((j) => at[j] < span[j] - 1e-9 || at[j] > span[j + 2] + 1e-9)) out++;
    }
  }
  expect(out).toBe(0);
  expect(on).toBeGreaterThan(2000);
  expect(small).toBeGreaterThan(40);
});
