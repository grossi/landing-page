// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { projects } from 'data/projects';
import { camera, reducedMotion } from 'components/world/camera';

let root: Root;
let host: HTMLElement;

beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  // happy-dom has no images, canvas or layout.
  HTMLImageElement.prototype.decode = async () => {};
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  for (const spring of Object.values(camera)) spring.set(0);
});

const settle = (ms = 0) =>
  act(() => new Promise((done) => setTimeout(done, ms)));

async function open(path: string, reduced = true) {
  history.replaceState({}, '', path);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
    844
  );
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390);
  Object.defineProperty(reducedMotion, 'matches', {
    configurable: true,
    value: reduced,
  });
  await act(async () => root.render(<App />));
  return { view: host.querySelector<HTMLElement>('.journey')! };
}

async function wheel(
  target: Element,
  deltaY: number,
  time: number,
  other: WheelEventInit = {}
) {
  const event = new WheelEvent('wheel', {
    deltaY,
    bubbles: true,
    cancelable: true,
    ...other,
  });
  // This version of happy-dom's WheelEvent does not inherit mouse modifiers.
  Object.defineProperties(event, {
    timeStamp: { value: time },
    ctrlKey: { value: other.ctrlKey },
  });
  await act(async () => {
    target.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

async function key(key: string) {
  await act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key, cancelable: true })
    );
  });
}

