// The sky all round, painted into a cube with the worlds that stand in it, for the black hole
// to bend (shaders/hole.js): so a world behind the eye is seen round the hole as well.
//
// There are two: this side's, and the one that is seen through the hole. A ship that goes
// through finds the other already painted. Each is known by what the sky's draw says of it,
// and the one longer out of use gives way.
import { MIX, UNITS, addPart, bind, blend, cull, filter } from './calls.js';
import { EXTRA, EYELET, HEAD, PLANET, PROGRAM, STRIDE } from './layout.js';
import { ROWS } from './table.js';
import { cross, dot, inView, long } from './vectors.js';
import { behind } from './wall.js';

const { HOLE, SKY, STARS, STAR, GROUND } = PROGRAM;
const SIZE = 1024; // pixels to a side
const TOLD = 24, FROM = 20; // so many numbers say what a sky is; from FROM on, the place it is seen from
const SIDES = [0, 1, 2, 3, 4, 5];
// the faces of a cube as WebGL looks at them: ahead, and up
const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
/** Whether any of the hole at `at` is on the screen, `wall` being what may hide it. Its reach goes a little past what it bends. */
export function holeSeen(d, at, wall, s) {
  const c = d.subarray(at + HEAD.place, at + HEAD.place + 3), reach = 1.05 * d[at + EYELET.reach] * d[at + EYELET.radius];
  return long(c) < reach || (inView(c, reach, s) && !behind(wall, c, reach));
}
const alike = (a, b) => a.reduce((sum, v, k) => sum + (k < FROM ? Math.abs(v - b[k]) : 0), 0) < 0.2;

