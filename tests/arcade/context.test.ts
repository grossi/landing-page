// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { createInput, startLoop } from '../../public/arcade/shared/runtime.js';

it('redraws a parked game when its canvas regains the WebGL context', () => {
  const canvas = document.body.appendChild(document.createElement('canvas'));
  vi.useFakeTimers();
  const tick = vi.fn(() => false);
  const loop = startLoop(tick);
  try {
    vi.advanceTimersByTime(64);
    expect(tick).toHaveBeenCalledTimes(1);

    // The browser dispatches this on the canvas and it does not bubble.
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    vi.advanceTimersByTime(64);
    expect(tick).toHaveBeenCalledTimes(2);
  } finally {
    loop.dispose();
    vi.useRealTimers();
    canvas.remove();
  }
});

it('goes on with a normal step after it stood still or the browser put the page away', () => {
  vi.useFakeTimers();
  const steps: number[] = [];
  let still = false;
  const loop = startLoop((dt: number) => { steps.push(dt); return !still; });
  const quiet = () => { steps.length = 0; vi.advanceTimersByTime(60_000); expect(steps).toEqual([]); };
  const goesOn = () => {
    vi.advanceTimersByTime(64);
    expect(steps.length).toBeGreaterThan(1);
    expect(Math.max(...steps)).toBeLessThan(0.02);
  };
  try {
    goesOn();
    still = true;
    vi.advanceTimersByTime(64);
    quiet();
    still = false;
    loop.wake();
    goesOn();
    window.dispatchEvent(new Event('pagehide'));
    quiet();
    window.dispatchEvent(new Event('pageshow'));
    goesOn();
  } finally {
    loop.dispose();
    vi.useRealTimers();
  }
});

it('hears a press once however long it is held, and lets go of held keys when the page loses them', () => {
  const onPress = vi.fn();
  const input = createInput({ onPress });
  const key = (repeat = false) => window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'ArrowLeft', repeat }));
  key(); key(true); key(true);
  expect(onPress).toHaveBeenCalledTimes(1);
  for (const lost of ['blur', 'pointercancel', 'touchcancel']) {
    key(true);
    expect(input.keys).toEqual({ ArrowLeft: true });
    window.dispatchEvent(new Event(lost));
    expect(input.keys).toEqual({ ArrowLeft: false });
  }
  input.dispose();
  key();
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(input.keys).toEqual({ ArrowLeft: false });
});
