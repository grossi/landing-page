// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { camera, pose } from './camera';
import { foot } from './foot';
import { BODY, createKoi, GIRTH, SEGMENTS, swim } from './koi';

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
  camera.haze.set(0);
  const view = pose(width, height);
  const closer = view.f / view.d;
  for (let time = 0; time < seconds; time += 0.05) {
    koi.forEach((one, i) => swim(one, i, width, height, 0.05, time, koi[0]));
    see(
      koi.map(({ spine, length }) => {
        const xs = [];
        const ys = [];
        for (let s = 0; s <= SEGMENTS; s++) {
          xs.push((spine[s * 4] - view.x) * closer);
          ys.push((spine[s * 4 + 1] + view.z) * closer);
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
  it.each(screens)('really travel at %i × %i', (width, height) => {
    const koi = createKoi(width < height);
    const heads = koi.map(() => new Set<string>());
    for (let time = 0; time < 60; time += 0.05) {
      koi.forEach((one, i) => {
        swim(one, i, width, height, 0.05, time, koi[0]);
        // Which ninth of the round, seen from the middle.
        heads[i].add(
          String(
            Math.floor(
              ((Math.atan2(one.spine[1], one.spine[0]) + Math.PI) /
                (2 * Math.PI)) *
                9
            )
          )
        );
      });
    }
    // Within a minute each has been all the way round the name.
    for (const seen of heads) expect(seen.size).toBeGreaterThanOrEqual(9);
  });

  it.each(screens)(
    'stay above the links at the foot of the pond at %i × %i',
    (width, height) => {
      const links = foot(width, height);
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
