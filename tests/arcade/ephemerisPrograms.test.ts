import { describe, expect, it } from 'vitest';
import { createChoice } from '../../public/arcade/ephemeris/choice.js';
import { createPrograms } from '../../public/arcade/ephemeris/programs.js';

/** A GPU that links at once and draws at once, and has made the names of its constants up. */
function machine() {
  const gl: any = new Proxy({}, { get: (o: any, name: string) => o[name] ?? (/^[A-Z_0-9]+$/.test(name) ? name : () => ({})) });
  gl.getExtension = () => ({ COMPLETION_STATUS_KHR: 'COMPLETION_STATUS_KHR' });
  gl.isContextLost = () => false;
  gl.getProgramParameter = (_: unknown, what: string) => (what === 'ACTIVE_UNIFORMS' ? 0 : true);
  gl.getSyncParameter = () => 'SIGNALED';
  const made: string[] = [], programs = createPrograms(gl, { prologue: () => '', units: {}, rehearse: (p: any) => made.push(p.key) }), choice = createChoice(programs);
  return { made, programs, choice };
}
/** Goes on until `done` says so, or nothing more is made. */
function until(m: ReturnType<typeof machine>, done: () => boolean, most = 4) {
  for (let i = 0, was = -1; !done() && i < 2000; i++) { m.programs.turn(most); if (i % 8 === 7) { if (m.made.length === was) return; was = m.made.length; } }
}

describe('the order in which EPHEMERIS makes its shaders', () => {
  it('begins a flight when every heavy one is there, and makes the light ones behind it', () => {
    const m = machine();
    expect(m.choice.fit()).toBe(false);
    until(m, () => m.choice.fit());
    const before = m.made.length;
    expect(m.choice.fit()).toBe(true);
    expect(m.programs.done).toBeLessThan(m.programs.of);
    // one at a time, and in the end all of them
    until(m, () => m.programs.done === m.programs.of, 1);
    expect(m.programs.done).toBe(m.programs.of);
    expect(m.made.length - before).toBeGreaterThan(30);
  });
  it('gives a flight that began by patience all the rest behind it, the heavy ones too, one at a time', () => {
    const m = machine(), heavy = ['groundNear:0', 'scenery:4', 'holeNear', 'groundNear:7'];
    // (as far as the first picture, and no farther: that is when a slow machine may begin)
    until(m, () => ['sky', 'ship', 'ground:0', 'ground:6'].every((key) => m.programs.get(key)));
    expect(m.choice.fit()).toBe(false);
    for (const key of heavy) expect(m.made).not.toContain(key);
    const before = m.made.length;
    for (let turns = 0, was = before; m.programs.done < m.programs.of && turns < 2000; turns++, was = m.made.length) {
      m.programs.turn(1);
      expect(m.made.length - was).toBeLessThanOrEqual(1);
    }
    for (const key of heavy) expect(m.made).toContain(key);
    expect(m.choice.fit()).toBe(true);
    expect(m.programs.done).toBe(m.programs.of);
  });
  it('makes first what the first picture needs, then the world that is nearest', () => {
    const m = machine();
    until(m, () => m.programs.done === m.programs.of);
    const at = (key: string) => { const i = m.made.indexOf(key); expect(i, key).toBeGreaterThanOrEqual(0); return i; };
    for (const first of ['sky', 'ship', 'ground:0', 'ground:6', 'air:3']) for (const later of ['groundNear:0', 'scenery:4', 'holeNear']) expect(at(first)).toBeLessThan(at(later));
    expect(at('groundNear:6')).toBeLessThan(at('groundNear:0'));
    expect(at('groundNear:0')).toBeLessThan(at('groundNear:7'));
  });
  it('waits for all of the world that a flight goes on at', () => {
    const m = machine();
    until(m, () => m.choice.fit());
    expect(m.choice.fit(2)).toBe(false);
    m.choice.hurry([2]);
    until(m, () => m.choice.fit(2));
    expect(m.choice.fit(2)).toBe(true);
    expect(m.programs.done).toBeLessThan(m.programs.of);
  });
  it('makes no flood where there is none', () => {
    expect(machine().programs.has('flood:7')).toBe(false);
  });
});