describe('the journey between the pond and projects', () => {
  it.each([false, true])(
    'a wheel notch turns one page in either direction, reduced motion %s',
    async (reduced) => {
      const { view } = await open('/', reduced);
      expect(host.querySelector('h1')?.textContent).toBe('Gabriel Rossi');
      expect(host.querySelector('main p')?.textContent).toBe(
        'Software Engineer & Game Developer'
      );
      expect(host.querySelector('.film-strip, video, main button')).toBeNull();
      await wheel(view, 100, 1000);
      expect(location.pathname).toBe('/projects');
      expect(camera.lift.target).toBe(1);
      // With reduced motion the camera is there at once. Otherwise it sets off.
      expect(camera.lift.value === 1).toBe(reduced);
      expect(host.querySelector('article h1')?.textContent).toBe(
        'Hopping Home'
      );
      await wheel(view, -100, 2100);
      expect(location.pathname).toBe('/');
      expect(camera.lift.target).toBe(0);
      if (reduced) expect(host.querySelector('.cinema')).toBeNull();
    }
  );

  it('answers a notch the other way while the camera is still moving', async () => {
    const { view } = await open('/', false);
    await wheel(view, 100, 1000);
    await settle(60);
    expect(camera.lift.value).toBeGreaterThan(0);
    await wheel(view, -100, 1090);
    expect(location.pathname).toBe('/');
    expect(camera.lift.target).toBe(0);
  });

  it('accumulates a trackpad gesture and ignores its momentum, including a rebound', async () => {
    const { view } = await open('/');
    const push = vi.spyOn(history, 'pushState');
    await wheel(view, 3, 1000);
    expect(location.pathname).toBe('/');
    for (const [i, delta] of [7, 15, 11, 8, 5, 1, -3, -13, -5].entries()) {
      await wheel(view, delta, 1020 + i * 39);
    }
    expect(location.pathname).toBe('/projects');
    expect(push).toHaveBeenCalledTimes(1);
    await wheel(view, -1, 2000, { deltaMode: 1 });
    expect(location.pathname).toBe('/');
  });

  it('leaves pinch zoom, horizontal scrolling, open menus and long project details alone', async () => {
    const { view } = await open('/projects');
    expect(await wheel(view, -100, 50, { ctrlKey: true })).toBe(false);
    const page = host.querySelector<HTMLElement>('.cinema')!;
    Object.defineProperties(page, {
      clientHeight: { value: 844 },
      scrollHeight: { value: 990 },
    });
    page.scrollTop = 72;
    expect(await wheel(page, -72, 520)).toBe(false);
    page.scrollTop = 0;
    await wheel(page, -38, 550);
    expect(location.pathname).toBe('/projects');
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.open-menu')!.click()
    );
    const menu = host.querySelector('dialog[open]')!;
    expect(await wheel(menu, -100, 1100)).toBe(false);
    expect(location.pathname).toBe('/projects');
  });

  it('uses one mounted view for a link, keyboard navigation and history', async () => {
    const { view } = await open('/');
    await act(async () =>
      host.querySelector<HTMLAnchorElement>('nav a[href="/projects"]')!.click()
    );
    expect(location.pathname).toBe('/projects');
    expect(view.isConnected).toBe(true);
    await key('PageUp');
    expect(location.pathname).toBe('/');
    await key('PageDown');
    expect(location.pathname).toBe('/projects');
    await act(async () => {
      history.replaceState({}, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(camera.lift.target).toBe(0);
    expect(host.querySelector('h1')?.textContent).toBe('Gabriel Rossi');
  });
});

describe('Cinema', () => {
  it.each(['/projects', '/arcade'])(
    'opens the reel on %s with the same header',
    async (path) => {
      await open(path);
      expect(
        host
          .querySelector('.nav-top [aria-current="page"]')
          ?.getAttribute('href')
      ).toBe('/projects');
      expect(host.querySelector('header > a img')?.getAttribute('src')).toBe(
        '/star.svg'
      );
      expect(host.querySelector('video')).toBeNull();
      expect(
        [...host.querySelectorAll('.film-strip button')].map((b) =>
          b.getAttribute('aria-label')
        )
      ).toEqual(projects.map((p) => p.name));
      for (const project of projects) {
        const card = host.querySelector<HTMLButtonElement>(
          '[data-project="' + project.slug + '"]'
        )!;
        await act(async () => card.click());
        expect(card.getAttribute('aria-pressed')).toBe('true');
        expect(location.hash).toBe('#' + project.slug);
        const article = host.querySelector('article:not([inert])')!;
        expect(article.querySelector('h1')?.textContent).toBe(project.name);
        expect(article.querySelector('p')?.textContent).toBe(project.line);
        expect(article.querySelector('p') === null).toBe(!project.line);
        expect(article.textContent).not.toMatch(/featured (game|demo|site)/i);
        expect(article.querySelectorAll('a')).toHaveLength(1);
        const link = article.querySelector('a')!;
        expect(link.getAttribute('href')).toBe(project.link.href);
        expect(link.target === '_blank').toBe(
          project.link.href.startsWith('https://')
        );
        expect(Boolean(article.querySelector('.watch'))).toBe(!!project.clip);
        const scene = host.querySelector(
          '.frame:not([aria-hidden="true"]) [role="img"]'
        )!;
        expect(scene.getAttribute('aria-label')).toBe(project.scene.alt);
        expect(scene.querySelectorAll('img')).toHaveLength(
          project.scene.layers.length
        );
      }
    }
  );

  it.each([
    ['#arcade', 'EPHEMERIS'],
    ['#%66rostwake', 'Frostwake'],
    ['#star-survival', 'Star Survival'],
    ['#isuzu-portfolio', 'isuZu portfolio'],
    ['#%not-valid', 'Hopping Home'],
  ])('opens the linked project or group %s', async (hash, title) => {
    await open('/projects' + hash);
    expect(host.querySelector('article:not([inert]) h1')?.textContent).toBe(
      title
    );
  });

  it('steps through the reel with keys, wraps, and keeps the back stack clean', async () => {
    await open('/projects');
    const push = vi.spyOn(history, 'pushState');
    await key('ArrowLeft');
    expect(location.hash).toBe('#hopping-home-maker');
    await key('ArrowRight');
    expect(location.hash).toBe('#hopping-home');
    expect(push).not.toHaveBeenCalled();
  });

  it('counts every step, however fast they come', async () => {
    await open('/projects', false);
    await act(async () => {
      for (let i = 0; i < 5; i++) {
        window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true })
        );
      }
    });
    expect(location.hash).toBe('#murmur');
  });

  it('only mounts an active clip after a request, and leaves movie controls alone', async () => {
    await open('/projects#star-survival');
    expect(host.querySelector('video')).toBeNull();
    await act(async () =>
      host.querySelector<HTMLButtonElement>('.watch')!.click()
    );
    const video = host.querySelector('video')!;
    expect(video.getAttribute('src')).toMatch(/star-play.*mp4/);
    await key('ArrowLeft');
    expect(location.hash).toBe('#star-survival');
    await act(async () =>
      host.querySelector<HTMLButtonElement>('dialog[open] button')!.click()
    );
    expect(video.isConnected).toBe(false);
  });
});
