import { expect, it, vi } from 'vitest';
import {
  controls,
  dash,
  dashWindow,
  fly,
  newFlight,
  radius,
  routes,
} from '../../public/arcade/murmur/flight.js';
import { soundscape } from '../../public/arcade/murmur/sound.js';
import { mountGame } from './harness';

it.each([20, 60, 120])('can center every ring by following the visible target at %i Hz', (hz) => {
  const flight = newFlight();
  const input = { keys: {}, pointerActive: true, pointer: { x: 0, y: 0 } };
  const rewards: number[] = [];
  for (let frame = 0; frame < hz * 60 && flight.next < 24; frame++) {
    const target = flight.gates[flight.next];
    input.pointer.x = target.x;
    input.pointer.y = target.y;
    fly(flight, input, 1 / hz, (_, n) => rewards.push(n));
  }
  expect(rewards).toEqual(Array(24).fill(5));
  expect(flight).toMatchObject({ birds: 121, hits: 24, perfect: 24 });
});

it.each([
  [-1, 3],
  [1, 0],
])('scores once at the crossing as the bird moves from side %i of the rim', (side, expected) => {
  const f = newFlight();
  f.x = radius + side * 0.01;
  f.vx = -side * 8;
  f.distance = f.gates[0].distance - 0.002;
  const rewards: number[] = [];
  const input = { keys: {}, pointerActive: false, pointer: { x: 0, y: 0 } };
  for (let i = 0; i < 2; i++) fly(f, input, 0.05, (_, n) => rewards.push(n));
  expect(Math.sign(f.x - radius)).toEqual(-side);
  expect(rewards).toEqual([expected]);
  expect(f.birds).toBe(1 + expected);
});

it('keeps the thumb offset, releases a canceled gesture, and switches between mouse and keys', () => {
  const host = Object.assign(new EventTarget(), { innerWidth: 400 });
  const view = { canvas: host, center: 450, pixels: 40, pixelsX: 20, pixelsY: 32 };
  const f = newFlight();
  f.x = -1;
  const onDash = vi.fn();
  const input = controls(
    host,
    f,
    view,
    () => true,
    () => {},
    onDash
  );
  const send = (type: string, data: object = {}) => host.dispatchEvent(Object.assign(new Event(type), data));
  const touch = { pointerType: 'touch', pointerId: 4 };
  send('pointerdown', { ...touch, clientX: 217, clientY: 580 });
  expect(input.pointer).toEqual({ x: -1, y: 0 });
  send('pointermove', { ...touch, clientX: 300, clientY: 540 });
  expect(input.pointer.x).toBeGreaterThan(0);
  expect(input.pointer.y).toBeGreaterThan(0);
  send('pointercancel', touch);
  send('pointerup', touch);
  expect(onDash).not.toHaveBeenCalled();
  send('pointermove', { ...touch, clientX: 260, clientY: 600 });
  expect(input.pointerActive).toBe(false);
  send('pointerdown', { ...touch, clientX: 210, clientY: 530 });
  send('pointerup', touch);
  send('lostpointercapture', touch);
  expect(onDash).toHaveBeenCalledTimes(1);
  send('pointermove', { pointerType: 'mouse', clientX: 160, clientY: 450 });
  expect(input.pointer).toEqual({ x: -2, y: 0 });
  send('keydown', { code: 'ArrowRight' });
  expect(input.pointerActive).toBe(false);
  fly(f, input, 0.05, () => {});
  expect(f.x).toBeGreaterThan(-1);
  expect(f.bank).toBeLessThan(0);
  expect(f.y).toBe(0);
  input.dispose();
});

it('rewards three timed dashes, consumes an early attempt and breaks the chain', () => {
  const f = newFlight();
  const input = { keys: {}, pointerActive: true, pointer: { x: 0, y: 0 } };
  const rewards: number[] = [];
  for (let i = 0; i < 600 && f.next < 5; i++) {
    const gate = f.gates[f.next];
    input.pointer = gate;
    const timing = dashWindow(f);
    if ((f.next === 3 && timing === 'early') || timing === 'blue') {
      expect(dash(f)).toBe(timing);
      expect(dash(f)).toBeNull();
    }
    fly(f, input, 1 / 30, (_, reward) => rewards.push(reward));
  }
  expect(rewards).toEqual([7, 7, 10, 5, 7]);
  expect(f).toMatchObject({ longest: 3, streak: 1, hits: 5 });
});

