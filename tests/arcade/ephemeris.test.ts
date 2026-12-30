// EPHEMERIS is written in Blood (games/ephemeris), and the site serves the module
// that was built from it. Its own checks are games/ephemeris/check.sh.
import { describe, expect, it } from 'vitest';
import { built } from '../../games/ephemeris/checks/built.mjs';
import { Game } from '../../games/ephemeris/checks/core.mjs';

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

  it('takes in what another page has found, and loses nothing of its own', () => {
    const game = new Game('20261127', '100');
    game.learn('010');
    expect(game.found()).toBe('110'.padEnd(49, '0'));
  });
});
