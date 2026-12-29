import { useSyncExternalStore } from 'react';
import { projects } from 'data/projects';
import { aim, camera, clamp, follow, redraw } from 'components/world/camera';

// The projects stand in slots along the shore, and `camera.reel` is where the
// view is among them. The slot to the right of the last project holds the
// first. A jump to a project far away puts it in the slot next door, so
// getting there is always one move, in the right direction.
const count = projects.length;
const wrap = (i: number) => ((i % count) + count) % count;
const placed = new Map<number, number>([[0, 0]]);
let target = 0;

export interface Slot {
  slot: number;
  index: number;
}
let shown: Slot[] = [{ slot: 0, index: 0 }];
const listeners = new Set<() => void>();
/** Whether it is a good moment to paint the neighbours. */
let waiting = false;

export function expectMore(more: boolean) {
  if (more === waiting) return;
  waiting = more;
  update();
}

function projectAt(slot: number) {
  return placed.get(slot) ?? wrap(placed.get(target)! + slot - target);
}

function update() {
  const { value, resting } = camera.reel;
  if (resting && placed.size > 1 && value === target) {
    const index = projectAt(target);
    placed.clear();
    placed.set(target, index);
  }
  // The ones on either side wait just off the screen, already painted.
  const slots = new Set([target]);
  // Painting a new one takes the browser a moment, so not during a move.
  for (const slot of [target - 1, target + 1]) {
    if (waiting || shown.some((s) => s.slot === slot)) slots.add(slot);
  }
  if (!resting) slots.add(Math.floor(value)).add(Math.ceil(value));
  const next = [...slots]
    .sort((a, b) => a - b)
    .map((slot) => ({ slot, index: projectAt(slot) }));
  if (
    next.length === shown.length &&
    next.every((s, i) => s.slot === shown[i].slot && s.index === shown[i].index)
  )
    return;
  shown = next;
  for (const listener of listeners) listener();
}
follow(update);

export function useSlots() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => shown
  );
}

/** Look at a project. `way` is 1 to the right, -1 to the left, 0 for whichever its place in the list says. */
export function look(index: number, way = 0) {
  const from = projectAt(target);
  if (from === index) return;
  if (camera.lift.value < 0.04) {
    // Out of sight: no journey past the others.
    placed.clear();
    placed.set((target = 0), index);
    camera.reel.set(0);
    redraw();
    return;
  }
  const step = way || Math.sign(index - from);
  placed.set(target, from);
  let slot = target + step;
  const { value } = camera.reel;
  // Never swap a scene that is on the screen right now.
  while (
    projectAt(slot) !== index &&
    Math.abs(slot - value) < 1 &&
    !camera.reel.resting
  )
    slot += step;
  for (let between = target + step; between !== slot; between += step)
    placed.set(between, projectAt(between));
  placed.set(slot, index);
  target = slot;
  aim('reel', slot);
  update();
}

/** Pull the reel by a fraction of a screen, from wherever it was. */
export function hold(from: number, by: number) {
  const spring = camera.reel;
  spring.held = true;
  spring.value = from + clamp(by, -1, 1);
  placed.set(target, projectAt(target));
  update();
  redraw();
}

/** Let go. Returns how far to step, and springs back if that is nowhere. */
export function release(speed: number) {
  const spring = camera.reel;
  const away = spring.value - target;
  spring.held = false;
  spring.velocity = speed;
  const step =
    Math.abs(away) > 0.28 || (Math.abs(speed) > 0.7 && speed * away > 0)
      ? Math.sign(away)
      : 0;
  aim('reel', target);
  return step;
}

export const currentIndex = () => projectAt(target);
export const currentSlot = () => target;
