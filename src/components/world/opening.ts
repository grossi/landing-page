// What each of the site's own games opens on, as a picture. The camera moves
// into it, the game's page starts with the same one, and the game takes over
// once it draws. On the way back it is the other way round, so there is always
// something to look at.
import { useSyncExternalStore } from 'react';

let current: string | null = null;
let playing = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const openingOf = (slug: string, shape: 'wide' | 'tall') =>
  `/arcade/shared/openings/${slug}-${shape}.webp`;
/** The same condition as in index.html and projects.css. */
export const TALL = '(max-aspect-ratio: 1/1)';

export function open(slug: string) {
  if (current === slug) return;
  current = slug;
  tell();
}
export const useOpening = () => useSyncExternalStore(subscribe, () => current);

const kept: HTMLImageElement[] = [];
export function preloadOpening(slug: string) {
  const src = openingOf(
    slug,
    window.matchMedia(TALL).matches ? 'tall' : 'wide'
  );
  if (kept.some((image) => image.src.endsWith(src))) return;
  const image = new Image();
  image.fetchPriority = 'low';
  image.src = src;
  void image.decode().catch(() => {});
  kept.push(image);
}

/** A game that lives in this app says when its first picture is up. */
export function setPlaying(value: boolean) {
  if (playing === value) return;
  playing = value;
  tell();
}
export const usePlaying = () => useSyncExternalStore(subscribe, () => playing);

/** The game whose page the visitor comes from. Its page leaves a note (passage.js). */
export function cameFrom() {
  try {
    const slug = sessionStorage.getItem('opening');
    sessionStorage.removeItem('opening');
    return slug;
  } catch {
    return null;
  }
}
