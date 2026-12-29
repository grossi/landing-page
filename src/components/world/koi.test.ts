// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { camera } from './camera';
import { BODY, createKoi, GIRTH, SEGMENTS, swim } from './koi';

const CLOSER = 1.42; // how much nearer the camera is on a reading page
afterEach(() => {
  for (const spring of Object.values(camera)) spring.set(0);
});

/** Let both swim, and report the body as boxes on the screen, from its middle. */
function watch(
  width: number,
  height: number,
  seconds: number,
  see: (
    boxes: { left: number; right: number; top: number; bottom: number }[],
    time: number
  ) => void
) {
  const koi = createKoi(width < height);
  const { read, drift } = camera;
  const closer = 1 + (CLOSER - 1) * read.value;
  const x = width * 0.125 * read.value * (1 - 2 * drift.value);
  const y = -height * 0.1 * read.value * (1 - 2 * drift.value);
  for (let time = 0; time < seconds; time += 0.05) {
    koi.forEach((one, i) => swim(one, i, width, height, 0.05, time, koi[0]));
    see(
      koi.map(({ spine, length }) => {
        const xs = [];
        const ys = [];
        for (let s = 0; s <= SEGMENTS; s++) {
          xs.push((spine[s * 4] - x) * closer);
          ys.push((spine[s * 4 + 1] - y) * closer);
        }
        const half = ((length / BODY) * GIRTH * closer) / 2;
        return {
          left: Math.min(...xs) - half,
          right: Math.max(...xs) + half,
          top: Math.min(...ys) - half,
          bottom: Math.max(...ys) + half,
        };
      }),
      time
    );
  }
}

const screens = [
  [1440, 900],
  [1024, 640],
  [1920, 1080],
  [700, 450],
  [390, 844],
  [320, 568],
  [768, 1024],
];

describe('the koi', () => {
  it.each(screens)(
    'stay above the links at the foot of the pond at %i × %i',
    (width, height) => {
      const links =
        height <= 500
          ? height * 0.99 - 44
          : height - 44 - height * (width <= 950 ? 0.116 : 0.0525);
      let lowest = -Infinity;
      watch(width, height, 240, (boxes) => {
        lowest = Math.max(
          lowest,
          ...boxes.map((box) => box.bottom + height / 2)
        );
      });
      expect(lowest).toBeLessThanOrEqual(links + 1);
      expect(lowest).toBeGreaterThan(height * 0.6);
    }
  );

  it.each([
    [390, 844],
    [320, 568],
    [430, 932],
    [768, 1024],
  ])('are never both off the screen at %i × %i', (width, height) => {
    watch(width, height, 400, (boxes, time) => {
      // At least a quarter of a body in view, not just the tip of a tail.
      const shown = boxes.map(
        ({ left, right }) =>
          Math.min(right, width / 2) - Math.max(left, -width / 2)
      );
      const length = Math.max(...boxes.map(({ left, right }) => right - left));
      expect(Math.max(...shown), `after ${time.toFixed(1)} s`).toBeGreaterThan(
        length * 0.25
      );
    });
  });

  it.each([
    [1440, 900, 0],
    [1440, 900, 1],
    [1024, 768, 0],
    [1920, 1080, 1],
  ])('leave the text column free at %i × %i', (width, height, side) => {
    camera.read.set(1);
    camera.dive.set(1);
    camera.drift.set(side);
    watch(width, height, 200, (boxes) => {
      for (const box of boxes)
        expect((box.right + width / 2) / width).toBeLessThan(0.385);
    });
  });

  it('cross above the title of a reading page on a phone', () => {
    camera.read.set(1);
    camera.dive.set(1);
    watch(390, 844, 200, (boxes) => {
      for (const box of boxes)
        expect((box.bottom + 422) / 844).toBeLessThan(0.25);
    });
  });
});
