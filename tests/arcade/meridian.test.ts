import { expect, it, vi } from 'vitest';
import * as T from '../../public/arcade/vendor/three.module.min.js';
import { newFlight, fly, steering, autopilot, floorAt, span } from '../../public/arcade/meridian/flight.js';
import { createView } from '../../public/arcade/meridian/view.js';

const coast = () => ({ x: 0, y: 0 });

it('keeps short taps small and brakes promptly after a committed turn', () => {
  for (const [hold, min, max] of [
    [0.1, 0.3, 0.8],
    [0.3, 2.5, 4.5],
    [1, 20, 24],
  ]) {
    const s = newFlight();
    const input = steering();
    input.key('KeyD', true);
    fly(s, hold, input.read);
    const atRelease = s.x;
    input.key('KeyD', false);
    fly(s, 0.6, input.read);
    expect(s.x).toBeGreaterThan(min);
    expect(s.x).toBeLessThan(max);
    expect(s.x - atRelease).toBeLessThan(2);
    expect(s.vx).toBeCloseTo(0);
  }
});

it('lets a thumb rest and correct gently, and lets keys take over a drag', () => {
  const input = steering();
  input.pointer(0.04, -0.03);
  expect(input.read(0.01).x).toBe(0);
  input.pointer(0.5, 0);
  expect(input.read(0.01).x).toBeLessThan(0.4);
  input.pointer(1, 0);
  expect(input.read(0.01).x).toBe(1);
  input.key('KeyA', true);
  expect(input.read(0.02).x).toBeLessThan(0);
  input.reset();
  expect(input.read(0.01)).toEqual(coast());
});

it('leaves time to steer to each gate, including at the speed cap', () => {
  for (const seed of [4, 13, 23, 54]) {
    const s = newFlight(seed);
    const input = steering();
    // Aim only at the next ring, reassessing every 250 ms with digital keys.
    for (let j = 0; j < 560 && !s.end; j++) {
      const target = s.gates.find((g) => g.i === s.next)!;
      const dx = target.x - s.x,
        dy = target.h - s.h;
      input.key('ArrowLeft', dx < -3);
      input.key('ArrowRight', dx > 3);
      input.key('ArrowUp', dy > 2);
      input.key('ArrowDown', dy < -2);
      fly(s, 0.25, input.read);
    }
    expect(s.end).toBe('');
    expect(s.d).toBeGreaterThan(8 * span);
    expect(s.passed).toBe(s.next);
  }
});

it('pays triple for skimming, breaks a chain on a miss, and ends an idle flight', () => {
  const high = newFlight(),
    low = newFlight();
  low.h = 4;
  fly(high, 1, coast);
  fly(low, 1, coast);
  expect(low.score).toBeCloseTo(high.score * 3);
  fly(high, 1, coast);
  expect(high.chain).toBe(1);
  fly(high, 5, coast);
  expect(high.chain).toBe(0);
  expect(high.charge).toBe(2);
  fly(high, 30, coast);
  expect(high.end).toBe('Signal lost');
  const final = high.score;
  fly(high, 1, coast);
  expect(high.score).toBe(final);
});

it('recharges a lost cell with five consecutive gates', () => {
  const s = newFlight();
  s.h = 25;
  fly(s, 2, coast);
  expect(s.charge).toBe(2);
  fly(s, 12, autopilot);
  expect(s.chain).toBe(5);
  expect(s.charge).toBe(3);
});

it('detects both an impact and a single close pass within a long frame', () => {
  function approach(x: number) {
    const s = newFlight();
    s.blocks = [{ x, d: 9, w: 4, depth: 2, h: 14, base: 0 }];
    const notify = vi.fn();
    fly(s, 0.25, coast, notify);
    return { s, notify };
  }
  expect(approach(0).s.end).toBe('Impact');
  const { s, notify } = approach(4);
  expect(s.end).toBe('');
  expect(notify).toHaveBeenCalledExactlyOnceWith('Close pass', 350);
  expect(approach(9).notify).not.toHaveBeenCalled();
});

it('streams the actual floor, reuses buffers between rows and releases shared GPU objects once', () => {
  const renderer = { render: vi.fn(), dispose: vi.fn(), setPixelRatio: vi.fn(), setSize: vi.fn() };
  const view = createView(renderer);
  const resources = new Map<any, number>();
  const register = (r: any) => {
    if (!r || resources.has(r)) return;
    resources.set(r, 0);
    r.addEventListener('dispose', () => resources.set(r, resources.get(r)! + 1));
  };
  view.scene.traverse((o) => {
    register(o.geometry);
    register(o.material);
    if (o.isInstancedMesh) register(o);
    register(o.material?.uniforms?.field?.value);
  });
  const terrain = view.scene.children.find((m) => m.geometry?.attributes.surface)!;
  const positions = terrain.geometry.attributes.position;
  const s = newFlight();
  view.draw(s, 0, true);
  const version = positions.version;
  s.d = 1;
  view.draw(s, 1, false);
  expect(positions.version).toBe(version);
  for (const d of [6, 3200, 4350, 4700, 0]) {
    s.d = d;
    view.draw(s, 2, false);
    expect(terrain.geometry.attributes.position).toBe(positions);
    let error = 0;
    for (let i = 0; i < positions.count; i++) {
      if (Math.abs(positions.getX(i)) > 44) continue;
      error = Math.max(error, Math.abs(positions.getY(i) - floorAt(-positions.getZ(i))));
    }
    expect(error).toBeLessThan(1e-5);
    const first = terrain.geometry.index.getX(terrain.geometry.drawRange.start);
    expect(positions.getZ(first) + terrain.position.z).toBeCloseTo(50 + (d % 5));
  }
  expect([...resources.values()].every((n) => n === 0)).toBe(true);
  view.dispose();
  expect(resources.size).toBeGreaterThan(10);
  expect([...resources.values()].every((n) => n === 1)).toBe(true);
  expect(renderer.dispose).toHaveBeenCalledTimes(1);
});

it('keeps the ship in frame through full banks on desktop and in portrait', () => {
  const view = createView({ render() {}, setPixelRatio() {}, setSize() {}, dispose() {} });
  const ship = view.scene.children.find((o) => o.isGroup)!;
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [360, 900],
  ]) {
    view.resize(w, h, 1);
    const s = newFlight();
    for (const dir of [1, -1, 1]) {
      fly(s, 0.6, () => ({ x: dir, y: 0 }));
      view.draw(s, s.time, false);
      view.camera.updateMatrixWorld();
      ship.updateMatrixWorld();
      const hull = ship.children[0].geometry.attributes.position;
      let limit = 0;
      for (let i = 0; i < hull.count; i++) {
        const v = new T.Vector3()
          .fromBufferAttribute(hull, i)
          .applyMatrix4(ship.matrixWorld)
          .project(view.camera);
        limit = Math.max(limit, Math.abs(v.x), Math.abs(v.y));
      }
      expect(limit).toBeLessThan(0.95);
      expect(view.camera.rotation.z).toBe(0);
    }
  }
  view.dispose();
});
