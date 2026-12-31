import { expect, it } from 'vitest';
import { capacity, controls, fly, goal, newFlight } from '../../public/arcade/murmur/flight.js';
import { gather, moveFlock } from '../../public/arcade/murmur/flock.js';
import { mountGame } from './harness';

function seededFlight() {
  let seed = 9;
  return newFlight(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
}

const glide = { keys: {}, pointerActive: false, pointer: { x: 0, y: 0 } };

it('rests on the title with reduced motion, then starts the flight on request', () => {
  const game = mountGame('murmur', true);
  game.advance(16);
  expect(game.run('renders')).toBeGreaterThan(0);
  expect(game.scheduled).toBe(false);
  game.advance(200);
  expect(game.run('time')).toBe(0);
  game.event('keydown', { code: 'Enter' });
  game.advance(16);
  expect(game.run('flight.time')).toBeGreaterThan(0);
  expect(game.scheduled).toBe(true);
  game.event('pagehide', { persisted: false });
});

it('keeps its title screen moving', () => {
  const game = mountGame('murmur');
  for (let i = 0; i < 300; i++) game.advance(1000 / 60);
  expect(game.scheduled).toBe(true);
  game.event('pagehide', { persisted: false });
});

it.each([20, 60, 120])(
  'gathers the first free bird in flight and pulls back gradually at %i Hz',
  (hz) => {
    const f = seededFlight();
    const first = f.schools[0].birds[0];
    const initial = f.span;
    expect(f.flock.members).toHaveLength(1);
    let joined = 0;
    for (let i = 0; i < hz * 1.3; i++) {
      const before = f.span;
      joined += fly(f, glide, 1 / hz);
      expect(f.span).toBeGreaterThanOrEqual(before);
      expect(f.span - before).toBeLessThan(0.4);
    }
    expect(f.flock.members[1]).toBe(first);
    expect(f.schools.every((g) => !g.birds.includes(first))).toBe(true);
    expect(f.flock.members).toHaveLength(1 + joined);
    expect(new Set(f.flock.members).size).toEqual(f.flock.members.length);
    expect(f.span).toBeGreaterThan(initial);
  }
);

it('a distant bird stays free until an outer member brushes it, then joins once at the contact point', () => {
  const f = seededFlight();
  const group = f.schools[0];
  const target = group.birds[0];
  group.x = 6.5;
  group.y = 0;
  group.speed = 0;
  moveFlock(f, 1 / 60);
  gather(f, 0, capacity);
  expect(group.birds).toContain(target);
  const position = [target.x, target.y, target.h];
  const companion = f.schools[1].birds.pop()!;
  f.flock.members.push(companion);
  companion.x = 6;
  companion.y = 0;
  moveFlock(f, 1 / 60);
  gather(f, 0, capacity);
  expect(f.flock.members[2]).toBe(target);
  expect([target.x, target.y, target.h]).toEqual(position);
  expect(f.schools).not.toContain(group);
  for (let i = 0; i < 10; i++) fly(f, glide, 1 / 60);
  expect(f.flock.members.filter((b) => b === target)).toHaveLength(1);
  expect(target.x).toBeLessThan(position[0]);
});

it('grows by steering into visible groups and can turn back through the same water', () => {
  const f = seededFlight();
  const input = { ...glide, pointerActive: true };
  const atLaunch = f.span;
  for (let i = 0; i < 180; i++) {
    const [nearest] = f.schools.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
    input.pointer = nearest;
    fly(f, input, 1 / 30);
  }
  expect(f.flock.members.length).toBeGreaterThan(6);
  expect(f.span).toBeGreaterThan(atLaunch * 1.5);
  const count = f.flock.members.length;
  for (const [x, y] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    input.pointer = { x, y };
    const before = f.x * x + f.y * y;
    for (let i = 0; i < 40; i++) fly(f, input, 1 / 30);
    expect(f.x * x + f.y * y).toBeGreaterThan(before);
    expect(f.dx * x + f.dy * y).toBeGreaterThan(0.99);
    expect(f.flock.members.length).toBeGreaterThanOrEqual(count);
  }
});

it('does not let visual roll or a frame rate change turn the compass', () => {
  const a = seededFlight(),
    b = seededFlight();
  const right = { ...glide, keys: { ArrowRight: true } };
  b.bank = -0.92;
  for (let i = 0; i < 20; i++) fly(a, right, 0.05);
  for (let i = 0; i < 60; i++) fly(b, right, 1 / 60);
  expect(a.x).toBeGreaterThan(7);
  expect(a.y).toBeGreaterThan(0);
  expect(a.x).toBeCloseTo(b.x, 5);
  expect(a.y).toBeCloseTo(b.y, 5);
  expect(a.dx).toBeCloseTo(1, 4);
});

it('steers from a thumb anywhere, ignores other pointers and hands control back to the keyboard', () => {
  const host = Object.assign(new EventTarget(), { innerWidth: 390 });
  const view = { canvas: host, center: 450, foreshortening: 0.5 };
  const input = controls(
    host,
    view,
    () => true,
    () => {}
  );
  const send = (type: string, data: object = {}) =>
    host.dispatchEvent(Object.assign(new Event(type), data));
  const touch = { pointerType: 'touch', pointerId: 4 };
  send('pointerdown', { ...touch, clientX: 200, clientY: 711 });
  expect(input.pointerActive).toBe(false);
  send('pointermove', { ...touch, clientX: 320, clientY: 711 });
  expect(input.pointer.x).toBeGreaterThan(0);
  send('pointerup', { ...touch, pointerId: 5 });
  expect(input.pointerDown).toBe(true);
  send('pointermove', { ...touch, clientX: 262, clientY: 701 });
  expect(input.pointer.x).toBeLessThan(0);
  expect(input.pointer.y).toBeGreaterThan(0);
  send('pointercancel', touch);
  send('pointermove', { ...touch, clientX: 50, clientY: 500 });
  expect(input.pointerActive).toBe(false);
  const flick = seededFlight();
  send('pointerdown', { ...touch, clientX: 200, clientY: 700 });
  send('pointermove', { ...touch, clientX: 240, clientY: 700 });
  send('pointercancel', { ...touch, pointerId: 5, isPrimary: false });
  send('pointerup', touch);
  fly(flick, input, 0.05);
  expect(flick.x).toBeGreaterThan(0);
  send('pointermove', { pointerType: 'mouse', clientX: 245, clientY: 425 });
  expect(input.pointer).toEqual({ x: 50, y: 50 });
  send('keydown', { code: 'KeyA' });
  send('keyup', { code: 'KeyA' });
  expect(input.pointerActive).toBe(false);
  const f = seededFlight();
  fly(f, input, 0.05);
  expect(f.x).toBeLessThan(0);
  input.dispose();
  send('keydown', { code: 'KeyW' });
  expect(input.keys.KeyW).toBeFalsy();
});

// Stage a near-complete formation for the last pickup. Both the transfer and
// subsequent movement run through the normal simulation, with no time skips.
function beforeMilestone(f: ReturnType<typeof newFlight>, threshold: number) {
  const template = f.flock.members[0];
  while (f.flock.members.length < threshold - 1) {
    const i = f.flock.members.length;
    f.flock.members.push({ ...template, x: (i % 60) * 2, y: -Math.floor(i / 60) * 2 });
  }
  f.schools.length = 1;
  f.schools[0].y = 0;
}

it.each([goal, capacity])('stays steerable past the %i bird milestone', (threshold) => {
  const f = seededFlight();
  beforeMilestone(f, threshold);
  fly(f, glide, 1 / 60);
  expect(f.flock.members).toHaveLength(threshold);
  const time = f.thousandAt;
  expect(time).toBeGreaterThan(0);
  expect(Boolean(f.fullAt)).toBe(threshold === capacity);
  for (let i = 0; i < 5; i++) fly(f, { ...glide, keys: { ArrowRight: true } }, 1 / 60);
  expect(f.x).toBeGreaterThan(0);
  expect(f.thousandAt).toBe(time);
  expect(f.flock.members.length).toBeLessThanOrEqual(capacity);
});

it('keeps separate personal bests, freezes the final split, and starts a fresh flock on replay', () => {
  const game = mountGame('murmur');
  game.run(`
    const scores = new Map();
    localStorage.setItem = (key, value) => scores.set(key, Number(value));
  `);
  game.event('keydown', { code: 'Enter' });
  const reach = (n: number, seconds: number) => {
    const f = game.run('flight');
    beforeMilestone(f, n);
    f.time = seconds;
    game.advance(20);
    expect(game.run('el("count").textContent')).toBe(n.toLocaleString('en-US'));
  };
  reach(goal, 51);
  expect(game.run('el("caption").textContent')).toContain('New best');
  game.run('pause(); click({target:{closest:()=>({id:"retry"})}})');
  reach(goal, 56);
  expect(game.run('el("caption").textContent')).toContain('Best 0:51.');
  game.run('reset(); flight.thousandAt = 56');
  reach(capacity, 93);
  const finish = game.run('el("clock").textContent');
  expect(game.run('el("again").hidden')).toBe(true);
  expect(game.run('[...scores.values()].map(Math.floor)')).toEqual([51, 93]);
  game.run('flight.time += 4');
  game.advance(20);
  expect(game.run('el("clock").textContent')).toEqual(finish);
  expect(game.run('el("again").hidden')).toBe(false);
  game.run('click({target:{closest:()=>({id:"again"})}})');
  game.advance(16);
  expect(game.run('[flight.flock.members.length,el("again").hidden]')).toEqual([1, true]);
  game.event('pagehide', { persisted: false });
});

it('keeps the flock across WebGL loss, waits for resume, and drops context listeners on exit', () => {
  const game = mountGame('murmur');
  const canvas = game.run<EventTarget>('canvas');
  game.event('keydown', { code: 'Enter' });
  for (let i = 0; i < 24; i++) game.advance(50);
  const count = game.run('flight.flock.members.length');
  expect(count).toBeGreaterThan(1);
  game.run("let releases=0; bay.texture.addEventListener('dispose',()=>releases++)");
  const lost = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(lost);
  expect(lost.defaultPrevented).toBe(true);
  expect(game.run('[state, releases]')).toEqual(['paused', 1]);
  game.event('keydown', { code: 'Enter' });
  expect(game.scheduled).toBe(false);
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(game.scheduled).toBe(false);
  game.event('keydown', { code: 'Enter' });
  game.advance(16);
  expect(game.run('[state,flight.flock.members.length]')).toEqual(['playing', count]);
  game.event('pagehide', { persisted: false });
  canvas.dispatchEvent(new Event('webglcontextlost'));
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  expect(game.run('releases')).toBe(2);
  expect(game.scheduled).toBe(false);
});

it('pulls the actual camera back, pauses on blur, starts over, and releases all owned resources once', () => {
  const game = mountGame('murmur');
  const distance = () =>
    game.run('Math.hypot(camera.position.z, camera.position.y-flight.altitude)');
  const near = distance();
  game.event('keydown', { code: 'Enter' });
  for (let i = 0; i < 40; i++) game.advance(50);
  expect(game.run('flight.flock.members.length')).toBeGreaterThan(1);
  expect(distance()).toBeGreaterThan(near);
  game.event('keydown', { code: 'KeyD' });
  game.event('blur');
  expect(game.scheduled).toBe(false);
  const time = game.run('flight.time');
  game.event('keydown', { code: 'ArrowUp' });
  expect(game.run('input.keys.ArrowUp')).toBeFalsy();
  game.advance(5000);
  expect(game.run('flight.time')).toBe(time);
  game.event('keydown', { code: 'Escape' });
  game.advance(16);
  expect(game.run('flight.x')).toBe(0);
  game.visibility(true);
  game.visibility(false);
  expect(game.scheduled).toBe(false);
  game.run(`
    const resources = new Set([bay.texture]);
    scene.traverse(({geometry,material}) => {
      if (geometry) resources.add(geometry);
      if (material) resources.add(material);
    });
    const released = [];
    for(const resource of resources) resource.addEventListener('dispose',()=>released.push(resource));
    click({target:{closest:()=>({id:'retry'})}});
  `);
  game.advance(16);
  expect(game.run('[state, flight.flock.members.length, released.length]')).toEqual([
    'playing',
    1,
    0,
  ]);
  expect(distance()).toBeCloseTo(near);
  game.event('pagehide', { persisted: false });
  game.event('keydown', { code: 'Enter' });
  expect(game.scheduled).toBe(false);
  expect(
    game.run('resources.size === released.length && resources.size === new Set(released).size')
  ).toBe(true);
});
