import { camera, extent, onPhone } from './camera';
import { foot } from './foot';

// Two koi follow each other round the name. A body lies along the path its
// head has taken, so it bends into every turn; a wave runs down it on top.
const { sin, cos, hypot, PI } = Math;
export const SEGMENTS = 44;
/** The skins are 570 × 240. */
export const BODY = 570;
export const GIRTH = 240;

export interface Koi {
  phase: number;
  beat: number;
  hurry: number;
  /** Centre line from nose to tail: x, y, and the unit normal, in screen pixels from the middle. */
  spine: Float32Array;
  length: number;
}

/** On a phone they swim a quarter round apart: one is in view while the other turns. */
const APART = { tall: PI / 2, wide: PI };

interface Loop {
  x: number;
  y: number;
  a: number;
  /** Half the height above the middle, and below it. */
  up: number;
  down: number;
}

function loop(width: number, height: number, length: number): Loop {
  const read = camera.read.value;
  const tall = width < height;
  const half = (length / BODY) * GIRTH * 0.52;
  // Round the name, and above the links.
  // The bars of a phone's browser cover the foot of the world. Stay in what is seen.
  const hidden = onPhone({ width, height }) ? extent.hidden : 0;
  const seen = height - hidden;
  const middle = -hidden / 2;
  const room = foot(width, seen) - seen / 2 - half - length * 0.072 - 6;
  const above: Loop = tall
    ? // The short sides of the loop lie off the screen.
      {
        x: 0,
        y: middle,
        a: width / 2 + length * 0.52,
        up: height * 0.27,
        down: Math.min(height * 0.262, room),
      }
    : {
        x: 0,
        y: middle,
        a: width * 0.405,
        up: height * 0.305,
        down: Math.min(height * 0.3, room),
      };
  // On a reading page they keep to where there is no text: circling under the
  // title, or on a phone crossing above it. Given on the screen, so take the
  // camera's own place and closeness out again.
  const zoom = 1.42;
  const side = 1 - 2 * camera.drift.value;
  const below: Loop = tall
    ? {
        x: width * 0.125 * side,
        y: height * (-0.385 / zoom - 0.1 * side),
        a: width / 2 + length * 0.5,
        up: height * 0.03,
        down: height * 0.03,
      }
    : {
        x: width * (-0.325 / zoom + 0.125 * side),
        y: height * (0.19 / zoom - 0.1 * side),
        a: width * 0.078,
        up: height * 0.155,
        down: height * 0.155,
      };
  const mix = (a: number, b: number) => a + (b - a) * read;
  return {
    x: mix(above.x, below.x),
    y: mix(above.y, below.y),
    a: mix(above.a, below.a),
    up: mix(above.up, below.up),
    down: mix(above.down, below.down),
  };
}

export function createKoi(tall: boolean): Koi[] {
  return (tall ? [0.3, PI - 0.2] : [-0.36, PI - 0.5]).map((phase, i) => ({
    phase,
    beat: i * 3.6,
    hurry: 0,
    spine: new Float32Array((SEGMENTS + 1) * 4),
    length: 0,
  }));
}

export function swim(
  koi: Koi,
  index: number,
  width: number,
  height: number,
  seconds: number,
  time: number,
  lead: Koi
) {
  const tall = width < height;
  const scale = Math.min(
    width / (tall ? 758 : 1440),
    height / (tall ? 1640 : 900)
  );
  // The deeper the camera goes, the further down they swim.
  const depth = 1 - (tall ? 0.36 : 0.52) * camera.read.value;
  const length = (koi.length = BODY * scale * depth * (index ? 0.88 : 0.96));
  const { x: cx, y: cy, a, up, down } = loop(width, height, length);
  // The path breathes a little, so that no two rounds are the same.
  const at = (p: number, out: [number, number]) => {
    const wide =
      1 +
      0.05 * sin(3 * p + index * 2) +
      0.035 * sin(time * 0.11 + index * 4 + p);
    out[0] = cx + a * wide * sin(p);
    const high = cos(p);
    // Never lower than `down`, which ends above the links.
    const b = high > 0 ? up * (1 + 0.08 * sin(2 * p + 1.1 + index)) : down;
    out[1] = cy - b * high;
  };
  const p0: [number, number] = [0, 0];
  const p1: [number, number] = [0, 0];
  const speedAt = (p: number) => {
    at(p - 0.01, p0);
    at(p + 0.01, p1);
    return Math.max(20, hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.02);
  };

  // Glide, then a few strokes. The second keeps its distance to the first.
  const stroke = 0.5 + 0.5 * sin(time * 0.62 + index * 2.4);
  koi.hurry *= Math.exp(-seconds * 1.1);
  const gap = (tall ? APART.tall : APART.wide) - (koi.phase - lead.phase);
  const late = koi === lead ? 0 : Math.max(-0.45, Math.min(0.8, gap * 1.5));
  const pace = (0.74 + 0.5 * stroke + koi.hurry) * (1 + late);
  koi.phase +=
    (pace * 86 * scale * (0.4 + 0.6 * depth) * (tall ? 1.25 : 1) * seconds) /
    speedAt(koi.phase);
  koi.beat += seconds * (1.5 + 2.1 * stroke + 5 * koi.hurry);

  const step = length / SEGMENTS;
  const { spine } = koi;
  let p = koi.phase;
  for (let i = 0; i <= SEGMENTS; i++) {
    const rate = speedAt(p);
    at(p, p0);
    // speedAt left the point just ahead in p1.
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const t = hypot(tx, ty) || 1;
    const q = i / SEGMENTS;
    const sway =
      length *
      (0.008 + 0.068 * q ** 1.7) *
      (0.72 + 0.4 * stroke) *
      sin(koi.beat * 1.9 - 5.4 * q);
    spine[i * 4] = p0[0] - (ty / t) * sway;
    spine[i * 4 + 1] = p0[1] + (tx / t) * sway;
    p -= step / rate;
  }
  // The normals follow the swaying line, or the tail would shear.
  for (let i = 0; i <= SEGMENTS; i++) {
    const m = Math.max(0, i - 1) * 4;
    const n = Math.min(SEGMENTS, i + 1) * 4;
    const dx = spine[n] - spine[m];
    const dy = spine[n + 1] - spine[m + 1];
    const d = hypot(dx, dy) || 1;
    spine[i * 4 + 2] = -dy / d;
    spine[i * 4 + 3] = dx / d;
  }
}
