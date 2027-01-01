// Nothing on a world may change its size, rise or slide to come into view: it is there from
// far off, or it is let in, grain by grain, while it is small.
//   node checks/still.mjs [world 0..6, or sort00..sort15, pair00..pair11, more00..more10, or a like by its name ...] [--numbers | --shader] [--sudden]
// The bare planets beyond home are looked at by their sort (1 and 3: they draw nothing by themselves),
// and the likes of the seven by 3 alone: they are larger than those, and there is more to sow on the same way down.
// --numbers does without a browser (1 to 3), --shader is only what needs one (4); --sudden
// lists what is drawn from some height on, and how large it would have been before.
//
// 1. What grows, by its numbers: how large each plant is seen where it begins to come in. (The
//    largest are let in by how far off they are, over most of the way down: see THINS in
//    src/scatter.blood. They are counted apart, and 4 looks at how slowly they come.)
// 2. What a world draws by itself, seen from two heights at the same moment, for four such
//    pairs: a thing that is there from both must be as large, and in the same place.
// 3. On the way down on the burn: no plant is handed over when it should have been seen before.
// 4. The shader that puts a plant where it stands, run by itself: its corners are where they
//    belong or, all of them, nowhere. The same for a large thing that stands (`Stand`), from afar.
// 5. And with its pixels: from high up such a thing is seen down to the sand or the water at every
//    hour of the tide, and no farther (`foots`, `legs` in web/shaders/world.js).
import { fileURLToPath } from 'node:url';
import { HEAD, KIT, PLANET, PROGRAM, STRIDE } from '../web/layout.js';
import { args, finish, flag, say } from '../tools/common.mjs';
import { near as planets } from '../tools/planets.mjs';
import { Game, e, numbers } from './core.mjs';

/** Large likes of worlds 2 and 1: before the sowing went by how much is to be seen, one in twenty and one in twelve of the trees came late on the first two. */
const LIKES = ['VELCAL-1', 'SENCAL-8', 'TAUDUV-8'];
const numbersOnly = flag('--numbers'), shaderOnly = flag('--shader'), sudden_ = flag('--sudden'), asked = args.length ? args : [0, 1, 2, 3, 4, 5, 6, ...Array.from({ length: 16 }, (_, i) => `sort${String(i).padStart(2, '0')}`), ...Array.from({ length: 12 }, (_, i) => `pair${String(i).padStart(2, '0')}`), ...Array.from({ length: 11 }, (_, i) => `more${String(i).padStart(2, '0')}`), ...LIKES];
const sorts = asked.filter((a) => /^(sort|pair|more)/.test(a)), likes = asked.filter((a) => /^[A-Z]+-\d+$/.test(a)), kinds = asked.filter((a) => !sorts.includes(a) && !likes.includes(a)).map(Number);
// (all bare planets have one shader, and that is world 7 here)
if (shaderOnly && !kinds.length) say(false, `--shader looks at worlds, and ${args.join(', ')} is none: 7 is the bare planets`);
const LENS = 841; // pixels of 1080 that a thing as large as it is far off is high
/** The most that a plant may be high where it begins to come in, in the middle and for one in a hundred. */
const USUAL = 8, MOST = 20;
/** Of fewer than so many of a crop there is nothing to say. */
const FEWEST = 25;
const half = (h) => { const x = (h >> 10) & 31, m = h & 1023; return x ? 2 ** (x - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024); };
/** On a bare planet each large thing has this share of the way to itself to come in (`inSpace` in web/shaders/world.js). */
const OWN = 0.26;
const PLANTED = 7, ROW = 8, at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))] ?? 0;

