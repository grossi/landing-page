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

  /** The same flight, put down and taken up again in another page, which lets a moment of no time go by first, as the page does (`poise`). */
  const again = (game: Game, day: string) => {
    const other = new Game(day);
    other.start();
    expect(other.takeUp(game.putDown(), true)).toBe(true);
    other.frame(0, 0, 0, false);
    return other;
  };
  const apart = (a: Game, b: Game) => Math.hypot(...a.debug().p.map((c: number, i: number) => c - b.debug().p[i]));

  it('goes on braking where a flight was left that was being slowed', () => {
    const game = new Game('20261127');
    game.start();
    for (let i = 0; i < 60; i++) game.frame(1 / 60, 0, 0, true);
    for (let i = 0; i < 30; i++) game.frame(1 / 60, 0, 0, false, { slow: true });
    const other = again(game, '20261127');
    for (let i = 0; i < 60; i++) for (const g of [game, other]) g.frame(1 / 60, 0, 0, false, { slow: true });
    expect(other.debug().speed).toBeCloseTo(game.debug().speed, 6);
  });

  it('leaves a ship where it was stopped, outside the circles round the Eyelet', () => {
    for (const r of [16.01, 17]) {
      const game = new Game('20261127');
      game.start();
      const { mouth, radius } = game.debug(), way = [0.6, 0.64, 0.48], at = mouth.map((c: number, i: number) => c + way[i] * r * radius);
      e.eph_warp(game.h, ...at, ...at.map((c: number, i: number) => c + [0, -0.6, 0.8][i] * 1000));
      let held = 0;
      for (; held < 600 && !(held > 30 && game.debug().speed < 1); held++) game.frame(1 / 60, 0, 0, false, { slow: true });
      const from = game.debug().p;
      for (let i = 0; i < 60 * 6; i++) game.frame(1 / 60, 0, 0, false);
      const { p, speed } = game.debug();
      expect(speed).toBeLessThan(1);
      expect(Math.hypot(...p.map((c: number, i: number) => c - from[i]))).toBeLessThan(20);
    }
  });
});