it.each([0, 1, 2])('the visible timing cue is sufficient to clear flight %i at 20 Hz', (route) => {
  const f = newFlight(route);
  const input = { keys: {}, pointerActive: true, pointer: { x: 0, y: 0 } };
  for (let frame = 0; frame < 1200 && f.next < 24; frame++) {
    const gate = f.gates[f.next];
    if (!gate.dash) input.pointer = { x: gate.x, y: gate.y };
    // Aim through the flash and release after a short reaction delay.
    if (dashWindow(f) === 'blue') {
      gate.cue ??= frame;
      if (frame - gate.cue === 7) dash(f);
    }
    fly(f, input, 0.05, () => {});
  }
  expect(f.next).toBe(24);
  expect(f.birds).toBeGreaterThanOrEqual(routes[route].goal);
});

it('keeps music available without Web Audio and retries a blocked first gesture', async () => {
  const music = {
    currentTime: 0,
    paused: true,
    play: vi.fn(async () => {
      music.paused = false;
    }),
    pause() {
      music.paused = true;
    },
  };
  music.play.mockRejectedValueOnce(new Error('gesture required'));
  const sound = soundscape({}, music);
  sound.wake();
  await Promise.resolve();
  expect(music.paused).toBe(true);
  sound.unlock();
  expect(music.paused).toBe(false);
  music.currentTime = 6;
  sound.toggle();
  sound.unlock();
  expect(music.paused).toBe(true);
  sound.toggle();
  sound.wake();
  expect(music.paused).toBe(false);
  expect(music.currentTime).toBe(6);
  sound.rest();
  expect(music.paused).toBe(true);
  sound.dispose();
  expect(music.currentTime).toBe(0);
});

it('opens the next flight once, stays replayable and keeps progress if storage is blocked', () => {
  const game = mountGame('murmur');
  game.run("localStorage.setItem = () => { throw Error('blocked') }");
  game.event('keydown', { code: 'Enter' });
  const finish = (birds: number) => {
    game.run(`flight.birds = ${birds}; flight.next = rings; flight.distance = flight.gates.at(-1).distance;`);
    for (let i = 0; i < 65; i++) game.advance(50);
    expect(game.run('state')).toBe('finished');
    game.event('keydown', { code: 'Enter' });
    return game.run('[flight.route, flight.birds, unlocked()]');
  };
  expect(finish(89)).toEqual([0, 1, 0]);
  expect(finish(90)).toEqual([1, 1, 1]);
  expect(finish(135)).toEqual([2, 1, 2]);
  expect(finish(180)).toEqual([2, 1, 2]);
  game.run('reset(0)');
  expect(finish(120)).toEqual([0, 1, 2]);
});

it('pauses on blur and hiding, restarts cleanly, and disposes each owned resource once', () => {
  const game = mountGame('murmur');
  game.event('keydown', { code: 'Enter' });
  for (let i = 0; i < 44; i++) game.advance(50);
  expect(game.run('flight.birds')).toBe(6);
  game.event('keydown', { code: 'KeyD' });
  game.event('blur');
  expect(game.scheduled).toBe(false);
  game.event('keydown', { code: 'ArrowUp' });
  expect(game.run('input.keys.ArrowUp')).toBeFalsy();
  game.event('keydown', { code: 'Escape' });
  game.advance(16);
  expect(game.run('flight.x')).toBe(0);
  game.visibility(true);
  game.visibility(false);
  expect(game.scheduled).toBe(false);
  game.event('keydown', { code: 'Space' });
  game.run(`
    const resources = new Set([bay.texture]);
    scene.traverse(({ geometry, material }) => {
      if (geometry) resources.add(geometry);
      if (material) resources.add(material);
    });
    const released = [];
    for (const resource of resources) resource.addEventListener('dispose', () => released.push(resource));
    flight.next = rings;
    flight.distance = flight.gates.at(-1).distance;
  `);
  for (let i = 0; i < 40; i++) game.advance(50);
  expect(game.run('state')).toBe('finished');
  expect(game.scheduled).toBe(false);
  game.event('keydown', { code: 'Enter' });
  game.advance(16);
  expect(
    game.run('({state, birds: flight.birds, next: flight.next, best:best[0], disposed: released.length})')
  ).toEqual({ state: 'playing', birds: 1, next: 0, best: 6, disposed: 0 });
  game.event('pagehide', { persisted: false });
  game.event('keydown', { code: 'Enter' });
  expect(game.scheduled).toBe(false);
  expect(game.run('resources.size === released.length && resources.size === new Set(released).size')).toBe(
    true
  );
});
