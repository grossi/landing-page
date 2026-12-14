// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChakraProvider } from '@chakra-ui/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import theme from '../../theme';

import { projectGroups, projects } from 'data/projects';

let root: Root | undefined;
let host: HTMLElement | undefined;

// happy-dom has no layout, so the scroll is observed, not performed.
const scrollIntoView = vi.fn();

beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = scrollIntoView;
  // Load the page's lazy chunk up front, so a render never waits on the import.
  await import('pages/Arcade');
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  scrollIntoView.mockClear();
  vi.restoreAllMocks();
});

/** Mounts the whole app on a fresh navigation to `path`, as a deep link would. */
async function openApp(path: string): Promise<HTMLElement> {
  window.history.replaceState({}, '', path);
  host = document.createElement('div');
  document.body.appendChild(host);
  const mounted = createRoot(host);
  root = mounted;
  await act(async () => {
    mounted.render(
      <ChakraProvider value={theme}>
        <App />
      </ChakraProvider>,
    );
  });
  // The page is lazy: let it replace the Suspense fallback. The chunk is already
  // loaded, so this normally takes one pass; the bound only stops a broken render.
  for (let i = 0; i < 500 && !host.querySelector('h1'); i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  }
  return host;
}

const row = (page: HTMLElement, slug: string): HTMLElement => {
  const found = page.querySelector<HTMLElement>(`[data-project="${slug}"]`);
  if (!found) throw new Error(`no row for "${slug}"`);
  return found;
};

