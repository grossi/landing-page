/// <reference types="node" />
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { projects } from 'data/projects';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

/** Width and height from a WebP file's header (VP8, VP8L or VP8X). */
function webpSize(bytes: Buffer): { width: number; height: number } {
  if (
    bytes.toString('ascii', 0, 4) !== 'RIFF' ||
    bytes.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw new Error('not a WebP file');
  }
  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return {
      width: 1 + bytes.readUIntLE(24, 3),
      height: 1 + bytes.readUIntLE(27, 3),
    };
  }
  if (chunk === 'VP8 ') {
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    const bits = bytes.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  throw new Error(`unknown WebP chunk ${chunk}`);
}

const lock = JSON.parse(
  readFileSync(repoRoot + 'gamelib.lock.json', 'utf8')
).files;

function asset(url: string, limit: number) {
  const path = url.startsWith('/src/')
    ? url.slice(1).split('?')[0]
    : 'public' + url;
  const bytes = readFileSync(repoRoot + path);
  expect(bytes.length, path).toBeGreaterThan(0);
  expect(bytes.length, path).toBeLessThanOrEqual(limit);
  expect(lock[path]?.sha256, path).toBe(
    createHash('sha256').update(bytes).digest('hex')
  );
  return bytes;
}

describe('the published reel', () => {
  it('shows the four selected highlights first, then the five other picks', () => {
    expect(projects.map((p) => p.slug)).toEqual([
      'hopping-home',
      'frostwake',
      'star-survival',
      'hoshi-labs',
      'ephemeris',
      'murmur',
      'hypertunnel',
      'isuzu',
      'hopping-home-maker',
    ]);
    expect(projects.filter((p) => p.clip).map((p) => p.slug)).toEqual([
      'hopping-home',
      'frostwake',
      'star-survival',
    ]);
  });

  it('keeps incoming links unambiguous, including the old group and project names', () => {
    const ids = projects.flatMap((p) => [p.slug, ...(p.aliases ?? [])]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('gives each entry a name, one link and at most one short line', () => {
    for (const { slug, name, line, link } of projects) {
      expect(name.trim(), slug).not.toBe('');
      if (line !== undefined) {
        expect(line.trim(), slug).not.toBe('');
        expect(line, slug).not.toMatch(/[\r\n]/);
        expect(line.trim().split(/\s+/).length, slug).toBeLessThanOrEqual(12);
      }
      expect(Object.keys(link).sort(), slug).toEqual(['href', 'label']);
      expect(link.label.trim(), slug).not.toBe('');
    }
    // The owner took these two away.
    expect(projects.filter((p) => !p.line).map((p) => p.slug)).toEqual([
      'hoshi-labs',
      'hopping-home-maker',
    ]);
  });

  it('keeps the three games local, with live URLs for web games and the public store listing', () => {
    const links = Object.fromEntries(
      projects.map((p) => [p.slug, p.link.href])
    );
    expect(links).toEqual({
      'hopping-home': 'https://grossi.tech/arcade/hopping-home/',
      frostwake: 'https://grossi.tech/arcade/skull/',
      'star-survival':
        'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
      'hoshi-labs': 'https://hoshilabs.jp.net/en/',
      ephemeris: '/arcade/ephemeris/index.html',
      murmur: '/arcade/murmur/index.html',
      hypertunnel: '/arcade/tunnel/index.html',
      isuzu: 'https://isuzu.work/',
      'hopping-home-maker': 'https://hoppinghomemaker.grossi.tech/',
    });
    for (const href of Object.values(links)) {
      if (href.startsWith('/arcade/'))
        expect(existsSync(repoRoot + 'public' + href), href).toBe(true);
    }
  });

  it('publishes no private addresses, credentials or internal listings', () => {
    for (const { slug, link } of projects) {
      const url = new URL(link.href, 'https://grossi.tech');
      expect(url.protocol, slug).toBe('https:');
      expect(url.hostname, slug).not.toMatch(
        /^(localhost|.*\.local|.*\.lan|.*\.internal|[\d.]+|\[.*\])$/
      );
      expect(url.port + url.username + url.password, slug).toBe('');
    }
    const text = JSON.stringify(projects);
    expect(text).not.toMatch(
      /ts\.net|tailnet|tailscale|localhost|127\.0\.0\.1|\/home\/|internal t(rack|esting)/i
    );
    expect(text.match(/net\.jp\.[a-z0-9.]+/gi)).toEqual([
      'net.jp.hoshilabs.starsurvival',
    ]);
  });

  it('gives every entry a described scene of its own, with artwork of the advertised dimensions from the library', () => {
    const sources = projects.flatMap((p) =>
      p.scene.layers.map((layer) => layer.src)
    );
    expect(new Set(sources).size).toBe(sources.length);
    for (const { slug, scene, clip } of projects) {
      expect(scene.alt.length, slug).toBeGreaterThan(20);
      expect(scene.alt, slug).not.toMatch(/screenshot of|image of/i);
      asset(scene.thumb, 45_000);
      // The upright one stands in for the whole screen of a phone.
      const upright = webpSize(asset(scene.poster, 60_000));
      expect(upright.height / upright.width, slug).toBeGreaterThan(1.7);
      let weight = 0;
      for (const layer of scene.layers) {
        // A layer either fills the scene or has a spot at both screen shapes.
        expect(Boolean(layer.cover), slug).toBe(!layer.wide && !layer.tall);
        if (!layer.cover) expect(layer.wide && layer.tall, slug).toBeTruthy();
        const bytes = asset(layer.src, 260_000);
        weight += bytes.length;
        const other = layer.phone?.art;
        if (other) {
          expect(webpSize(asset(other.src, 260_000)), other.src).toEqual({
            width: other.width,
            height: other.height,
          });
        }
        if (layer.src.endsWith('.svg')) continue;
        expect(webpSize(bytes), layer.src).toEqual({
          width: layer.width,
          height: layer.height,
        });
      }
      expect(weight, slug).toBeLessThanOrEqual(330_000);
      if (clip) {
        const movie = asset(clip.src, 5_000_000);
        if (clip.src.endsWith('.mp4'))
          expect(movie.toString('ascii', 4, 8)).toBe('ftyp');
        else expect(movie.readUInt32BE(0)).toBe(0x1a45dfa3);
        expect(webpSize(asset(clip.poster, 70_000)), slug).toEqual({
          width: clip.width,
          height: clip.height,
        });
      }
    }
  });
});
