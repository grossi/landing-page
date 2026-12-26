// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PageLink from 'components/layout/PageLink';
import {
  pageLoaders,
  preloadLightPagesWhenIdle,
  preloadPage,
} from 'pages/loaders';

type Path = keyof typeof pageLoaders;
const paths = Object.keys(pageLoaders) as Path[];
const original = { ...pageLoaders };
let loaded: string[];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('requestIdleCallback', undefined);
  delete (window as Partial<Window>).requestIdleCallback; // Safari's case: falls back to a timer
  loaded = [];
  for (const path of paths) {
    (pageLoaders as Record<string, () => Promise<unknown>>)[path] = () => {
      loaded.push(path);
      return Promise.resolve({});
    };
  }
});
afterEach(() => {
  Object.assign(pageLoaders, original);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const connect = (connection: object) =>
  vi.stubGlobal('navigator', { connection });
const settle = () => {
  window.dispatchEvent(new Event('load'));
  vi.advanceTimersByTime(5000);
};

it('loads the small text pages when idle, and never three.js', () => {
  preloadLightPagesWhenIdle();
  expect(loaded).toEqual([]); // not while the current page may still be loading
  settle();
  expect(loaded.sort()).toEqual(['/arcade', '/blog']);
});

it.each([
  { saveData: true },
  { effectiveType: '2g' },
  { effectiveType: 'slow-2g' },
])('leaves the connection alone for %o', (connection) => {
  connect(connection);
  preloadPage('/ephemeris');
  preloadLightPagesWhenIdle();
  settle();
  expect(loaded).toEqual([]);
});

it('checks the connection again when the idle callback runs', () => {
  connect({ effectiveType: '4g' });
  preloadLightPagesWhenIdle();
  connect({ effectiveType: '2g' });
  settle();
  expect(loaded).toEqual([]);
});

it('loads nothing once the app is gone', () => {
  preloadLightPagesWhenIdle()();
  settle();
  expect(loaded).toEqual([]);
});

it('swallows a failed early load and ignores links that are not pages', async () => {
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  (pageLoaders as Record<string, () => Promise<unknown>>)['/blog'] = () =>
    Promise.reject(new Error('offline'));
  preloadPage('/blog');
  preloadPage('/experience');
  vi.useRealTimers();
  await new Promise((resolve) => setTimeout(resolve, 5));
  process.off('unhandledRejection', unhandled);
  expect(unhandled).not.toHaveBeenCalled();
});

it.each([
  ['hover', () => new MouseEvent('pointerover', { bubbles: true })],
  ['touch', () => new Event('touchstart', { bubbles: true })],
  ['keyboard focus', () => new FocusEvent('focusin', { bubbles: true })],
])('starts loading a linked page on %s', (_, event) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter>
        <PageLink to="/ephemeris">go</PageLink>
      </MemoryRouter>
    )
  );
  expect(loaded).toEqual([]);
  connect({ saveData: true });
  act(() => {
    host.querySelector('a')!.dispatchEvent(event());
  });
  expect(loaded).toEqual([]);
  connect({ saveData: false });
  act(() => {
    host.querySelector('a')!.dispatchEvent(event());
  });
  expect(loaded).toEqual(['/ephemeris']);
  act(() => root.unmount());
});

it('opens the page from the server when its early load failed, but only on a plain click', async () => {
  vi.useRealTimers();
  const assign = vi.spyOn(window.location, 'assign').mockReturnValue();
  (pageLoaders as Record<string, () => Promise<unknown>>)['/arcade'] = () =>
    Promise.reject(new Error('offline'));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter>
        <PageLink to="/arcade">go</PageLink>
      </MemoryRouter>
    )
  );
  const link = host.querySelector('a')!;
  const click = (init = {}) =>
    act(() => {
      link.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
      );
    });

  click();
  expect(assign).not.toHaveBeenCalled(); // nothing failed yet: the app handles it
  preloadPage('/arcade');
  await new Promise((resolve) => setTimeout(resolve, 5));
  click({ ctrlKey: true });
  expect(assign).not.toHaveBeenCalled();
  click();
  expect(assign).toHaveBeenCalledExactlyOnceWith('/arcade');
  act(() => root.unmount());
});