/** How high and how wide each model of a part of a kit is. */
function kitOf(kind, part) {
  const head = e.blood_alloc(32, 16) >>> 0, made = e.eph_kit(kind, part), sizes = new Map();
  while (e.eph_kit_next(made, head, 4)) {
    const [id, words, reach] = new Float64Array(e.memory.buffer, head, 4), p = e.blood_alloc(words * 4, 16) >>> 0;
    e.eph_kit_take(made, p, words);
    const v = new Float32Array(e.memory.buffer, p, words);
    let top = 0, wide = 0;
    for (let i = 0; i < words; i += 6) { top = Math.max(top, v[i + 1]); wide = Math.max(wide, Math.hypot(v[i], v[i + 2])); }
    if (id % 4 === 0) sizes.set(id, { top, wide, reach });
    e.blood_free(p, words * 4);
  }
  e.eph_kit_free(made);
  return sizes;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How much there is of a plant at `q` for a ship at `ship`, both from the middle of its world: `come` of its shader, and `inSpace`. */
function comes(q, ship, sight, own, thins, bare) {
  const to = ship.map((v, i) => v - q[i]), d = Math.hypot(...to), r = Math.hypot(...q), high = Math.hypot(...ship) / r - 1, slant = to.reduce((a, v, i) => a + v * q[i], 0) / d / r;
  const much = (1 - smooth(sight * 0.6, sight * 0.98, d)) * (1 + (smooth(0.22, 0.5, slant) - 1) * smooth(0.02, 0.12, high));
  if (thins <= 0) return much;
  // (on a bare planet each has a short part of that way to itself)
  if (bare) return much * smooth(own * (1 - OWN), own * (1 - OWN) + OWN, -Math.log(d / thins) / Math.log(5));
  return much * (1 - smooth(0, 1, 1 + Math.log((d * (1 + 0.4 * own)) / thins) / Math.log(5)));
}
/** A game that keeps the lists it is given. */
function open() {
  const g = new Game('20261127');
  g.lists = new Map();
  g.on = { mesh: (id, stride, v) => { if (stride === PLANTED) g.lists.set(id, v.slice()); else if (!stride) g.lists.delete(id); } };
  return g;
}
const things = function* (g) { const d = g.list(); for (let i = 0; i < g.draws; i++) if (d[i * STRIDE] === PROGRAM.SCENERY) yield d.slice(i * STRIDE, i * STRIDE + STRIDE); };
const groundOf = (g) => { const d = g.list(); for (let i = 0; i < g.draws; i++) if (d[i * STRIDE] === PROGRAM.GROUND && d[i * STRIDE + PLANET.tiled] > 0) return d.slice(i * STRIDE, i * STRIDE + STRIDE); return null; };

/** 3: whether anything is handed over too late on the way down on the burn to a planet about `mid`. */
function descends(name, f, mid, radius) {
  const known = new Set(), bare = /^(sort|pair|more)/.test(name);
  let late = 0, came = 0;
  // (put down there, and not flown there: what is to be seen from there comes first)
  for (let i = 0; i < 90; i++) f.frame(0, 0, 0, false, { w: 1920, h: 1080 });
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let i = 0; i < 620; i++) {
    const s = f.debug(), v = mid.map((x, k) => x - s.p[k]), n = Math.hypot(...v), u = v.map((x) => x / n);
    if (n < radius * 1.04) break;
    f.frame(1 / 60, dot(u, cross(s.nose, s.crown)) * 3, dot(u, s.crown) * 3, true, { w: 1920, h: 1080 });
    if (i % 6) continue;
    for (const d of things(f)) {
      const rows = f.lists.get(d[HEAD.list]);
      // (100 is what stands about: see `Stand`)
      if (!rows || (d[PLANET.swims] !== 0 && d[PLANET.swims] !== 100)) continue;
      const M = d.subarray(HEAD.model, HEAD.model + 16), unit = d[PLANET.unit], ship = [0, 1, 2].map((k) => d[PLANET.shipAt + k] - M[12 + k]), q = [0, 4, 8].map((k) => ship[0] * M[k] + ship[1] * M[k + 1] + ship[2] * M[k + 2]);
      for (let o = 0; o + ROW <= rows.length; o += ROW) {
        const name = rows[o] * 7.1 + rows[o + 1] * 1301.7 + rows[o + 2] * 90001.3;
        if (known.has(name)) continue;
        known.add(name);
        if (!i) continue;
        // (what a flood is about to uncover was hidden until now)
        if (d[PLANET.stuff] && Math.hypot(rows[o], rows[o + 1], rows[o + 2]) / unit < d[PLANET.stretch] + d[PLANET.level] + 0.5) continue;
        came++;
        // half there, or more, the first time it is there at all
        const own = new Uint32Array(rows.buffer, rows.byteOffset + (o + 7) * 4, 1)[0] >>> 24;
        if (d[PLANET.thins] >= 0 && comes([0, 1, 2].map((k) => rows[o + k] / unit), q.map((v) => v / unit), rows[o + 4], own / 255, d[PLANET.thins], bare) > 0.5) late++;
      }
    }
  }
  if (came) say(late <= came * 0.02, `${name}: on the way down on the burn ${came} plants came on the list, ${late} of them late`);
}
/** 1: how large what grows is where it begins to come in: all of kit `kit` that game `g` has on its lists. */
function begins(name, g, kit) {
  // (each crop by itself: of small stones there are so many that they hide what is wrong with the large)
  const grows = kitOf(kit, 0), crops = new Map(), of = (mesh) => { const n = Math.floor(((mesh - KIT.FIRST) % KIT.ROOM) / 64); if (!crops.has(n)) crops.set(n, { pixels: [], thinned: [] }); return crops.get(n); };
  const done = new Set();
  for (const d of things(g)) {
    const list = d[HEAD.list], rows = g.lists.get(list), mesh = d[HEAD.mesh], m = grows.get(mesh - (mesh % 4));
    // (what is under a sea is hidden by the sea, and near by)
    if (!list || !rows || !m || d[PLANET.swims] !== 0) continue;
    const bits = new Uint32Array(rows.buffer, rows.byteOffset, rows.length), unit = d[PLANET.unit], level = d[PLANET.stretch] + d[PLANET.level];
    for (let o = 0; o + ROW <= rows.length; o += ROW) {
      const name = `${rows[o]} ${rows[o + 1]} ${rows[o + 2]}`;
      if (done.has(name)) continue;
      done.add(name);
      const high = Math.hypot(rows[o], rows[o + 1], rows[o + 2]) / unit;
      const tall = (half(bits[o + 3] >>> 16) / unit) * m.top, size = Math.max(tall, ((2 * half(bits[o + 3] & 65535)) / unit) * m.wide);
      if (d[PLANET.stuff] && high + tall < level) continue;
      (rows[o + 4] > d[PLANET.thins] * 0.999 ? of(mesh).thinned : of(mesh).pixels).push((size / rows[o + 4]) * LENS);
    }
  }
  for (const [n, { pixels, thinned }] of [...crops].sort((a, b) => a[0] - b[0])) {
    if (pixels.length < FEWEST) continue;
    say(at(pixels, 0.5) <= USUAL && at(pixels, 0.99) <= MOST, `${name}, crop ${n}: one begins to come in ${at(pixels, 0.5).toFixed(1)} pixels high, one in a hundred at ${at(pixels, 0.99).toFixed(1)} or more (${pixels.length} of them)${thinned.length ? `; ${thinned.length} thin out by how far off they are, ${at(thinned, 0.5).toFixed(0)} pixels high in the middle where they begin` : ''}`);
  }
}
for (const kind of shaderOnly ? [] : kinds) {
  // ---- 1: what grows ----
  const g = open();
  g.start(kind);
  for (let i = 0; i < 20; i++) g.frame(1 / 60, 0, 0, false, { w: 1920, h: 1080 });
  begins(`world ${kind}`, g, kind);

  // ---- 2: what is drawn one by one, from two heights ----
  const moves = kitOf(kind, 1), site = [[21.8, -26.9], [34.6, -21.6], [7.4, 34.3], [12, -41], [-10, -33], [-29.8, 158], [14, 112]], grown = [];
  // (beside a vent of Redwater's, boats and a wheel on its quays: they rose out of the ground once)
  if (kind === 5) site.push([9.94, -7.9], [18.14, -26.5], [34.28, -29.2]);
  let both = 0;
  const seen = (alt, [lat, lon]) => {
    const h = open();
    h.start(kind);
    h.park(kind, lat, lon, alt, 0, -60);
    for (let i = 0; i < 12; i++) h.frame(0, 0, 0, false, { w: 1920, h: 1080 });
    const w = groundOf(h), out = [];
    if (w) for (const d of things(h)) {
      const m = moves.get(d[HEAD.mesh]);
      if (d[HEAD.list] || !m) continue;
      const M = d.subarray(HEAD.model, HEAD.model + 16), rel = [0, 1, 2].map((k) => M[12 + k] - w[HEAD.place + k]), unit = w[PLANET.unit];
      out.push({ mesh: d[HEAD.mesh], at: [0, 4, 8].map((c) => (rel[0] * w[HEAD.model + c] + rel[1] * w[HEAD.model + c + 1] + rel[2] * w[HEAD.model + c + 2]) / unit), size: Math.hypot(M[4], M[5], M[6]) / unit, reach: m.reach, alpha: d[HEAD.alpha] });
    }
    e.eph_free(h.h);
    const eye = w && [0, 4, 8].map((c) => -(w[HEAD.place] * w[HEAD.model + c] + w[HEAD.place + 1] * w[HEAD.model + c + 1] + w[HEAD.place + 2] * w[HEAD.model + c + 2]) / w[PLANET.unit]);
    return { things: out, eye };
  };
  const sudden = new Map();
  for (const spot of site) for (const [low, high] of [[18, 30], [28, 40], [38, 56], [90, 190]]) {
    const near = seen(low, spot), far = seen(high, spot);
    for (const a of near.things) {
      const likes = far.things.filter((b) => b.mesh === a.mesh).map((b) => ({ b, off: Math.hypot(...a.at.map((v, i) => v - b.at[i])) })).sort((p, q) => p.off - q.off), like = likes[0];
      // (a like of it that stands elsewhere is another one)
      if (!like || like.off > 4) {
        // it was not there from a little higher up: how large would it have been?
        const px = ((2 * a.reach * a.size) / Math.hypot(...a.at.map((v, i) => v - far.eye[i]))) * LENS * a.alpha;
        const name = ((a.mesh - KIT.FIRST) % KIT.ROOM) / 4 - 128;
        if (px > (sudden.get(name)?.px ?? 0)) sudden.set(name, { px, low, high });
        continue;
      }
      both++;
      if (Math.abs(like.b.size / a.size - 1) > 0.002 || like.off > 0.05) grown.push(`mover ${((a.mesh - KIT.FIRST) % KIT.ROOM) / 4 - 128}: ${like.b.size.toFixed(2)} from afar, ${a.size.toFixed(2)} near by, ${like.off.toFixed(2)} km aside`);
    }
  }
  if (sudden_) for (const [name, it] of sudden) console.log(`     mover ${name}: ${it.px.toFixed(0)} pixels, from ${it.low} km up and not from ${it.high}`);
  say(both > 0 && !grown.length, `world ${kind}: ${both} things seen from two heights ${!both ? 'is nothing to go by' : grown.length ? `are not all the same: ${grown.slice(0, 3).join('; ')}` : 'are as large from both, and in the same place'}`);

  // ---- 3: in time ----
  const WORLDS = ['ALKMIR-1', 'CALRHO-2', 'IMBORA-3', 'ZEPHVEL-4', 'TAUALK-5', 'MIRKHE-6', 'ORACAL-7'], f = open();
  f.start(-1);
  f.frame(0, 0, 0, false);
  const p = f.place(kind, 0), c = f.text(2).find((q) => q.name === WORLDS[kind]), mid = [c.x, c.y, c.z];
  e.eph_warp(f.h, ...mid.map((v, i) => v + p.up[i] * c.radius * 4.2), ...mid);
  descends(`world ${kind}`, f, mid, c.radius);
  e.eph_free(g.h);
  e.eph_free(f.h);
}

