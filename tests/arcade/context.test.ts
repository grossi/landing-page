// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { startLoop } from '../../public/arcade/shared/runtime.js';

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
