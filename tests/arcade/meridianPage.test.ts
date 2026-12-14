// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { mount } from '../../public/arcade/meridian/main.js';

vi.mock('../../public/arcade/vendor/three.module.min.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  WebGLRenderer: class {
    setPixelRatio() {}
    setSize() {}
    render(scene: any, camera: any) {
      scene.updateMatrixWorld();
      camera.updateMatrixWorld();
    }
    dispose = vi.fn();
  },
}));

const html = readFileSync('public/arcade/meridian/index.html', 'utf8');
const el = (id: string) => document.getElementById(id)!;
let game: ReturnType<typeof mount>;
afterEach(() => {
  game?.dispose();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function start() {
  document.body.innerHTML = html.slice(html.indexOf('<canvas'), html.indexOf('<script'));
  const storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: any) => storage.set(key, String(value)),
  });
  let now = 0,
    id = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frames.set(++id, cb);
    return id;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((i) => {
    frames.delete(i);
  });
  const canvas = el('world') as HTMLCanvasElement;
  canvas.getContext = vi.fn(() => ({})) as any;
  canvas.setPointerCapture = vi.fn();
  canvas.hasPointerCapture = () => true;
  canvas.releasePointerCapture = vi.fn();
  function event(target: EventTarget, e: Event) {
    Object.defineProperty(e, 'timeStamp', { value: now });
    target.dispatchEvent(e);
  }
  game = mount()!;
  el('launch').click();
  return {
    frames,
    view: game.view,
    advance(ms: number, paint = true) {
      now += ms;
      if (!paint) return;
      const current = [...frames.values()];
      frames.clear();
      current.forEach((cb) => cb(now));
    },
    key(type: string, code: string) {
      event(window, new KeyboardEvent(type, { code }));
    },
    pointer(type: string, x: number, y: number) {
      event(
        canvas,
        new PointerEvent(type, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y, button: 0 })
      );
    },
    hidden(value: boolean) {
      Object.defineProperty(document, 'hidden', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

it('counts a tap entirely between frames, then lets go', () => {
  const page = start();
  page.key('keydown', 'ArrowRight');
  page.advance(60, false);
  page.key('keyup', 'ArrowRight');
  for (let i = 0; i < 10; i++) page.advance(50);
  const x = page.view.camera.position.x;
  expect(x).toBeGreaterThan(0.12);
  expect(x).toBeLessThan(0.45);
  page.advance(50);
  expect(page.view.camera.position.x).toBeCloseTo(x, 2);
});

it('cancels drag, pauses on blur or hiding and tears down both input and RAF', () => {
  const page = start();
  page.pointer('pointerdown', 160, 640);
  page.pointer('pointermove', 200, 555);
  expect(el('stick').hidden).toBe(false);
  page.advance(100);
  page.pointer('pointercancel', 200, 555);
  expect(el('stick').hidden).toBe(true);
  page.key('keydown', 'KeyA');
  window.dispatchEvent(new Event('blur'));
  expect(document.body.dataset.mode).toBe('paused');
  expect(page.frames.size).toBe(0);
  const before = el('score').textContent;
  page.advance(60000);
  page.key('keydown', 'KeyP');
  expect(el('score').textContent).toBe(before);
  page.advance(16);
  expect(page.frames.size).toBe(1);
  page.hidden(true);
  page.hidden(false);
  expect(page.frames.size).toBe(0);
  page.key('keydown', 'KeyP');
  expect(page.frames.size).toBe(1);
  game!.dispose();
  page.key('keydown', 'KeyP');
  page.pointer('pointerdown', 100, 350);
  el('launch').click();
  page.hidden(true);
  page.hidden(false);
  expect(page.frames.size).toBe(0);
  expect(el('stick').hidden).toBe(true);
  expect(page.view.renderer.dispose).toHaveBeenCalledOnce();
});

it('keeps a pause through a page cache restore and does not revive a discarded page', () => {
  const page = start();
  window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  expect(page.frames.size).toBe(0);
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  expect(document.body.dataset.mode).toBe('paused');
  el('launch').click();
  expect(page.frames.size).toBe(1);
  window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false }));
  expect(page.frames.size).toBe(0);
  expect(page.view.renderer.dispose).toHaveBeenCalledOnce();
});

it('ends a missed run, saves best and resets the score on a deliberate retry', () => {
  const page = start();
  for (let i = 0; i < 180; i++) page.advance(100);
  expect(document.body.dataset.mode).toBe('over');
  expect(page.frames.size).toBe(0);
  expect(Number(localStorage.getItem('meridian.best'))).toBeGreaterThan(0);
  el('launch').click();
  expect(document.body.dataset.mode).toBe('play');
  expect(el('score').textContent).toBe('0');
  expect(page.frames.size).toBe(1);
});
