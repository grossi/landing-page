import { describe, expect, it } from 'vitest';
import { mountGame } from './harness';

type Game = ReturnType<typeof mountGame>;
const FRAME = 1000 / 60;
const play = (game: Game) => game.event('keydown', { code: 'Space' });

/** Runs frames until the loop stops asking for more; fails if it never does. */
function settle(game: Game, step = FRAME) {
  let elapsed = 0;
  while (game.scheduled && (elapsed += step) < 20_000) game.advance(step);
  expect(game.scheduled).toBe(false);
}
const pose = (game: Game) => game.run<number[]>('[...camera.position.toArray(), ...camera.quaternion.toArray()]');

const endings: Record<string, string> = {
  asteroids: 'lives = 1; die();', city: 'gameOver();', drift: "gameOver('WRECKED');",
  horizon: 'gameOver();', tunnel: 'gameOver();',
};

describe.each(Object.keys(endings))('%s on a still screen', name => {
  it('stops drawing on the menu and after game over, on the picture it would have kept', () => {
    const game = mountGame(name);
    for (const ending of ['', endings[name]]) {
      if (ending) {
        play(game);
        for (let i = 0; i < 30; i++) game.advance(FRAME);
        expect(game.run('state')).toBe('play');
        game.run(ending);
        // A loop that was still playing draws the ending itself.
        expect(game.scheduled).toBe(true);
      }
      const before = game.run<number>('renders');
      settle(game);
      expect(game.run<number>('renders')).toBeGreaterThan(before);
      const still = pose(game);
      game.run('for (let i = 0; i < 600; i++) tick(1 / 60, performance.now());');
      pose(game).forEach((value, i) => expect(Math.abs(value - still[i])).toBeLessThan(1e-7));
    }
  });

  it('starts on the first press, with a normal first step and no lost input', () => {
    const game = mountGame(name);
    settle(game);
    game.run('let steps = []; const played = tick; tick = (dt, now) => { steps.push(dt); return played(dt, now); }; loop.dispose(); const loop2 = startLoop((dt, now) => tick(dt, now)); loop.wake = loop2.wake;');
    settle(game);
    game.run('steps.length = 0;');
    game.advance(60_000); // a minute on the menu
    play(game);
    expect(game.run('state')).toBe('play');
    expect(game.scheduled).toBe(true);
    game.advance(FRAME);
    expect(game.run('steps')).toEqual([expect.closeTo(1 / 60, 5)]);
  });

  it('finishes a camera move that a tab switch interrupted', () => {
    const settled = mountGame(name);
    settle(settled);
    const game = mountGame(name);
    game.advance(FRAME);
    game.visibility(true);
    game.advance(5000);
    game.visibility(false);
    game.advance(0); // the first frame back can carry the time of the switch itself
    settle(game);
    pose(game).forEach((value, i) => expect(Math.abs(value - pose(settled)[i])).toBeLessThan(1e-7));
  });

  it.each([30, 144, 240])('also comes to rest on a %i Hz screen', hertz => {
    settle(mountGame(name), 1000 / hertz);
  });

  it('keeps drawing for as long as the game is played', () => {
    const game = mountGame(name);
    play(game);
    for (let i = 0; i < 120 && game.run('state') === 'play'; i++) {
      game.advance(FRAME);
      expect(game.scheduled).toBe(true);
    }
  });
});

it.each(['resize', 'pageshow'])('redraws a still picture once on %s', event => {
  const game = mountGame('city');
  settle(game);
  const before = game.run<number>('renders');
  game.event(event);
  expect(game.scheduled).toBe(true);
  settle(game);
  expect(game.run<number>('renders')).toBeGreaterThan(before);
});

it('stays still while hidden and redraws when the tab comes back', () => {
  const game = mountGame('city');
  settle(game);
  game.visibility(true);
  game.run('loop.wake();');
  expect(game.scheduled).toBe(false);
  game.visibility(false);
  expect(game.scheduled).toBe(true);
});

it('stack stands still on its menu only; the tower keeps turning after game over', () => {
  const game = mountGame('stack');
  settle(game);
  play(game);
  game.run('gameOver();');
  for (let i = 0; i < 300; i++) game.advance(FRAME);
  expect(game.scheduled).toBe(true);
});

it.each(['meridian', 'murmur'])('%s has no still screen and never stops', name => {
  const game = mountGame(name);
  for (let i = 0; i < 300; i++) game.advance(FRAME);
  expect(game.scheduled).toBe(true);
});
