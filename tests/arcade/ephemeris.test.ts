// EPHEMERIS is written in Blood (games/ephemeris), and the site serves the module
// that was built from it. Its own checks are games/ephemeris/check.sh.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { built } from '../../games/ephemeris/checks/built.mjs';
import { Game, e } from '../../games/ephemeris/checks/core.mjs';

describe('the module of EPHEMERIS', () => {
  it('was built from the sources in the repository (games/ephemeris/build.sh)', () => {
    const { now, then } = built();
    expect(now).toEqual(then);
  });

  it('flies', () => {
    const game = new Game('20261127');
    game.start();
    const before = game.debug();
    for (let i = 0; i < 120; i++) game.frame(1 / 60, 0, 0, true);
    const after = game.debug();
    expect(after.speed).toBeGreaterThan(before.speed);
    expect(after.age).toBeCloseTo(before.age + 2, 1);
  });

  it('tells the page of all planets in range, however many', () => {
    const game = new Game('20261127');
    game.start(-1);
    e.eph_warp(game.h, 731900, 7719, 443900, 0, 0, 0);
    for (let i = 0; i < 2; i++) game.frame(1 / 60, 0, 0, false);
    const room = 400 * 12, p = e.blood_alloc(room * 8, 16) >>> 0, all = e.eph_planets(game.h, p, room);
    expect(all).toBeGreaterThan(90);
    expect(game.planets()).toHaveLength(all);
  });

  it('is about as large as the loading bar takes it to be (BYTES in host.js)', () => {
    const page = 'public/arcade/ephemeris/', told = Number(/BYTES = ([\d.e]+)/.exec(readFileSync(`${page}host.js`, 'utf8'))![1]);
    expect(Math.abs(told / statSync(`${page}ephemeris.wasm`).size - 1)).toBeLessThan(0.1);
  });

  it('takes in what another page has found, and loses nothing of its own', () => {
    const game = new Game('20261127', '100');
    game.learn('010');
    expect(game.found()).toBe('110'.padEnd(49, '0'));
  });
});
