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
    game.start(0);
    const before = game.debug();
    for (let i = 0; i < 120; i++) game.frame(1 / 60, 0, 0, true);
    const after = game.debug();
    expect(after.speed).toBeGreaterThan(before.speed);
    expect(after.timeLeft).toBeCloseTo(before.timeLeft - 2, 1);
  });

  it('goes on with a log of the game it replaced', () => {
    const log = '{"logged":["bell","relay"],"loops":3,"best":0}';
    expect(new Game('20261127', log).text(2).log).toMatchObject({ logged: ['bell', 'relay'], loops: 3 });
    expect(new Game('20261127', '{broken').text(2).log).toMatchObject({ logged: [], loops: 0 });
  });

  it('takes in what another page has found, and loses nothing of its own', () => {
    const game = new Game('20261127', '{"logged":["relay"],"loops":2,"best":0}', '100');
    game.learn('{"logged":["bell"],"loops":1,"best":0}', '010');
    expect(game.text(3)).toMatchObject({ logged: ['relay', 'bell'], loops: 2 });
    expect(game.text(2).worlds[0].found.slice(0, 3)).toEqual([true, true, false]);
  });
});
