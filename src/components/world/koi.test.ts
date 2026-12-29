// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { camera, extent, isPhone, pose, shoreOf } from './camera';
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

describe('a phone', () => {
  afterEach(() => {
    extent.hidden = extent.safe = 0;
  });

  it('is upright and narrow; a tablet, a wide window or a phone on its side is not', () => {
    for (const [width, height] of [
      [320, 568],
      [390, 664],
      [390, 844],
      [430, 932],
    ])
      expect(isPhone(width, height)).toBe(true);
    for (const [width, height] of [
      [768, 1024],
      [610, 900],
      [844, 390],
      [390, 400],
      [1440, 900],
    ])
      expect(isPhone(width, height)).toBe(false);
  });

  it('leaves the same room for the thumb at the foot of any height', () => {
    expect(844 - shoreOf(390, 844)).toBe(932 - shoreOf(430, 932));
    const open = shoreOf(390, 844);
    extent.safe = 34;
    expect(shoreOf(390, 844)).toBe(open - 34);
  });

  it('alone moves its picture and its koi with the bars of the browser', () => {
    const paths = (width: number, height: number) => {
      const seen: number[] = [];
      watch(width, height, 20, (boxes) => {
        for (const box of boxes) seen.push(box.top, box.bottom);
      });
      return seen;
    };
    for (const [width, height] of [
      [800, 1190],
      [1280, 700],
      [844, 334],
      // Upright and narrow only with what the bars cover.
      [600, 730],
    ]) {
      extent.hidden = 0;
      const shore = isPhone(width, height)
        ? height * 0.548
        : shoreOf(width, height);
      const koi = paths(width, height);
      extent.hidden = 56;
      expect(shoreOf(width, height)).toBe(shore);
      expect(paths(width, height)).toEqual(koi);
    }
    extent.hidden = 0;
    const open = shoreOf(390, 844);
    extent.hidden = 56;
    expect(shoreOf(390, 844)).toBe(open - 56);
  });

  it('keeps the koi off what the bars of the browser cover', () => {
    extent.hidden = 90;
    let lowest = -Infinity;
    watch(390, 844, 120, (boxes) => {
      lowest = Math.max(lowest, ...boxes.map((box) => box.bottom + 422));
    });
    expect(lowest).toBeLessThanOrEqual(foot(390, 754) + 1);
  });
});