for (const sort of shaderOnly ? [] : sorts) {
  // (one that is alone, for those of a star go round it)
  const alone = (reach) => planets('20261127', reach).find((q) => q.sort === sort && !q.star), p = alone(5) ?? alone(9), mid = [p.x, p.y, p.z], way = [0.61, 0.5, 0.615], kit = 9 + (p.make >> 4);
  const over = (g, radii) => { g.start(-1); e.eph_warp(g.h, ...mid.map((v, i) => v + way[i] * p.radius * radii), ...mid); };
  const g = open(), f = open();
  over(g, 1.004 + 3 / Math.max(620, p.radius));
  for (let i = 0; i < 90; i++) g.frame(0, 0, 0, false, { w: 1920, h: 1080 });
  begins(sort, g, kit);
  over(f, 4.2);
  f.frame(0, 0, 0, false);
  descends(sort, f, mid, p.radius);
  e.eph_free(g.h);
  e.eph_free(f.h);
}

for (const name of shaderOnly ? [] : likes) {
  const p = planets('20261127', 5).find((q) => q.name === name && /^like/.test(q.sort)), f = open();
  if (!p) { say(false, `${name} is no like of the seven on that day`); continue; }
  const mid = [p.x, p.y, p.z], way = [0.61, 0.5, 0.615];
  f.start(-1);
  f.frame(0, 0, 0, false);
  e.eph_warp(f.h, ...mid.map((v, i) => v + way[i] * p.radius * 4.2), ...mid);
  descends(`${name}, a like of world ${p.sort.slice(4)}`, f, mid, p.radius);
  e.eph_free(f.h);
}

