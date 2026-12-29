import { camera } from './camera';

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

interface Loop {
  x: number;
  y: number;
  a: number;
  b: number;
}

function loop(width: number, height: number, length: number): Loop {
  const dive = camera.dive.value;
  const tall = width < height;
  // On a phone the short sides of the loop lie off the screen.
  const above: Loop = tall
    ? { x: 0, y: 0, a: width / 2 + length * 0.52, b: height * 0.262 }
    : { x: 0, y: 0, a: width * 0.405, b: height * 0.305 };
  // On a reading page they keep to where there is no text: circling under the
  // title, or on a phone crossing above it. Given on the screen, so take the
  // camera's own place and closeness out again.
  const zoom = 1.42;
  const side = 1 - 2 * camera.drift.value;
  const below: Loop = tall
    ? {
        x: width * 0.125 * side,
        y: height * (-0.2 / zoom - 0.1 * side),
        a: width / 2 + length * 0.5,
        b: height * 0.13,
      }
    : {
        x: width * (-0.315 / zoom + 0.125 * side),
        y: height * (0.19 / zoom - 0.1 * side),
        a: width * 0.1,
        b: height * 0.155,
      };
  const mix = (a: number, b: number) => a + (b - a) * dive;
  return {
    x: mix(above.x, below.x),
    y: mix(above.y, below.y),
    a: mix(above.a, below.a),
    b: mix(above.b, below.b),
  };
}

export function createKoi(tall: boolean): Koi[] {
  return (tall ? [0.02, PI - 0.22] : [-0.36, PI - 0.5]).map((phase, i) => ({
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
  time: number
) {
  const tall = width < height;
  const scale = Math.min(
    width / (tall ? 758 : 1440),
    height / (tall ? 1640 : 900)
  );
  // The deeper the camera goes, the further down they swim.
  const depth = 1 - (tall ? 0.3 : 0.52) * camera.dive.value;
  const length = (koi.length = BODY * scale * depth * (index ? 0.88 : 0.96));
  const { x: cx, y: cy, a, b } = loop(width, height, length);
  // The path breathes a little, so that no two rounds are the same.
  const at = (p: number, out: [number, number]) => {
    const wide =
      1 +
      0.05 * sin(3 * p + index * 2) +
      0.035 * sin(time * 0.11 + index * 4 + p);
    out[0] = cx + a * wide * sin(p);
    out[1] = cy - b * (1 + 0.09 * sin(2 * p + 1.1 + index)) * cos(p);
  };
  const p0: [number, number] = [0, 0];
  const p1: [number, number] = [0, 0];
  const speedAt = (p: number) => {
    at(p - 0.01, p0);
    at(p + 0.01, p1);
    return Math.max(20, hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.02);
  };

  // Glide, then a few strokes. Quicker while the whole fish is out of sight.
  const stroke = 0.5 + 0.5 * sin(time * 0.62 + index * 2.4);
  koi.hurry *= Math.exp(-seconds * 1.1);
  at(koi.phase, p0);
  const hidden = tall && Math.abs(p0[0]) > width / 2 + length * 0.12;
  const pace = (0.74 + 0.5 * stroke + koi.hurry) * (hidden ? 2.1 : 1);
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
