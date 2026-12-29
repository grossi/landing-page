// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { paintPond } from './paint';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function pond(reduced = false, frameMs?: number) {
  vi.useFakeTimers();
  if (frameMs) {
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('requestAnimationFrame', (paint: FrameRequestCallback) =>
      window.setTimeout(() => paint(performance.now()), frameMs)
    );
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));
  }
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, {
    clientWidth: { value: 390 },
    clientHeight: { value: 844 },
  });
  const images = [new Image(), new Image()];
  for (const image of images) Object.defineProperty(image, 'naturalWidth', { value: 570 });
  // Keep the real animation clock, steering of each koi, and event handlers.
  // Only the canvas commands and viewport reports need a browser surface.
  const drawImage = vi.fn(),
    clearRect = vi.fn(),
    ellipse = vi.fn();
  const noop = () => {};
  const ctx = {
    drawImage,
    clearRect,
    ellipse,
    createRadialGradient: () => ({ addColorStop: noop }),
    save: noop,
    restore: noop,
    beginPath: noop,
    fillRect: noop,
    fill: noop,
    stroke: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    getTransform: () => ({ a: 1, e: 0, f: 0 }),
    setTransform: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
  };
  Object.defineProperty(canvas, 'getContext', { value: () => ctx });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const matches = vi.spyOn(motion, 'matches', 'get').mockReturnValue(reduced);
  vi.spyOn(window, 'matchMedia').mockReturnValue(motion);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  let visibility!: (entries: { isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof visibility) {
        visibility = callback;
      }
      observe() {}
      disconnect = disconnect;
    }
  );
  const dispose = paintPond(canvas, images);
  return {
    canvas,
    images,
    dispose,
    drawImage,
    clearRect,
    ellipse,
    disconnect,
    visible: (value: boolean) => visibility([{ isIntersecting: value }]),
    hidden(value: boolean) {
      hidden.mockReturnValue(value);
      document.dispatchEvent(new Event('visibilitychange'));
    },
    reduce(value: boolean) {
      matches.mockReturnValue(value);
      motion.dispatchEvent(new Event('change'));
    },
  };
}

it('paints both koi with reduced motion and responds to changing the OS preference', () => {
  const view = pond(true);
  expect(new Set(view.drawImage.mock.calls.map((call) => call[0]))).toEqual(new Set(view.images));
  view.clearRect.mockClear();
  vi.advanceTimersByTime(200);
  expect(view.clearRect).not.toHaveBeenCalled();
  view.reduce(false);
  view.clearRect.mockClear();
  vi.advanceTimersByTime(200);
  expect(view.clearRect.mock.calls.length).toBeGreaterThan(1);
  view.reduce(true);
  view.clearRect.mockClear();
  vi.advanceTimersByTime(200);
  expect(view.clearRect).not.toHaveBeenCalled();
  view.dispose();
});

it('keeps sharp stills and lowers the canvas cost only after sustained slow frames', () => {
  const view = pond(false, 65);
  vi.advanceTimersByTime(225);
  expect(view.canvas.width).toBe(780);
  vi.advanceTimersByTime(1000);
  expect(view.canvas.width).toBeLessThan(780);
  expect(view.canvas.width).toBeGreaterThanOrEqual(390);
  view.reduce(true);
  expect(view.canvas.width).toBe(780);
  view.dispose();
});

it('draws a ripple at a primary touch, then lets it fade', () => {
  const view = pond();
  const touch = new PointerEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
  Object.defineProperties(touch, { offsetX: { value: 202 }, offsetY: { value: 345 } });
  view.canvas.dispatchEvent(touch);
  const touched = () => view.ellipse.mock.calls.some(([x, y]) => x === 202 && y === 345);
  vi.advanceTimersByTime(100);
  expect(touched()).toBe(true);
  vi.advanceTimersByTime(2100);
  view.ellipse.mockClear();
  vi.advanceTimersByTime(150);
  expect(touched()).toBe(false);
  view.dispose();
});

it('stops drawing offscreen, in a hidden tab, and after leaving the pond', () => {
  const view = pond();
  view.visible(false);
  view.hidden(true);
  view.visible(true);
  view.clearRect.mockClear();
  vi.advanceTimersByTime(200);
  expect(view.clearRect).not.toHaveBeenCalled();
  view.hidden(false);
  view.clearRect.mockClear();
  vi.advanceTimersByTime(200);
  expect(view.clearRect).toHaveBeenCalled();
  view.dispose();
  expect(view.disconnect).toHaveBeenCalledOnce();
  view.clearRect.mockClear();
  view.images[0].dispatchEvent(new Event('load'));
  view.reduce(false);
  view.hidden(false);
  vi.advanceTimersByTime(200);
  expect(view.clearRect).not.toHaveBeenCalled();
});
