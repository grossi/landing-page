// @vitest-environment happy-dom
// The parts of EPHEMERIS's page that hold no picture: the hands, the shelf of
// flights that were left, and the workers that make the worlds.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFlights } from '../../public/arcade/ephemeris/flights.js';
import { createInput } from '../../public/arcade/ephemeris/input.js';
import { createShelf } from '../../public/arcade/ephemeris/shelf.js';
import { createSkins } from '../../public/arcade/ephemeris/skins.js';
import { store } from '../../public/arcade/ephemeris/store.js';

describe('the hands', () => {
  const pointer = (type: string, on: EventTarget, id = 1) =>
    on.dispatchEvent(
      Object.assign(new Event(type, { bubbles: true }), { pointerType: 'touch', pointerId: id, button: 0, clientX: 40, clientY: 40 })
    );
  const setUp = (spent: () => boolean) => {
    const area = document.body.appendChild(document.createElement('div'));
    const part = () => document.body.appendChild(document.createElement('div'));
    const command = vi.fn(() => true);
    const input = createInput(area, { burnZone: part(), slowZone: part(), indicator: part(), enabled: () => true, press: spent, command });
    return { area, input, command };
  };

  it('do not steer with the tap that went on with a flight, but with the next', () => {
    let title = true;
    const { area, input } = setUp(() => title);
    pointer('pointerdown', area);
    expect(input.held()).toBe(false);
    pointer('pointerup', window);
    expect(input.read()).toEqual(Array(11).fill(0));
    title = false;
    pointer('pointerdown', area);
    expect(input.held()).toBe(true);
    pointer('pointerup', window);
    expect(input.held()).toBe(false);
  });

  describe('of a thumb on the buttons', () => {
    // Burn is at 200 to 292 and Slow at 114 to 178: with the slop of both there are 2 px that are in reach of either
    const at = (left: number, top: number, wide: number) => ({ getBoundingClientRect: () => ({ left, top, right: left + wide, bottom: top + wide, width: wide }) });
    const thumbs = () => {
      const area = document.body.appendChild(document.createElement('div'));
      const input = createInput(area, { burnZone: at(200, 500, 92), slowZone: at(114, 514, 64), indicator: document.createElement('div'), enabled: () => true, press: () => false, command: () => false });
      const thumb = (type: string, id = 1, clientX = 0, clientY = 0) =>
        (type === 'pointerdown' ? area : window).dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerType: 'touch', pointerId: id, button: 0, clientX, clientY }));
      const held = () => { const [, , , , , x, , burn, slow] = input.read(); return { x, burn, slow }; };
      return { thumb, held };
    };

    it('presses the other one when it slides there, and back, and keeps what it holds beside them', () => {
      const { thumb, held } = thumbs();
      thumb('pointerdown', 1, 246, 546);
      expect(held()).toEqual({ x: 0, burn: 1, slow: 0 });
      thumb('pointermove', 1, 246, 300);
      expect(held()).toEqual({ x: 0, burn: 1, slow: 0 });
      thumb('pointermove', 1, 146, 546);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 1 });
      thumb('pointermove', 1, 20, 546);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 1 });
      thumb('pointermove', 1, 246, 546);
      expect(held()).toEqual({ x: 0, burn: 1, slow: 0 });
      thumb('pointerup', 1);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 0 });
    });

    it('presses the one whose middle is nearer where both are in reach', () => {
      const { thumb, held } = thumbs();
      thumb('pointerdown', 1, 189, 546);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 1 });
    });

    it('leaves the thumb on the stick alone, and a stick that crosses a button steers on', () => {
      const { thumb, held } = thumbs();
      thumb('pointerdown', 1, 60, 300);
      thumb('pointermove', 1, 88, 300);
      thumb('pointerdown', 2, 246, 546);
      thumb('pointermove', 2, 146, 546);
      expect(held()).toEqual({ x: 0.5, burn: 0, slow: 1 });
      thumb('pointerup', 2);
      expect(held()).toEqual({ x: 0.5, burn: 0, slow: 0 });
      thumb('pointermove', 1, 246, 546);
      expect(held()).toEqual({ x: 1, burn: 0, slow: 0 });
    });

    it('goes on as long as one of two thumbs is on it', () => {
      const { thumb, held } = thumbs();
      thumb('pointerdown', 1, 246, 546);
      thumb('pointerdown', 2, 146, 546);
      expect(held()).toEqual({ x: 0, burn: 1, slow: 1 });
      thumb('pointermove', 2, 246, 546);
      thumb('pointerup', 1);
      expect(held()).toEqual({ x: 0, burn: 1, slow: 0 });
      thumb('pointerup', 2);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 0 });
    });

    it.each(['blur', 'pointercancel', 'touchcancel'])('holds nothing after %s', (lost) => {
      const { thumb, held } = thumbs();
      thumb('pointerdown', 1, 246, 546);
      thumb('pointermove', 1, 146, 546);
      window.dispatchEvent(new Event(lost));
      expect(held()).toEqual({ x: 0, burn: 0, slow: 0 });
      thumb('pointermove', 1, 246, 546);
      expect(held()).toEqual({ x: 0, burn: 0, slow: 0 });
    });
  });

  it('burn with W, slow down with S, and steer with neither', () => {
    const { input, command } = setUp(() => false);
    command.mockReturnValue(false);
    const key = (type: string, code: string) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    const hands = (code: string) => {
      key('keydown', code);
      const [, , across, along, , , , burn, slow] = input.read();
      key('keyup', code);
      return { across, along, burn, slow };
    };
    expect(hands('KeyW')).toEqual({ across: 0, along: 0, burn: 1, slow: 0 });
    expect(hands('KeyS')).toEqual({ across: 0, along: 0, burn: 0, slow: 1 });
    expect(hands('ArrowDown')).toEqual({ across: 0, along: 1, burn: 0, slow: 0 });
  });

  it('tell how far the mouse has gone, once, and not for the way it was elsewhere', () => {
    const { area, input } = setUp(() => false);
    Object.defineProperty(area, 'clientHeight', { value: 100 });
    const mouse = (type: string, clientX = 0) =>
      (type === 'pointerleave' ? document.documentElement : window).dispatchEvent(Object.assign(new Event(type), { pointerType: 'mouse', buttons: 0, clientX, clientY: 0 }));
    const across = () => input.read()[9];
    mouse('pointermove', 10);
    mouse('pointermove', 40);
    expect([across(), across()]).toEqual([0.3, 0]);
    mouse('pointerleave');
    mouse('pointermove', 90);
    expect(across()).toBe(0);
    mouse('pointermove', 80);
    expect(across()).toBe(-0.1);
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

/** What the browser gives, but for each test its own, and with room for so many letters. */
const storage = (room = Infinity) => {
  const kept: Record<string, string> = {};
  return Object.defineProperties(kept, {
    getItem: { value: (key: string) => kept[key] ?? null },
    setItem: { value: (key: string, value: string) => {
      if (Object.keys(kept).reduce((sum, name) => sum + (name === key ? 0 : kept[name].length), value.length) > room) throw new Error('QuotaExceededError');
      kept[key] = value;
    } },
    removeItem: { value: (key: string) => { delete kept[key]; } },
  });
};

describe('the shelf', () => {
  const some = new Uint8Array([1, 2, 3]);

  it('gives a flight back as it was laid down', () => {
    const bytes = Uint8Array.from({ length: 20000 }, (_, i) => i * 7);
    const kept = storage();
    expect(createShelf(kept, '20261127').put(bytes, 5)).toBe(true);
    const shelf = createShelf(kept, '20261127'), [it] = shelf.offers();
    expect(it).toMatchObject({ world: 5, day: '20261127' });
    expect(shelf.bytes(it)).toEqual(bytes);
  });

  it.each([undefined, -1, 1.5, 9])('takes no world from what is not one: %j', (world) => {
    const kept = storage();
    createShelf(kept, '20261127').put(some, world);
    expect(createShelf(kept, '20261127').offers()[0].world).toBe(-1);
  });

  it('clears away junk, and all that the loop kept but the places', () => {
    const kept = storage();
    for (const key of ['log.20261127', 'charted', 'forgot', 'flight.20261127.loop', 'flight.20261120.drift', 'flight.20261119', 'places', 'volume']) kept.setItem(`ephemeris.${key}`, '{}');
    createShelf(kept, '20261127');
    expect(Object.keys(kept)).toEqual(['ephemeris.places', 'ephemeris.volume']);
  });

  it('offers the last flight of another day', () => {
    const kept = storage();
    vi.useFakeTimers();
    for (const day of ['20261125', '20261126', '20261124']) { createShelf(kept, day).put(some, -1); vi.advanceTimersByTime(1000); }
    vi.useRealTimers();
    const shelf = createShelf(kept, '20261127');
    expect(shelf.offers()[0].day).toBe('20261124');
  });

  it('lets a page replace only its own flight', () => {
    const kept = storage(), one = createShelf(kept, '20261127'), other = createShelf(kept, '20261127');
    const there = () => other.offers()[0]?.world;
    one.put(some, 1);
    // begun anew in the other page: the first does not write over it
    other.drop();
    expect(one.moved()).toBe(true);
    other.put(some, 2);
    expect([one.put(some, 1), there()]).toEqual([false, 2]);
    // gone on with in the first: now it is that one's
    one.take(one.offers()[0]);
    expect(one.put(some, 3)).toBe(true);
    expect([other.moved(), other.put(some, 4), there()]).toEqual([true, false, 3]);
    // given up there, it does not come back
    one.drop();
    expect([other.put(some, 4), there()]).toEqual([false, undefined]);
    // but a new flight of a page takes the place of any
    other.letGo();
    expect([other.put(some, 5), there()]).toEqual([true, 5]);
  });
});

describe('the flights that were left', () => {
  const today = '20261127', plain = (day: string) => `ephemeris.flight.${day}`;
  /** As a build lays one down: its first byte is the version, and the second is 0 where it is damaged. */
  const lay = (kept: Storage, key: string, at: number, bytes: number[]) => kept.setItem(key, JSON.stringify({ v: 2, id: `${at}`, at, world: -1, state: btoa(String.fromCharCode(...bytes)) }));
  /** A page of a build that knows the version 6, with nothing at hand. */
  const page = (kept: Storage, flying = () => false) => createFlights({ module: { knows: (_: unknown, b: Uint8Array) => b[0] === 6 && b[1] === 1, putDown: () => new Uint8Array([6, 1, 9]), takeUp: (_: unknown, b: Uint8Array) => b[2] !== 0 }, game: 0, shelf: createShelf(kept, today), flying, world: () => -1 });

  it('are not taken away by a page that does not know them', () => {
    const kept = storage();
    lay(kept, plain(today), 5, [7, 1, 1]);
    const older = page(kept);
    older.look();
    expect([older.left, kept.getItem(plain(today)) !== null]).toEqual([null, true]);
  });

  it('lie under a name that older builds do not look at, and no build touches one of a later format', () => {
    const kept = storage(), later = `${plain(today)}.7`;
    lay(kept, later, 9, [7, 1, 1]);
    createShelf(kept, today).put(new Uint8Array([6, 1, 1]), -1);
    const name = Object.keys(kept).find((key) => key !== later)!;
    // (what the shelf of every build before this one goes by)
    expect(/^ephemeris\.flight\.([^.]+)$/.test(name) || /^ephemeris\.(log\..+|atlas\..+|flight\..+\.(loop|drift)|charted|forgot)$/.test(name)).toBe(false);
    for (let day = 20; day < 32; day++) createShelf(kept, `202612${day}`).put(new Uint8Array([6, 1, 1]), -1);
    const one = page(kept);
    one.look();
    one.drop();
    expect(kept.getItem(later)).not.toBeNull();
  });

  it('have the format of the module in their name', () => {
    const src = readFileSync('games/ephemeris/src/keep.blood', 'utf8'), kept = storage();
    createShelf(kept, today).put(new Uint8Array([1]), -1);
    expect(Object.keys(kept)).toEqual([`${plain(today)}.${/^const KEEP_VERSION: u64 = (\d+)$/m.exec(src)![1]}`]);
    // (another number beside it is another format as well)
    expect(src.match(/^const KEEP_\w+: u64 = .*$/gm)).toEqual(['const KEEP_VERSION: u64 = 6', 'const KEEP_ONE: u64 = KEEP_VERSION + 100', 'const KEEP_MOON: u64 = KEEP_VERSION + 200']);
  });

  it('are gone on with from before they had one, and then there is that one only', () => {
    const kept = storage();
    lay(kept, plain(today), 5, [6, 1, 1]);
    let flies = false;
    const one = page(kept, () => flies);
    one.look();
    expect(one.takeUp(one.left!)).toBe(true);
    flies = true;
    expect([one.moved, one.keep(), one.moved, Object.keys(kept)]).toEqual([false, true, false, [`${plain(today)}.6`]]);
  });

  it('stay, if a page of a build from before that laid one down while this page flies', () => {
    const kept = storage(), now = Date.now();
    let flies = true;
    const one = page(kept, () => flies);
    expect(one.keep()).toBe(true);
    // the other page has begun one of its own there, and lays it down now and then
    lay(kept, plain(today), now + 60000, [6, 1, 2]);
    expect([one.moved, one.keep(), one.keep(), Object.keys(kept).length]).toEqual([false, true, true, 2]);
    flies = false;
    const next = page(kept);
    next.look();
    expect(next.left?.at).toBe(now + 60000);
    // and the other way round, when this page was the last to lay one down
    lay(kept, plain(today), now - 60000, [6, 1, 2]);
    next.look();
    expect(next.left?.at).toBeGreaterThanOrEqual(now);
  });

  it('are kept for eight days, and a day with two of them is one', () => {
    const kept = storage();
    for (let day = 20; day < 28; day++) lay(kept, `${plain(`202611${day}`)}.6`, day, [6, 1, 1]);
    lay(kept, plain(today), 40, [6, 1, 1]);
    createShelf(kept, today);
    expect(Object.keys(kept)).toHaveLength(9);
    lay(kept, plain('20261128'), 41, [6, 1, 1]);
    createShelf(kept, today);
    expect([Object.keys(kept).length, kept.getItem(`${plain('20261120')}.6`)]).toEqual([9, null]);
  });

  it('are replaced where they lie, if there is no room for two', () => {
    const kept = storage(120);
    lay(kept, plain(today), 5, [6, 1, 1]);
    let flies = false;
    const one = page(kept, () => flies);
    one.look();
    one.takeUp(one.left!);
    flies = true;
    const was = kept.getItem(plain(today));
    expect([one.keep(), one.moved, one.keep(), Object.keys(kept)]).toEqual([true, false, true, [plain(today)]]);
    expect(kept.getItem(plain(today))).not.toBe(was);
  });

  it('are found behind one that is whole and cannot be gone on with', () => {
    const kept = storage();
    lay(kept, `${plain(today)}.6`, 9, [6, 1, 0]);
    lay(kept, plain(today), 8, [6, 1, 1]);
    const one = page(kept);
    one.look();
    expect(one.takeUp(one.left!)).toBe(false);
    one.look();
    expect(one.left?.at).toBe(8);
  });

  it('are found behind a damaged one, of this day and of others', () => {
    const kept = storage();
    lay(kept, plain(today), 9, [6, 0, 1]);
    lay(kept, plain('20261126'), 8, [6, 0, 1]);
    lay(kept, plain('20261125'), 7, [6, 1, 1]);
    const one = page(kept);
    one.look();
    expect(one.left?.day).toBe('20261125');
  });
});

describe('the store', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('gives back what the browser would not write, and not what was there before', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'old', setItem: () => { throw new Error('QuotaExceededError'); } });
    store.set('ephemeris.test', 'new');
    expect(store.get('ephemeris.test')).toBe('new');
    vi.stubGlobal('localStorage', { getItem: () => 'old', setItem: () => {} });
    store.set('ephemeris.test', 'newer');
    expect(store.get('ephemeris.test')).toBe('old');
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
