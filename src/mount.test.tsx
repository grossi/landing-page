// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mountApp } from './mount';

const scene = vi.hoisted(() => ({
  play: vi.fn(),
  exit: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock('components/deepfield/createDeepField', () => ({
  createDeepField: () => scene,
}));
vi.mock('pages/Ephemeris', () => {
  throw new Error('connection lost');
});

const newContainer = (html = '') => {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.replaceChildren(container);
  return container;
};

/** Starts from an empty page, as on a URL without a prerendered file. */
const markupOf = async (path: string) => {
  window.history.pushState(null, '', path);
  const container = newContainer();
  await mountApp(container);
  // Importing a page for the first time can take seconds on a busy machine.
  await vi.waitFor(
    () => expect(container.querySelector('a')).not.toBeNull(),
    20_000
  );
  return container.innerHTML;
};

vi.setConfig({ testTimeout: 30_000 });
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.restoreAllMocks());

it.each(['/', '/blog', '/arcade', '/experience'])(
  'replaces %s without a blank moment',
  async (path) => {
    const html = await markupOf(path);
    const container = newContainer(html);
    const prerendered = container.firstChild;
    const texts: string[] = [];
    const observer = new MutationObserver(() =>
      texts.push(container.textContent ?? '')
    );
    const text = container.textContent;
    expect(text).not.toBe('');
    observer.observe(container, { childList: true, subtree: true });

    const mounted = mountApp(container);
    expect(container.firstChild).toBe(prerendered);
    await mounted;

    expect(container.firstChild).not.toBe(prerendered);
    expect(container.textContent).toBe(text);
    observer.disconnect();
    expect(new Set(texts)).toEqual(new Set(texts.length ? [text] : []));
  }
);

it('keeps the focus and presses buttons that were pressed too early', async () => {
  const container = newContainer(await markupOf('/'));
  const button = (label: string) =>
    [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(label)
    )!;
  const link = container.querySelector<HTMLElement>('a[href="/blog"]')!;
  link.focus();
  button('PLAY').dataset.pressed = '';

  await mountApp(container);

  expect(document.activeElement).toBe(
    container.querySelector('a[href="/blog"]')
  );
  expect(document.activeElement).not.toBe(link);
  expect(scene.play).toHaveBeenCalledOnce();
  expect(scene.exit).not.toHaveBeenCalled();
});

it.each(['/', '/blog'])('keeps the page when opening the index file for %s', async (route) => {
  const container = newContainer(await markupOf(route));
  container.dataset.route = route;
  const url = (route === '/' ? '' : route) + '/index.html?ref=test#section';
  window.history.replaceState(null, '', url);
  await mountApp(container);
  expect(window.location.pathname + window.location.search + window.location.hash).toBe(
    route + '?ref=test#section'
  );
  expect(container.querySelector('a')).not.toBeNull();
});

it('does not replay PLAY on a different page at the same element index', async () => {
  const container = newContainer(await markupOf('/'));
  container.dataset.route = '/';
  const play = [...container.querySelectorAll('button')].find(b => b.textContent?.includes('PLAY'))!;
  play.dataset.pressed = '';
  window.history.replaceState(null, '', '/arcade');
  const click = vi.spyOn(HTMLElement.prototype, 'click');
  await mountApp(container);
  expect(container.textContent).toContain('MONOSTACK');
  expect(click).not.toHaveBeenCalled();
});

it('keeps code blocks scrolled sideways', async () => {
  const container = newContainer(await markupOf('/blog'));
  const blocks = () => [...container.querySelectorAll('pre')];
  const [first, second] = blocks();
  second.scrollLeft = 60;

  await mountApp(container);

  expect(blocks()[1]).not.toBe(second);
  expect(blocks()[1].scrollLeft).toBe(60);
  expect(blocks()[0].scrollLeft).toBe(first.scrollLeft);
});

it('leaves timeline items in place when they are on screen and animates the rest', async () => {
  const opacities = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>('[id^="timeline-"]')].map(
      (item) => item.style.opacity
    );
  const html = await markupOf('/experience');
  const container = newContainer(html);
  expect(new Set(opacities(container))).toEqual(new Set(['0']));

  const second = container.querySelectorAll('[id^="timeline-"]')[1];
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const above =
        this === second ||
        !!(
          this.compareDocumentPosition(second) &
          Node.DOCUMENT_POSITION_FOLLOWING
        );
      return new DOMRect(0, above ? 0 : window.innerHeight, 100, 100);
    }
  );
  await mountApp(container);

  const [first, next, ...rest] = opacities(container);
  expect([first, next]).not.toContain('0');
  expect(new Set(rest)).toEqual(new Set(['0']));
});

it('keeps the static page when the chunk of the route cannot be loaded, and offers a reload', async () => {
  const reload = vi.spyOn(window.location, 'reload').mockReturnValue();
  window.history.pushState(null, '', '/ephemeris');
  const html = '<p>EPHEMERIS</p><button>menu</button>';
  const container = newContainer(html);
  const report = vi.spyOn(console, 'error').mockImplementation(() => {});
  await mountApp(container);
  expect(report).toHaveBeenCalled();
  expect(container.innerHTML.startsWith(html)).toBe(true);
  await vi.waitFor(() =>
    expect(container.querySelector('a')?.textContent).toBe('reload')
  );
  expect(container.textContent).toContain('Something went wrong');

  container.querySelector('p')!.click();
  expect(reload).not.toHaveBeenCalled();
  container.querySelector('button')!.click();
  expect(reload).toHaveBeenCalledOnce();
});