const unmount = () => {
  act(() => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
};

describe('the projects page', () => {
  it('renders every entry on /projects and on the old /arcade address', async () => {
    for (const path of ['/projects', '/arcade']) {
      const page = await openApp(path);
      expect(page.querySelector('h1')?.textContent, path).toBe('Projects');
      expect(
        [...page.querySelectorAll('[data-project]')].map((el) => el.getAttribute('data-project')),
        path,
      ).toEqual(projects.map((project) => project.slug));
      // Two addresses, one page: both name /projects as the canonical one.
      const canonical = [...document.querySelectorAll('link[rel="canonical"]')];
      expect(canonical.map((link) => link.getAttribute('href')), path).toEqual(['https://grossi.tech/projects']);
      unmount();
    }
  });

  it('points the PROJECTS nav entry at /projects and marks it current on both addresses', async () => {
    for (const path of ['/projects', '/arcade', '/arcade/']) {
      const page = await openApp(path);
      const nav = [...page.querySelectorAll<HTMLAnchorElement>('a')].filter((a) => a.textContent === 'PROJECTS');
      expect(nav.length, path).toBeGreaterThan(0);
      for (const a of nav) {
        expect(a.getAttribute('href'), path).toBe('/projects');
        expect(a.getAttribute('aria-current'), path).toBe('page');
      }
      unmount();
    }
  });

  it('shows each group as a section with its entries in order', async () => {
    const page = await openApp('/projects');
    const sections = [...page.querySelectorAll('section')];
    expect(sections.map((section) => section.id)).toEqual(projectGroups.map((group) => group.id));
    projectGroups.forEach((group, index) => {
      expect(sections[index].querySelector('h2')?.textContent).toBe(group.title);
      expect(
        [...sections[index].querySelectorAll('[data-project]')].map((el) => el.getAttribute('data-project')),
      ).toEqual(group.projects.map((project) => project.slug));
    });
  });

  it('shows the name, kind, line, one link and the image of every entry', async () => {
    const page = await openApp('/projects');
    for (const project of projects) {
      const el = row(page, project.slug);
      expect(el.querySelector('h3')?.textContent, project.slug).toBe(project.name);
      expect(el.textContent, project.slug).toContain(project.kind);
      expect(el.textContent, project.slug).toContain(project.line);
      const links = [...el.querySelectorAll('a')];
      expect(links.map((a) => a.getAttribute('href')), project.slug).toEqual([project.link.href]);
      expect(links[0].textContent?.toUpperCase(), project.slug).toContain(project.link.label);
      expect(links[0].getAttribute('aria-label'), project.slug).toContain(project.name);
      const img = el.querySelector('img');
      if (project.image) {
        expect(img?.getAttribute('src'), project.slug).toBe(project.image.small.src);
        expect(img?.getAttribute('alt'), project.slug).toBe(project.image.alt);
        expect(img?.getAttribute('loading'), project.slug).toBe(
          project.slug === 'hopping-home' ? 'eager' : 'lazy',
        );
        expect(img?.getAttribute('srcset'), project.slug).toContain(project.image.large.src);
        expect(img?.getAttribute('width'), project.slug).toBeTruthy();
        expect(img?.getAttribute('height'), project.slug).toBeTruthy();
      } else {
        expect(img, project.slug).toBeNull();
      }
    }
  });

  it('opens other sites in a new tab and the arcade games in this one', async () => {
    const page = await openApp('/projects');
    for (const project of projects) {
      const a = row(page, project.slug).querySelector('a')!;
      if (project.link.href.startsWith('https://')) {
        expect(a.getAttribute('target'), project.slug).toBe('_blank');
        expect(a.getAttribute('rel'), project.slug).toContain('noopener');
      } else {
        expect(a.getAttribute('target'), project.slug).toBeNull();
      }
    }
  });

  it('previews six outfits in both directions without changing the demo destination', async () => {
    const page = await openApp('/projects');
    const demo = row(page, 'hopping-home');
    const previous = demo.querySelector<HTMLButtonElement>('[aria-label="Previous outfit"]')!;
    const next = demo.querySelector<HTMLButtonElement>('[aria-label="Next outfit"]')!;
    const image = demo.querySelector('img')!;
    const first = image.src;
    const looks = new Set<string>();
    for (let i = 0; i < 6; i++) {
      looks.add(image.src);
      expect(demo.querySelector('[aria-live]')?.textContent).toContain(`${i + 1} / 6`);
      act(() => next.click());
    }
    expect(looks.size).toBe(6);
    expect(image.src).toBe(first);
    act(() => previous.click());
    expect(image.alt).toContain('Black Cat');
    expect(demo.querySelector('a')?.href).toBe('https://grossi.tech/arcade/hopping-home/');
  });

  it('keeps the gallery controls in sync and the featured demo available while filtering', async () => {
    const page = await openApp('/arcade');
    const cards = () => [...page.querySelectorAll('article')].map((el) => el.dataset.project);
    const all = cards();
    const button = (title: string) =>
      [...page.querySelectorAll('button')].find((el) => el.textContent?.trim() === title)!;
    const select = page.querySelector('select')!;
    act(() => button('Prototypes').click());
    expect(cards()).toEqual(['mossmage', 'emberwatch', 'tsukikage']);
    expect(select.value).toBe('prototypes');
    act(() => {
      select.value = 'arcade';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(button('Arcade').getAttribute('aria-pressed')).toBe('true');
    expect(cards()).toEqual(['meridian', 'hypertunnel', 'ephemeris']);
    expect(row(page, 'hopping-home').querySelector('a')).toBeTruthy();
    act(() => button('All').click());
    expect(cards()).toEqual(all);
  });

  it('returns to the top when the Projects nav leaves a group link', async () => {
    const scroll = vi.spyOn(window, 'scrollTo');
    const page = await openApp('/arcade#prototypes');
    expect(scroll).not.toHaveBeenCalled();
    const current = page.querySelector<HTMLAnchorElement>('nav [aria-current="page"]')!;
    await act(async () => current.click());
    expect(window.location.pathname).toBe('/projects');
    expect(window.location.hash).toBe('');
    expect(scroll).toHaveBeenCalledWith(0, 0);
  });

  it('scrolls to the group named in the address on a fresh load', async () => {
    for (const [path, id] of [
      ['/projects#arcade', 'arcade'],
      ['/arcade#prototypes', 'prototypes'],
      ['/projects#%61rcade', 'arcade'],
    ]) {
      const page = await openApp(path);
      expect(scrollIntoView.mock.contexts.at(-1), path).toBe(page.querySelector(`section#${id}`));
      unmount();
      scrollIntoView.mockClear();
    }
    for (const path of ['/projects', '/projects#', '/projects#nowhere', '/projects#%']) {
      await openApp(path);
      expect(scrollIntoView, path).not.toHaveBeenCalled();
      unmount();
    }
  });
});

describe('project mockups', () => {
  it.each(['print', 'studio'])('links to every project from %s', async (mock) => {
    const page = await openApp('/projects?mock=' + mock);
    const links = [...page.querySelectorAll('main a')].map((a) => a.getAttribute('href'));
    for (const project of projects) expect(links).toContain(project.link.href);
  });

  it('filters the scrapbook without losing the original order', async () => {
    const page = await openApp('/projects?mock=studio');
    const button = [...page.querySelectorAll('button')].find((el) => el.textContent === 'Sites & apps')!;
    act(() => button.click());
    const apps = projects.filter(({ kind }) => kind === 'site' || kind === 'app');
    expect([...page.querySelectorAll('article h2')].map((title) => title.textContent)).toEqual(
      apps.map((project) => project.name),
    );
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  it.each(['cinema', 'atlas', 'cartridge'])('cycles the whole collection in %s', async (mock) => {
    const page = await openApp('/arcade?mock=' + mock);
    const next = page.querySelector<HTMLButtonElement>('button[aria-label="Next project"]')!;
    const active = () => page.querySelector('article a')?.getAttribute('href');
    for (const project of projects) {
      expect(active(), project.slug).toBe(project.link.href);
      act(() => next.click());
    }
    expect(active()).toBe(projects[0].link.href);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    });
    expect(active()).toBe(projects.at(-1)?.link.href);
  });

  it('opens a linked group in the atlas and allows picking another planet', async () => {
    const page = await openApp('/projects?mock=atlas#arcade');
    expect(page.querySelector('h1')?.textContent).toBe('MERIDIAN');
    const target = page.querySelector<HTMLButtonElement>('button[aria-label="Hoshi Labs"]')!;
    act(() => target.click());
    expect(page.querySelector('h1')?.textContent).toBe('Hoshi Labs');
    expect(target.getAttribute('aria-pressed')).toBe('true');
  });
});
