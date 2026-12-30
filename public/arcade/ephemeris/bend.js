// How light goes round the Eyelet. The hole is the same from every side, so a
// ray's whole path depends on two numbers only: how far out it starts, which one
// frame has in common, and the angle it starts at. All paths of a frame fit in
// one small table, and a pixel reads its own from that instead of feeling its
// way along: there are no steps to see, and it costs a tenth.
//
// Lengths are in radii of the hole. A path is kept as u, one over the distance
// from the middle, against the angle gone round it: u'' = 1.5 u² - u.

import { EYELET, HEAD } from './layout.js';
import { long } from './vectors.js';

/** Start angles, and steps round the hole; a path is followed for one turn. */
const WIDE = 256, STEPS = 192, H = (2 * Math.PI) / STEPS;
/** Where light can go round it for ever, and the way through begins: src/hole.blood. */
const THROAT = 1.5;
/** Its pull on light lets go toward the edge of its reach, or the edge would show. */
const EASES = 0.55;

/** Follows one ray in from `r0` at `angle` from straight in. Fills a column of
 *  `path` if given. Answers how far it is turned aside, or, if it falls in, less
 *  than 0: -1 and how far round it was when it came to the throat. */
export function follow(r0, angle, reach, path, column) {
  const lo = 1 / reach, hi = 1 / (EASES * reach), u0 = 1 / r0;
  const pull = (u) => {
    if (u <= lo) return -u;
    let k = 1;
    if (u < hi) { const x = (1 / u - EASES * reach) / ((1 - EASES) * reach); k = 1 - x * x * (3 - 2 * x); }
    return 1.5 * u * u * k - u;
  };
  let u = u0, v = u0 / Math.tan(angle), f = pull(u), out = -2, sunk = u0 >= 1 / THROAT ? 0 : -1;
  for (let i = 0; i < STEPS || out === -2; i++) {
    if (path && i < STEPS) path[i * WIDE + column] = u;
    if (out > -2) { u = out < 0 ? 4 : Math.min(u, 0) - 0.02; continue; }
    if (out < -2) { u = 4; continue; }
    if (i > STEPS * 8) return -1 - i * H;
    const was = u;
    v += f * H * 0.5;
    u += v * H;
    if (sunk < 0 && u >= 1 / THROAT) sunk = (i + (1 / THROAT - was) / (u - was)) * H;
    if (u >= 1) { if (!path) return -1 - sunk; out = -3; u = 4; continue; }
    f = pull(u);
    v += f * H * 0.5;
    // out of its reach, or as good as: straight from here
    if (u <= lo && v < 0) out = Math.max(0, (i + 1) * H + Math.atan2(u, -v) - (Math.PI - angle));
    if (out > -2 && !path) return out;
    if (out > -2) {
      // the rest of a straight line, till it is infinitely far
      for (let k = i + 1, end = (i + 1) * H + Math.atan2(u, -v), size = Math.hypot(u, v); k < STEPS; k++) {
        const left = end - k * H;
        path[k * WIDE + column] = left > 0 ? size * Math.sin(Math.min(left, 1.57)) : left;
      }
      return out;
    }
  }
  return out < -2 ? -1 - sunk : out;
}

/** The angle inside which every ray from `r0` falls in. */
export function critical(r0, reach) {
  let lo = 0, hi = Math.PI;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (follow(r0, mid, reach) <= -1) lo = mid; else hi = mid;
  }
  return hi;
}

/** Fills the tables for rays that start at `r0`; `most` is the widest start
 *  angle there is. The angles crowd toward the critical one from both sides:
 *  that is where a hair's breadth sends light round once more. */
export function fill(r0, most, reach, path, turned) {
  const edge = critical(r0, reach);
  for (let i = 0; i < WIDE; i++) {
    const s = ((i + 0.5) / WIDE) * 2 - 1;
    const angle = s < 0 ? edge * (1 - s * s) : edge + (most - edge) * s * s;
    turned[i] = follow(r0, Math.min(Math.max(angle, 1e-4), Math.PI - 1e-4), reach, path, i);
  }
  return edge;
}

/** The paths of rays that come out of the throat, once for all: `turned` is how
 *  far round they are when they are straight again, by how near they are to the
 *  rays that never come out. */
export function door(reach, path, turned) {
  for (let i = 0; i < WIDE; i++) {
    const x = (i + 0.5) / WIDE, theta = Math.asin(1 - (1 - x) ** 2), out = follow(THROAT, Math.PI - Math.min(theta, 1.5706), reach, path, i);
    turned[i] = (out <= -1 ? turned[i - 1] : out + theta);
  }
}

export function createBend(gl) {
  // two tables of each: from where the eye is, and from the throat
  const path = new Float32Array(WIDE * STEPS), turned = new Float32Array(WIDE), path2 = new Float32Array(WIDE * STEPS), turned2 = new Float32Array(WIDE);
  const smooth = gl.getExtension('OES_texture_float_linear');
  const [bent, turn, away] = [gl.createTexture(), gl.createTexture(), gl.createTexture()];
  const [BENT, TURN, AWAY] = [13, 14, 15], into = gl.createFramebuffer();
  const bind = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const set = (filter) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  bind(bent, BENT);
  gl.texStorage2D(gl.TEXTURE_2D, 1, smooth ? gl.R32F : gl.R16F, WIDE, STEPS * 2);
  set(gl.LINEAR);
  bind(turn, TURN);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, WIDE, 2);
  set(gl.NEAREST);
  let size = '', from = -1, edge = 0;
  return {
    /** Keeps how far off everything drawn so far is: only what lies behind the
     *  hole is bent by it. `format` is that of the picture's own depth. */
    behind(picture, width, height, format) {
      bind(away, AWAY);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into);
      if (size !== `${width}x${height}`) {
        size = `${width}x${height}`;
        gl.texImage2D(gl.TEXTURE_2D, 0, format, width, height, 0, gl.DEPTH_COMPONENT, format === gl.DEPTH_COMPONENT32F ? gl.FLOAT : gl.UNSIGNED_INT, null);
        set(gl.NEAREST);
        gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, away, 0);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, picture);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, picture);
    },
    /** Tells the hole's program the paths of the rays from here. */
    tell(u, d, at) {
      const reach = d[at + EYELET.reach], far = long(d, at + HEAD.place) / d[at + EYELET.radius];
      // in the way through, or as good as: at its mouth
      const r0 = d[at + EYELET.within] >= 0 ? THROAT : Math.min(reach, Math.max(far, THROAT));
      const fresh = Math.abs(r0 - from) > 1e-5;
      if (from < 0) {
        door(reach, path2, turned2);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        bind(bent, BENT);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, STEPS, WIDE, STEPS, gl.RED, gl.FLOAT, path2);
        bind(turn, TURN);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 1, WIDE, 1, gl.RED, gl.FLOAT, turned2);
      }
      if (fresh) {
        from = r0;
        edge = fill(r0, r0 < reach ? Math.PI : Math.PI / 2, reach, path, turned);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      }
      bind(bent, BENT);
      if (fresh) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, STEPS, gl.RED, gl.FLOAT, path);
      }
      bind(turn, TURN);
      if (fresh) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, 1, gl.RED, gl.FLOAT, turned);
      gl.uniform1i(u.bent, BENT);
      gl.uniform1i(u.turned, TURN);
      gl.uniform1i(u.farAway, AWAY);
      gl.uniform3f(u.starts, r0, edge, r0 < reach ? Math.PI : Math.PI / 2);
    },
  };
}
