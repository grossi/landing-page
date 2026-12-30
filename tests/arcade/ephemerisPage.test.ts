// @vitest-environment happy-dom
// The parts of EPHEMERIS's page that hold no picture: the hands, the shelf of
// flights that were left, and the workers that make the worlds.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInput } from '../../public/arcade/ephemeris/input.js';
import { createShelf } from '../../public/arcade/ephemeris/shelf.js';
import { createSkins } from '../../public/arcade/ephemeris/skins.js';

describe('the hands', () => {
  const pointer = (type: string, on: EventTarget, id = 1) =>
    on.dispatchEvent(
      Object.assign(new Event(type, { bubbles: true }), { pointerType: 'touch', pointerId: id, button: 0, clientX: 40, clientY: 40 })
    );
  const setUp = (spent: () => boolean) => {
    const area = document.body.appendChild(document.createElement('div'));
    const part = () => document.body.appendChild(document.createElement('div'));
    const command = vi.fn(() => true);
    const input = createInput(area, { burnZone: part(), indicator: part(), enabled: () => true, press: spent, command });
    return { area, input, command };
  };

  it('do not steer with the tap that went on with a flight, but with the next', () => {
    let title = true;
    const { area, input } = setUp(() => title);
    pointer('pointerdown', area);
    expect(input.held()).toBe(false);
    pointer('pointerup', window);
    expect(input.read()).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    title = false;
    pointer('pointerdown', area);
    expect(input.held()).toBe(true);
    pointer('pointerup', window);
    expect(input.held()).toBe(false);
  });

  it('leave the shortcuts of the browser alone', () => {
    const { command } = setUp(() => false);
    const key = (init: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true, cancelable: true, ...init });
      document.body.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect([key({ ctrlKey: true }), key({ metaKey: true })]).toEqual([false, false]);
    expect(command).not.toHaveBeenCalled();
    expect(key({})).toBe(true);
    expect(command).toHaveBeenCalledWith('KeyR');
  });
});

describe('the shelf', () => {
  /** What the browser gives, but for each test its own. */
  const storage = () => {
    const kept: Record<string, string> = {};
    return Object.defineProperties(kept, {
      getItem: { value: (key: string) => kept[key] ?? null },
      setItem: { value: (key: string, value: string) => { kept[key] = value; } },
      removeItem: { value: (key: string) => { delete kept[key]; } },
    });
  };
  const says = { place: 'over Redwater', loop_name: 'LOOP 2', clock: '3:10', logged: 1, run: false, world: 5 };

  it('gives a flight back as it was laid down', () => {
    const bytes = Uint8Array.from({ length: 20000 }, (_, i) => i * 7);
    const kept = storage();
    expect(createShelf(kept, '20261127').put('loop', bytes, says)).toBe(true);
    const shelf = createShelf(kept, '20261127'), it = shelf.get('loop');
    expect(it).toMatchObject({ says, day: '20261127', mode: 'loop' });
    expect(shelf.bytes(it)).toEqual(bytes);
  });

  it.each([undefined, {}, { ...says, loop_name: undefined }])('lets go of one that does not say what it is: %j', (left) => {
    const kept = storage();
    createShelf(kept, '20261127').put('loop', new Uint8Array([1, 2, 3]), left);
    expect(createShelf(kept, '20261127').get('loop')).toBeNull();
    expect(Object.keys(kept)).toEqual([]);
  });
});

describe('the workers', () => {
  const made: FakeWorker[] = [];
  class FakeWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    sent: Record<string, unknown>[] = [];
    gone = false;
    constructor() { made.push(this); }
    postMessage(message: Record<string, unknown>) { this.sent.push(message); }
    terminate() { this.gone = true; }
  }
  const module = { the: 'module' }, failed = vi.fn();
  const start = () =>
    createSkins({ module, failed, planets: () => [], small: false, flying: () => false, renderer: () => ({ open: true }) });
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', FakeWorker);
    vi.stubGlobal('navigator', { hardwareConcurrency: 1 });
    made.length = 0;
    failed.mockClear();
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('get the module of the page, and what one failed at is made by the next', () => {
    const skins = start(), done = vi.fn();
    expect(made.map((w) => w.sent)).toEqual([[{ module }]]);
    skins.kit(3, 2, done);
    made[0].onmessage!({ data: {} });
    expect(made[0].sent[1]).toEqual({ kit: [3, 2] });
    made[0].onerror!();
    vi.runAllTimers();
    expect([made.length, made[0].gone]).toEqual([2, true]);
    made[1].onmessage!({ data: {} });
    expect(made[1].sent).toEqual([{ module }, { kit: [3, 2] }]);
    made[1].onmessage!({ data: { meshes: ['a tree'] } });
    expect(done).toHaveBeenCalledExactlyOnceWith(['a tree']);
    expect(failed).not.toHaveBeenCalled();
  });

  it('are given up after a few, and the page is told', () => {
    start();
    for (let i = 0; i < 50 && !failed.mock.calls.length; i++) { made.at(-1)!.onerror!(); vi.runAllTimers(); }
    expect(failed).toHaveBeenCalledOnce();
    expect(made.length).toBeLessThan(10);
  });
});