/** `pen` is what gl.js draws with. */
export function createHeavens(gl, { depth, samples, choice, meshes, wayOf, drawnAs, begin, tell, draw }) {
  const CUBE = gl.TEXTURE_CUBE_MAP, into = gl.createFramebuffer();
  const skies = [0, 1].map(() => ({ at: null, told: null, painted: 0, used: -1, faces: [], peopled: false, wash: 0 }));
  function skyOf(told, frame) {
    let sky = skies.find((k) => k.told && alike(told, k.told));
    if (!sky) {
      sky = skies[0].used <= skies[1].used ? skies[0] : skies[1];
      Object.assign(sky, { painted: 0, wash: 0, faces: [], peopled: false });
    }
    if (!sky.at) {
      sky.at = gl.createTexture();
      bind(gl, UNITS.heavensAt, CUBE, sky.at);
      gl.texStorage2D(CUBE, 11, gl.RGB8, SIZE, SIZE);
      filter(gl, CUBE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    }
    return Object.assign(sky, { told, used: frame });
  }
  function mipped(sky) {
    bind(gl, UNITS.heavensAt, CUBE, sky.at);
    gl.generateMipmap(CUBE);
  }
  // a side is painted on a canvas just like the picture's own, so that no program has
  // to be made ready for another, and then copied to its place
  let board = null;
  function easel() {
    if (board) return board;
    board = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, board);
    addPart(gl, gl.COLOR_ATTACHMENT0, gl.createRenderbuffer(), samples, gl.RGB8, SIZE, SIZE);
    addPart(gl, gl.DEPTH_ATTACHMENT, gl.createRenderbuffer(), samples, depth, SIZE, SIZE);
    return board;
  }
  const one = new Float32Array(STRIDE);
  /** Paints one face of a sky, and `round` on it: places in the list, far before near.
   *  `grown` is how large those are, 0 to 1. */
  function paintFace(sky, k, round, grown, d, count, s) {
    const [ahead, up] = FACES[k], right = cross(ahead, up);
    const mine = { ...s, shade: 0, half: SIZE / 2, lens: [1, 1, 0, 0], view: new Float32Array([right[0], up[0], -ahead[0], right[1], up[1], -ahead[1], right[2], up[2], -ahead[2]]) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel());
    gl.viewport(0, 0, SIZE, SIZE);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    for (let at = 0; at < count * STRIDE; at += STRIDE) {
      if (d[at] !== SKY && d[at] !== STARS) continue;
      const p = choice.find(d, at), mix = d[at] === SKY ? MIX.NONE : MIX.ADD;
      drawnAs(p, 'picture', mix);
      blend(gl, mix);
      begin(p, mine);
      tell(p, d, at, mine);
      if (d[at] === SKY && p.at.told) gl.uniform4fv(p.at.told, sky.told);
      meshes.draw(d, at);
    }
    gl.enable(gl.DEPTH_TEST);
    let near = Infinity;
    for (const at of round) {
      const t = d.subarray(at + HEAD.place, at + HEAD.place + 3), away = long(t), scale = long(d, at + HEAD.model), list = d[at + HEAD.list];
      const wide = d[at] === GROUND || d[at] === STAR ? d[at + PLANET.radius] || 700 : Math.max(1.1 * Math.max(d[at + HEAD.size], scale), list > 0 ? (meshes.all.get(list)?.spread ?? 0) * scale : 0);
      // not on this side of the sky at all
      if (dot(t, ahead) < 0.57 * away - 1.3 * wide) continue;
      const p = choice.find(d, at);
      if (!p || !meshes.all.has(d[at + HEAD.mesh])) continue;
      one.set(d.subarray(at, at + STRIDE));
      if (grown < 1) {
        one[HEAD.size] *= grown;
        for (let j = 0; j < 12; j++) one[HEAD.model + j] *= grown;
      }
      const mix = one[HEAD.blend], way = wayOf(p, mix);
      drawnAs(p, 'picture', way);
      blend(gl, way);
      cull(gl, one[HEAD.cull]);
      gl.depthMask(mix === MIX.NONE);
      begin(p, mine);
      draw(p, one, 0, mine);
      near = Math.min(near, Math.max(0.3 * away, away - wide));
    }
    gl.depthMask(true);
    // whose place it was painted from, and how near the nearest thing on it is
    sky.faces[k] = { from: sky.told.slice(FROM, FROM + 3), near };
    sky.painted++;
    if (near < Infinity) sky.peopled = true;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easel());
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, sky.at, 0);
    gl.blitFramebuffer(0, 0, SIZE, SIZE, 0, 0, SIZE, SIZE, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Places in the list of what the hole at `hole` bends: solid things first, for they hide the rest, then far before near. */
  function standRound(d, count, hole) {
    const c = d.subarray(hole + HEAD.place, hole + HEAD.place + 3), off = long(c), round = [], away = (at) => long(d, at + HEAD.place);
    // what stands before the hole is not bent by it; what is behind the eye, or beside it, is
    for (let at = 0; at < count * STRIDE; at += STRIDE) if (ROWS[d[at]]?.bent && (away(at) > off || dot(d.subarray(at + HEAD.place, at + HEAD.place + 3), c) < 0.5 * off * away(at))) round.push(at);
    return round.sort((a, b) => (d[a + HEAD.blend] > 0) - (d[b + HEAD.blend] > 0) || away(b) - away(a));
  }

  // on which side of the edge the ship was in the last frame, and the sky it was under
  const crossed = { over: false, here: null };
  return {
    skies,
    /** Paints what the nearest hole needs: this sky at once, the other a face a frame. */
    paint(d, count, s, wall) {
      let hole = -1, own = null;
      for (let at = 0; at < count * STRIDE; at += STRIDE) {
        if (d[at] === SKY) own = d.slice(at + EXTRA, at + EXTRA + TOLD);
        // (the ship's own hole is the one that says what is behind it)
        if (d[at] === HOLE && (hole < 0 || d[at + EYELET.across] || d[at + EYELET.across + 3])) hole = at;
      }
      if (hole < 0 || !own) return;
      // nothing of it on the screen, nothing to paint for it
      if (!holeSeen(d, hole, wall, s)) return;
      const radius = d[hole + EYELET.radius], radii = long(d, hole + HEAD.place) / radius;
      const over = d[hole + EYELET.over] > 0.5, told = d.slice(hole + EYELET.sky, hole + EYELET.sky + TOLD), side = d.subarray(hole + EYELET.across, hole + EYELET.across + 4);
      // over the edge, what was this side a frame ago is the other now, whatever is said
      // of it from there: it is kept, and the worlds on it with it
      if (over && !crossed.over && crossed.here?.told && s.frame - crossed.here.used < 30 && !alike(own, crossed.here.told)) Object.assign(crossed.here, { told, used: s.frame });
      const here = skyOf(own, s.frame);
      Object.assign(crossed, { over, here });
      // (under a world's sky there is too much in the way to see any of them, and from afar the hole is too small)
      const grown = side.some((v) => v) ? d[hole + EYELET.grown] : 1, near = radii < 14;
      const round = near && !(s.ground?.altitude < 200 * s.ground?.scale) && grown > 0.01 ? standRound(d, count, hole) : [];
      // each side is painted again by how far things on it have moved, or in its turn
      const stale = (k) => {
        const f = here.faces[k], moved = Math.hypot(...f.from.map((v, j) => v - own[FROM + j]));
        return Math.max((moved * 120000) / f.near / 0.012, moved / 0.002);
      };
      let faces = here.painted < 6 ? SIDES.slice(here.painted) : near ? SIDES.filter((k) => stale(k) > 1).sort((a, b) => stale(b) - stale(a)).slice(0, 1) : [];
      if (!faces.length && (s.frame % 6 === 0 || (s.frame % 2 === 0 && grown > 0.01 && grown < 1))) faces = [here.painted % 6];
      for (const k of faces) paintFace(here, k, round, grown, d, count, s);
      if (faces.length) mipped(here);
      let other = here;
      if (told.some((v) => v)) {
        other = skyOf(told, s.frame);
        // a place not gone to yet is seen without what stands there, as it will be at first:
        // that is painted over a side at a time, and seen meanwhile
        if (other.peopled && !over) { other.wash = 6; other.peopled = false; }
        if (other.painted < 6 || other.wash) {
          const k = other.painted < 6 ? other.painted : --other.wash;
          paintFace(other, k, [], 1, d, count, s);
          if (other.painted >= 6) mipped(other);
        }
        // no window on what was never painted
        if (other.painted < 6 && d[hole + EYELET.within] < 0) side.fill(0);
      }
      bind(gl, UNITS.heavensAt, CUBE, here.at);
      bind(gl, UNITS.otherAt, CUBE, other.at);
    },
  };
}
