// @vitest-environment happy-dom
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import Home from './Home';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function mount(reduced = false) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const motion = Object.assign(new EventTarget(), { matches: reduced });
  vi.stubGlobal('matchMedia', () => motion);

  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (frame: number) =>
    frames.delete(frame)
  );
  let intersect: (visible: boolean) => void;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(
        callback: (
          entries: Pick<IntersectionObserverEntry, 'isIntersecting'>[]
        ) => void
      ) {
        intersect = (isIntersecting) => callback([{ isIntersecting }]);
      }
      observe() {}
      disconnect() {}
    }
  );

  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private resize: () => void) {}
      observe(target: HTMLCanvasElement) {
        Object.defineProperties(target, {
          clientWidth: { value: 900 },
          clientHeight: { value: 650 },
        });
        this.resize();
      }
      disconnect() {}
    }
  );

  const drawImage = vi.fn();
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    scale: noop,
    translate: noop,
    rotate: noop,
    save: noop,
    restore: noop,
    fillRect: noop,
    clearRect: noop,
    fill: noop,
    beginPath: noop,
    arc: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    ellipse: noop,
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    drawImage,
  } as unknown as CanvasRenderingContext2D);

  const root = createRoot(
    document.body.appendChild(document.createElement('div'))
  );
  act(() =>
    root.render(
      <StrictMode>
        <MemoryRouter>
          <Home />
        </MemoryRouter>
      </StrictMode>
    )
  );
  const canvas = document.querySelector('canvas')!;
  return {
    frames,
    motion,
    canvas,
    intersect: (visible: boolean) => intersect(visible),
    click(label: string) {
      const target = Array.from(document.querySelectorAll('button')).find(
        (button) =>
          (button.getAttribute('aria-label') || button.textContent) === label
      );
      expect(target, label).toBeDefined();
      act(() => target!.click());
    },
    drawFrame() {
      const [[key, callback]] = frames;
      frames.delete(key);
      drawImage.mockClear();
      callback(performance.now() + 16);
      return drawImage.mock.calls.length;
    },
    unmount: () => act(() => root.unmount()),
  };
}

it('opens at the introduction when following the home link from a long page', () => {
  const root = createRoot(
    document.body.appendChild(document.createElement('div'))
  );
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const scroll = vi.spyOn(window, 'scrollTo');
  act(() =>
    root.render(
      <MemoryRouter initialEntries={['/blog']}>
        <Routes>
          <Route path="/blog" element={<Link to="/">Home</Link>} />
          <Route path="/" element={<Home />} />
        </Routes>
      </MemoryRouter>
    )
  );
  act(() => document.querySelector('a')!.click());
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  act(() => root.unmount());
});

it('lets visitors browse paintings with reduced motion and opt in to lanterns', () => {
  const home = mount(true);
  home.intersect(true);
  expect(home.frames.size).toBe(0);
  home.click('Previous scene');
  expect(document.querySelector('[aria-live]')?.textContent).toBe('Ember Keep');
  home.click('Next scene');
  expect(document.querySelector('[aria-live]')?.textContent).toBe(
    'Sky Citadel'
  );
  expect(home.frames.size).toBe(0);

  home.click('Play animation');
  const ambient = home.drawFrame();
  home.click('Release a lantern');
  expect(home.drawFrame()).toBeGreaterThan(ambient);
  home.click('Pause animation');
  expect(home.frames.size).toBe(0);
  home.intersect(false);
  home.intersect(true);
  expect(home.frames.size).toBe(0);
  home.unmount();
});

it('suspends offscreen, on hidden tabs and on a new motion preference, then cleans up', () => {
  const home = mount();
  home.intersect(true);
  expect(home.frames.size).toBe(1);
  const ambient = home.drawFrame();
  home.intersect(false);
  expect(home.frames.size).toBe(0);
  home.canvas.click();
  home.intersect(true);
  expect(home.drawFrame()).toBe(ambient);

  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(home.frames.size).toBe(0);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(home.frames.size).toBe(1);

  home.motion.matches = true;
  act(() => {
    home.motion.dispatchEvent(new Event('change'));
  });
  expect(home.frames.size).toBe(0);
  home.click('Play animation');
  expect(home.frames.size).toBe(1);
  home.unmount();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(home.frames.size).toBe(0);
  expect(document.querySelector('canvas')).toBeNull();
});