// ---- 4: the shader ----
if (!numbersOnly) {
  const { launch, openGame, serve } = await import('../tools/browser.mjs'), { turn } = await import('../tools/turn.mjs');
  await turn(1);
  const browser = await launch(), page = await openGame(browser, await serve(fileURLToPath(new URL('..', import.meta.url))), { size: [320, 200], ready: null });
  const out = await page.evaluate(async (kinds) => {
    const { programsOf } = await import('/arcade/ephemeris/shaders/world.js'), { worlds } = await import('/arcade/ephemeris/worlds/index.js');
    const gl = document.createElement('canvas').getContext('webgl2'), results = [];
    for (const kind of kinds) for (const key of ['scenery', 'sceneryDeep']) {
      const text = programsOf(worlds[kind])[key]?.[0];
      if (!text) continue;
      const p = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, text], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 c; void main() { c = vec4(1.); }']]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${kind} ${key}: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
      gl.transformFeedbackVaryings(p, ['from', 'come_'], gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(p);
      gl.useProgram(p);
      const set = (name, how, ...v) => { const u = gl.getUniformLocation(p, name); if (u) gl[how](u, ...v); };
      // a plant at the pole of a world of 600 km, and the eye over it at one distance after another
      const SIGHT = 100, R = 600;
      set('view', 'uniformMatrix3fv', false, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]));
      set('lens', 'uniform4f', 1, 1, 0, 0); set('listed', 'uniform1f', 1); set('unit', 'uniform1f', 1); set('span', 'uniform2f', 0, 1e9); set('shipAt', 'uniform3f', 0, 0, 0); set('radius', 'uniform1f', R); set('stretch', 'uniform1f', R); set('level', 'uniform1f', 50); set('shipDir', 'uniform3f', 0, 1, 0); set('skyUp', 'uniform3f', 0, 1, 0);
      for (const [i, v] of [[1, [1, 1, 1, 1]], [4, [0, R, 0]], [5, [2, 3]], [6, [SIGHT]], [7, [0, 0, 0, 1]], [8, [0.5, 0.5, 0.5, 0]]]) gl[`vertexAttrib${v.length}f`](i, ...v);
      gl.vertexAttrib2f(2, 0, 0);
      const corners = gl.createBuffer(), back = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, corners);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 0, 1, 0, 1, 0.5, 0]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, back);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 48, gl.DYNAMIC_READ);
      gl.enable(gl.RASTERIZER_DISCARD);
      const sizes = [], comes = [], slow = [];
      const look = (far) => {
        set('model', 'uniformMatrix4fv', false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -R, -far, 1]));
        gl.beginTransformFeedback(gl.TRIANGLES);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.endTransformFeedback();
        const v = new Float32Array(12);
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, v);
        const high = Math.hypot(v[4] - v[0], v[5] - v[1], v[6] - v[2]);
        return [high, high > 0 ? v[3] : 0];
      };
      set('thins', 'uniform1f', 0);
      for (let far = 5; far < SIGHT * 1.1; far += 2.5) { const [high, come] = look(far); if (high > 0) { sizes.push(high); comes.push(come); } }
      // a large one, that comes in by how far off it is: never a tenth of it over a thirtieth of the way
      // (or of its own part of the way, on a bare planet)
      gl.vertexAttrib1f(6, 1e4);
      set('thins', 'uniform1f', SIGHT);
      for (let far = 5; far < SIGHT * 1.1; far += SIGHT / 30) slow.push(look(far)[1]);
      // what stands there and is a landmark (`Stand`), in the likeness that is drawn from 200 km to 5000: whole, and as large as ever, over all of that
      const stood = [];
      set('thins', 'uniform1f', 0);
      set('span', 'uniform2f', 200, 5000);
      set('params', 'uniform1fv', new Float32Array(16).fill(0).fill(100, 1, 2));
      for (let far = 190; far < 4600; far *= 1.15) stood.push(look(far));
      gl.disable(gl.RASTERIZER_DISCARD);
      results.push({ kind, key, stands: stood.every(([high, come]) => Math.abs(high - stood[0][0]) < 0.001 * stood[0][0] && high > 0 && come > 0.999), gone: stood.filter(([high, come]) => !(high > 0 && come > 0.999)).length, of: stood.length, error: gl.getError(), n: sizes.length, least: Math.min(...sizes), most: Math.max(...sizes), first: comes[0], last: comes.at(-1), whole: slow[0], none: slow.at(-1), leap: Math.max(...slow.slice(1).map((v, i) => Math.abs(v - slow[i]))) });
    }
    return results;
  }, [...kinds, ...(args.length ? [] : [7])].filter((k) => k < 8));
  for (const r of out) say(!r.error && r.n > 20 && r.most / r.least < 1.001 && r.first > 0.999 && r.last < 0.2 && r.whole > 0.999 && r.none === 0 && r.leap < 0.1 / (r.kind === 7 ? OWN : 1), `world ${r.kind}, ${r.key}: a plant is ${r.least.toFixed(3)} to ${r.most.toFixed(3)} high at ${r.n} distances, all there near by and ${(r.last * 100).toFixed(1)}% where it is last seen${r.error ? `, error ${r.error}` : ''}`);
  for (const r of out) say(r.stands, `world ${r.kind}, ${r.key}: what stands there is whole and as large as ever from 190 to 4600 km${r.stands ? '' : `, but not at ${r.gone} of ${r.of} distances`}`);

  // ---- 5: how far down a large thing is seen ----
  const legs = await page.evaluate(async (kinds) => {
    const { programsOf } = await import('/arcade/ephemeris/shaders/world.js'), { worlds } = await import('/arcade/ephemeris/worlds/index.js');
    const H = 500, R = 620, FAR = 900, canvas = Object.assign(document.createElement('canvas'), { width: 8, height: H }), gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }), results = [];
    // where they are founded, the flood's highest and lowest (`like_floor`, `dial_flood`, `sea_flood`), and how far its waves go up and
    // down. On the Dial that is on a dune: 2.558 km by `dial_wave_of` there, and hardly any of it is left as it is drawn from so far off.
    // The Library's water stands still, and the Choir's sheet lies lower there, by `choir_wave`: the last number; and it slopes
    const FOUNDED = { 1: [5.558, 3, -3, 1, 0], 2: [0, 0, 0, 0.1, 0.1], 3: [-6.934, 0, -2, 0.9, 0.9, -6.934], 6: [0, 1, -3, 1.5, 1.5] };
    // The post stands here on its planet, which is turned so that this is up, and is turned itself, and larger than it was made; and a km is not 1.
    // (a slip in any of these would not be seen with all of them 1 and straight)
    const D = [0.4912951, -0.67725, 0.5476875], UNIT = 0.3, SIZE = 1.2, YAW = 0.5, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
    const A = unit(cross(D, [0, 0, 1])), C = cross(A, D), planet = [0, 1, 2].map((i) => [A[i], D[i], C[i]]);
    // its own axes on the planet, and then in space
    const own = [A.map((v, i) => v * Math.cos(YAW) + C[i] * Math.sin(YAW)), D, C.map((v, i) => v * Math.cos(YAW) - A[i] * Math.sin(YAW))], inSpace = (v) => [0, 1, 2].map((i) => planet[0][i] * v[0] + planet[1][i] * v[1] + planet[2][i] * v[2]);
    const matrix = (axes, k, t) => new Float32Array([...axes.flatMap((v) => [...v.map((c) => c * k), 0]), ...t, 1]), turned = unit([D[2], 0, -D[0], 1 + D[1]]);
    for (const kind of kinds.filter((k) => FOUNDED[k])) {
      const p = gl.createProgram(), texts = programsOf(worlds[kind]).scenery;
      for (const [i, type] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) { const s = gl.createShader(type); gl.shaderSource(s, texts[i]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${kind}: ${gl.getShaderInfoLog(s)}`); gl.attachShader(p, s); }
      gl.linkProgram(p);
      gl.useProgram(p);
      const set = (name, how, ...v) => { const u = gl.getUniformLocation(p, name); if (u) gl[how](u, ...v); };
      // (nothing is painted here, but each sort of texture has to have a place of its own)
      const sorts = [];
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const { name, type, size } = gl.getActiveUniform(p, i);
        if (![gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW].includes(type)) continue;
        if (!sorts.includes(type)) sorts.push(type);
        gl.uniform1iv(gl.getUniformLocation(p, name), new Int32Array(size).fill(sorts.indexOf(type)));
      }
      set('view', 'uniformMatrix3fv', false, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]));
      // the picture is 100 km high where the post stands, half of that under its world's level
      set('lens', 'uniform4f', FAR / 5, FAR / 50, 0, 0);
      for (const [name, v] of Object.entries({ seed: 5, unit: UNIT, radius: R * UNIT, stretch: R, alpha: 1, samples: 4, thins: 0, stuff: 2 })) set(name, 'uniform1f', v);
      set('span', 'uniform2f', 0, 1e9); set('shipAt', 'uniform3f', 0, 3000 * UNIT, 0); set('shipDir', 'uniform3f', 0, 1, 0); set('skyUp', 'uniform3f', 0, 1, 0); set('stands', 'uniform3f', 0, 1, 0); set('sun', 'uniform3f', 0, 0.8, 0.6);
      for (const [i, v] of [[1, [1, 1, 1, 1]], [2, [0, 0]], [5, [SIZE * UNIT, SIZE * UNIT]], [6, [1e6]], [7, turned], [8, [0.5, 0.5, 0.5, 0]]]) gl[`vertexAttrib${v.length}f`](i, ...v);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-9, -45, 0, 9, -45, 0, -9, 45, 0, 9, 45, 0]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, 8, H);
      gl.clearColor(0, 0, 0, 0);
      // how high over the level of its world the lowest is that is seen of a post with its foot at `base`
      const lowest = (base, level, listed) => {
        set('level', 'uniform1f', level);
        set('listed', 'uniform1f', listed ? 1 : 0);
        set('foots', 'uniform1f', listed ? 1 : R + base);
        set('params', 'uniform1fv', new Float32Array(listed ? [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] : [0, 0, 1, 0, ...own.flat(), ...D.map((v) => v * (R + base))]));
        gl.vertexAttrib3f(4, ...D.map((v) => v * (R + base) * UNIT));
        set('model', 'uniformMatrix4fv', false, listed ? matrix(planet, 1, [0, -R * UNIT, -FAR * UNIT]) : matrix(own.map(inSpace), SIZE * UNIT, [0, base * UNIT, -FAR * UNIT]));
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const px = new Uint8Array(4 * H);
        gl.readPixels(4, 0, 1, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < H; i++) if (px[4 * i + 3]) return ((i + 0.5) / H - 0.5) * 100;
        return null;
      };
      const [base, high, low, up, down, lies = 0] = FOUNDED[kind];
      for (const listed of [true, false]) results.push({ kind, listed, high: high + lies, low: low + lies, up, down, flood: lowest(base, high, listed), ebb: lowest(base, low, listed), rock: kind === 1 ? [lowest(9, high, listed), lowest(9, low, listed)] : null, error: gl.getError() });
      // (at home there are none, and what is cut there keeps the cut it had)
      if (kind === 1) { set('seed', 'uniform1f', 0); results.push({ kind, home: [lowest(base, low, true), lowest(9, low, true)], error: gl.getError() }); }
    }
    return results;
  }, kinds);
  for (const r of legs) {
    if (r.home) { say(!r.error && r.home.every((v, i) => Math.abs(v - [5.3, 8.7][i]) < 0.3), `world ${r.kind} at home, at the ebb: what stands at 5.6 and 9 km is seen down to ${r.home.map((v) => v?.toFixed(1)).join(' and ')}`); continue; }
    const at = (v, level) => v !== null && v > level - r.down && v < level + r.up + 0.4, well = !r.error && at(r.flood, r.high) && at(r.ebb, r.low) && Math.abs(r.flood - r.ebb - (r.high - r.low)) < 0.5;
    say(well && (!r.rock || r.rock.every((v) => Math.abs(v - 8.7) < 0.3)), `world ${r.kind}, a large thing ${r.listed ? 'on the list' : 'by itself'}, from high up: seen down to ${r.flood?.toFixed(1)} km at the flood (${r.high.toFixed(1)}) and ${r.ebb?.toFixed(1)} at the ebb (${r.low.toFixed(1)})${r.rock ? `, and on a rock at 9 down to ${r.rock.map((v) => v?.toFixed(1)).join(' and ')}` : ''}${r.error ? `, error ${r.error}` : ''}`);
  }
  await browser.close();
}
finish();
