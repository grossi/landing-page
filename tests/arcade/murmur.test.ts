import { expect, it } from 'vitest';
import { controls, fly, newFlight, radius } from '../../public/arcade/murmur/flight.js';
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
  const input = controls(
    host,
    f,
    view,
    () => true,
    () => {}
  );
  const send = (type: string, data: object = {}) => host.dispatchEvent(Object.assign(new Event(type), data));
  const touch = { pointerType: 'touch', pointerId: 4 };
  send('pointerdown', { ...touch, clientX: 217, clientY: 580 });
  expect(input.pointer).toEqual({ x: -1, y: 0 });
  send('pointermove', { ...touch, clientX: 300, clientY: 540 });
  expect(input.pointer.x).toBeGreaterThan(0);
  expect(input.pointer.y).toBeGreaterThan(0);
  send('pointercancel', touch);
  send('pointermove', { ...touch, clientX: 260, clientY: 600 });
  expect(input.pointerActive).toBe(false);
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
    game.run('({state, birds: flight.birds, next: flight.next, best, disposed: released.length})')
  ).toEqual({ state: 'playing', birds: 1, next: 0, best: 6, disposed: 0 });
  game.event('pagehide', { persisted: false });
  game.event('keydown', { code: 'Enter' });
  expect(game.scheduled).toBe(false);
  expect(game.run('resources.size === released.length && resources.size === new Set(released).size')).toBe(
    true
  );
});
