import { Spring } from './spring';

// The site is one place: a pond, seen by one camera. Every change of view is
// a move of that camera, so it can be turned round halfway.
//   lift  0 looks straight down at the water, 1 looks across it to the horizon
//   reel  which project stands on the far shore, in slots along it
//   dive  0 is above the surface, 1 is down where the reading pages are
//   read  1 where there is a page to read, so that the koi make room for it
//   drift sideways between two places at the same depth
//   push  towards a project, on the way into its game
//   lean  a small sideways look, following the mouse
//   haze  covers the pond until its painting has arrived
export const camera = {
  lift: new Spring(0, 4.6),
  reel: new Spring(0, 10.5),
  dive: new Spring(0, 5.2),
  read: new Spring(0, 5.2),
  drift: new Spring(0, 5.2),
  push: new Spring(0, 7.5),
  haze: new Spring(1, 3.4),
  lean: new Spring(0, 3.2),
};
const springs = Object.values(camera);

export const reducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
);

type Draw = (seconds: number, now: number) => void;
const drawers = new Set<Draw>();
let request = 0;
let previous = 0;
/** While true, the water itself moves and frames go on when the camera rests. */
let alive = false;

function frame(now: number) {
  request = 0;
  // A slow device sees fewer frames of a move, not a longer one. Only a real
  // pause is cut short, so that nothing jumps after it.
  const seconds = Math.min(0.16, Math.max(0.001, (now - previous) / 1000));
  previous = now;
  for (const spring of springs) spring.step(seconds);
  for (const draw of drawers) draw(seconds, now);
  if (!document.hidden && (alive || springs.some((spring) => !spring.resting)))
    request = requestAnimationFrame(frame);
}

export function wake() {
  if (request || document.hidden) return;
  previous = performance.now();
  request = requestAnimationFrame(frame);
}

export function setAlive(value: boolean) {
  alive = value;
  if (value) wake();
}

/** Draw with the camera on every frame. Draws once at once. */
export function follow(draw: Draw) {
  drawers.add(draw);
  draw(0, performance.now());
  return () => void drawers.delete(draw);
}

/** Aim one part of the camera. With reduced motion it is simply there. */
export function aim(part: keyof typeof camera, target: number) {
  const spring = camera[part];
  if (reducedMotion.matches) {
    const moved = spring.value !== target;
    spring.set(target);
    if (moved) redraw();
    return;
  }
  spring.target = target;
  if (!spring.resting) wake();
}

export function redraw() {
  const now = performance.now();
  for (const draw of drawers) draw(0, now);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) wake();
});
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) return;
  for (const spring of springs) spring.set(spring.target);
  redraw();
});

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export function smooth(a: number, b: number, t: number) {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/** A phone held upright. The same condition in CSS is PHONE. */
export const PHONE = '(max-width: 600px) and (max-aspect-ratio: 5/6)';
export const isPhone = (width: number, height: number) =>
  width <= 600 && width * 6 <= height * 5;

/**
 * The size of the world, which also reaches under the bars of a phone's
 * browser. `hidden` is how much of its foot they cover now, `safe` what the
 * phone itself needs there.
 */
export const extent = { width: 0, height: 0, hidden: 0, safe: 0 };
/** The world's size, or the window's before there is a world. */
export function view() {
  if (extent.height) return extent;
  const { clientWidth, clientHeight } = document.documentElement;
  return { width: clientWidth, height: clientHeight };
}
/** Judged, as in CSS, by what the browser's bars leave free. */
export const onPhone = () => {
  const { width, height } = view();
  return isPhone(width, height - extent.hidden);
};
export const shoreOf = (width: number, height: number) =>
  shoreline(width, height - extent.hidden, extent.safe);

/** Where the horizon rests on the projects page, from the top of the screen. */
export function shoreline(width: number, height: number, safe = 0) {
  // On a phone the picture is as tall as it can be: what is left is for the
  // button and the reel, in reach of a thumb.
  if (isPhone(width, height)) return height - safe - (height < 700 ? 136 : 152);
  if (height <= 560 && width > height) return height * 0.74;
  if (width < height * 1.2) return height * (height < 700 ? 0.52 : 0.548);
  return height * 0.765;
}

export interface Pose {
  /** Focal length, height above the water and the tilt up from straight down. */
  f: number;
  d: number;
  tilt: number;
  x: number;
  z: number;
  /** Screen y of the horizon; far above the screen while looking down. */
  horizon: number;
  /** How far the far shore still has to travel to its place. */
  drop: number;
}

export function pose(width: number, height: number): Pose {
  const f = height * 1.15;
  const shore = shoreOf(width, height);
  const lift = camera.lift.value;
  const dive = camera.dive.value;
  const end = Math.PI / 2 + Math.atan((shore - height / 2) / f);
  const tilt = lift * end;
  // Come down towards the surface while looking up, and further on the way
  // to a reading page.
  const low = 1 - 0.66 * smooth(0, 1, lift);
  const zoom = 1 + 0.42 * dive + 0.1 * camera.haze.value;
  const sine = Math.sin(tilt);
  const horizon = sine < 0.02 ? -1e5 : height / 2 - (f * Math.cos(tilt)) / sine;
  return {
    f,
    d: (f * low) / zoom,
    tilt,
    x: width * (0.125 * dive * (1 - 2 * camera.drift.value)),
    z: height * 0.1 * dive * (1 - 2 * camera.drift.value),
    horizon,
    drop: horizon - shore,
  };
}

/** The same view for an element that lies flat on the water, filling the screen. */
export function onWater({ f, d, tilt, x, z }: Pose) {
  if (!tilt && f === d && !x && !z) return 'none';
  return `perspective(${f}px) translate3d(${-x}px, ${d * Math.sin(tilt)}px, ${f - d * Math.cos(tilt)}px) rotateX(${tilt}rad) translateY(${z}px)`;
}
