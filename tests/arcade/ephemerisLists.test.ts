import { describe, expect, it } from 'vitest';
import { createLooks } from '../../public/arcade/ephemeris/kits.js';
import { HEAD, KIT, PROGRAM, STRIDE } from '../../public/arcade/ephemeris/layout.js';

// the eye looks along -Z, a picture as wide as high
const picture = (now: number) => ({ now, lens: [1, 1, 0, 0], view: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]) });
const list = (...places: number[][]) => {
  const d = new Float32Array(places.length * STRIDE);
  places.forEach((place, i) => {
    const at = i * STRIDE;
    d[at] = PROGRAM.SCENERY;
    d[at + HEAD.mesh] = KIT.FIRST + 512;
    d[at + HEAD.alpha] = 1;
    for (const k of [0, 5, 10]) d[at + HEAD.model + k] = 1;
    d.set(place, at + HEAD.place);
  });
  return d;
};
const start = () => {
  const looks = createLooks({ get: () => ({ born: 0, reach: 1, cell: 0.0001 }) });
  // something that has long stood there: what is new now is new to an eye that was here
  for (let t = 9; t < 11; t += 0.1) looks.unfold(list([0, 0, -9]), 1, picture(t), 1000);
  const far = (now: number, place: number[]) => {
    const { list: out, count } = looks.unfold(list([0, 0, -9], place), 2, picture(now), 1000);
    return count > 1 ? out[STRIDE + HEAD.alpha] : 0;
  };
  return far;
};

describe('what comes on the list of an EPHEMERIS frame', () => {
  it('is let in where it can be seen to come', () => {
    const there = start();
    expect(there(11, [2, 0, -30])).toBe(0);
    expect(there(11.2, [2, 0, -30])).toBeLessThan(0.9);
    expect(there(12, [2, 0, -30])).toBe(1);
  });
  it('stands there whole for an eye that turns to it', () => {
    const there = start();
    there(11, [0, 0, 30]);
    expect(there(11.02, [2, 0, -30])).toBe(0);
    const again = start();
    // (the same spot, seen past the edge of the picture and then in it)
    again(11, [31.5, 0, -30]);
    expect(again(11.02, [30.8, 0, -30])).toBe(1);
  });
});
