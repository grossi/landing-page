// The ground does not jump where a tile of it gives way to finer ones, and no crack opens between two.
//   node checks/ground.mjs [world 0..6, or sort00..sort15, giant, halves, ridge, swells ..., vein, vein-ridge, wall, wall-die, cover, cover-egg ..., skips, core: low in a gap of the core under the clouds of a giant, tower/ridge: a landmark on one; like3/2: a like of home in that form; 4:deck or giant:deck for what lies over it] [--day 20270104] [--seconds 5] [--root FOLDER]
//
// On the way down, and low, the ground's own shader is run once more for every corner of every tile, and says where it
// puts it. From one frame to the next nothing but the easing may move a corner: where tiles have traded places, each
// corner is held against where the ground was there just before. In pixels of 1080, of what is in sight and not under
// a flood. (Dunes and cliffs once changed their shape at a stroke, five to nine times a second on the way down.)
// Then two more: a corner that two tiles share is in one place for both; and near the ship the ground is where it is
// for the ship: over places of a home world, 0.4, 1 and 2 km up, what is drawn within half a km of it.
// A vein, a wall, a covered way or skips (src/worlds/7_long.blood) is flown over twice, on a body of the shape that is asked for: down to where it is
// steepest, and low along it there, along the lane of a wall and the floor of a covered way.
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, option, say } from '../tools/common.mjs';
import { closeTo, wellOf } from '../tools/hall.mjs';
import { longOf, longTold } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { e, numbers } from './core.mjs';
import { turn } from '../tools/turn.mjs';

const root = option('--root'), day = option('--day', '20270104'), seconds = Number(option('--seconds', 5)), asked = args.length ? args : ['0', '3', '5', 'sort00', 'sort07', 'halves', 'ridge', 'giant:deck', 'vein-die', 'wall-die', 'cover-die', 'skips'];
/** So many moments of such a flight may have a shift of 8 pixels or more, and none one of so many; and so far may two tiles be apart. */
const LARGE = 1, MOST = 14, CRACK = 0.5;
/** So far, m, may the ground that is drawn within half a km of a ship be from the game's own, at nine places of ten and at the worst, from 0.4 and
 *  1 km up: no tile is finer than some 50 m to a corner, and a cliff lies between two of them. (As it was before tiles gave way as a whole) */
const UNDER = { 0: [190, 890], 1: [21, 38], 2: [2, 90], 3: [730, 1600], 5: [3, 82], 6: [24, 45] };

/** On a planet with a body, the way to where that is steepest, in its own frame, and how steep, degrees: over some 60 km, so that no hill counts. */
function steepest(p) {
  const baker = e.eph_baker(p.seed, p.dealt, 0, p.radius), stretch = Math.max(p.radius, 620), W = 60, unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
  const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], high = (ways) => numbers(ways.flat(), ways.length * 3, (a, n, o, m) => e.eph_land(baker, a, n, o, m)).filter((_, i) => i % 3 === 0);
  let best = { steep: -1 };
  for (let i = 0; i < 700; i++) {
    const y = 1 - (2 * i + 1) / 700, a = i * 2.39996, d = [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)], x = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), z = cross(d, x), at = (u, v) => unit(d.map((c, k) => c + (x[k] * u + z[k] * v) / stretch));
    // (each the mean of a few, some km apart)
    const mean = (u, v) => high([[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].map(([p_, q_]) => at(u + p_, v + q_))).reduce((s, h) => s + h, 0) / 5, steep = Math.atan(Math.hypot(mean(W / 2, 0) - mean(-W / 2, 0), mean(0, W / 2) - mean(0, -W / 2)) / W) * 57.3;
    if (steep > best.steep) best = { steep, way: d, low: mean(0, 0) / stretch };
  }
  e.eph_baker_free(baker);
  return best;
}

/** Beside its landmark, over the wall of it: how high the ground is there, and how steep it is from there to the middle, degrees. */
function beside(p) {
  const baker = e.eph_baker(p.seed, p.dealt, 0, p.radius), stretch = Math.max(p.radius, 620), out = [1, -1].flatMap((s) => [0, 1, 2].map((k) => { const v = p.way.map((c, i) => c + (i === k ? s : 0) * p.wide * 1.1), n = Math.hypot(...v); return v.map((c) => c / n); }));
  const high = (ways) => numbers(ways.flat(), ways.length * 3, (a, n, o, m) => e.eph_land(baker, a, n, o, m)).filter((_, i) => i % 3 === 0), top = high([p.way])[0], its = high(out), off = (w) => Math.acos(Math.min(1, w.reduce((s, c, i) => s + c * p.way[i], 0))) * stretch, k = out.map((w, i) => [Math.atan(Math.abs(its[i] - top) / Math.max(1, off(w))) * 57.3, i]).sort((a, c) => c[0] - a[0])[0];
  e.eph_baker_free(baker);
  return { steep: k[0], way: out[k[1]], low: its[k[1]] / stretch };
}

/** Two ways over the vein of a planet, from where to where in its own frame, radii: down to its steepest place, and low along it there. `off` is how far
 *  from the middle of the vein, local km, a ship is that is over the way `d`. */
function overVein(p) {
  const l = longOf(p), [from, end] = l.runs[0], n = 400, us = Array.from({ length: n }, (_, i) => from + ((i + 0.5) / n) * (end - from)), ways = us.map((u) => l.on(0, u).d), high = l.land(ways).map((v) => v[0]), W = Math.max(1, Math.round((30 / l.R) / ((end - from) / n)));
  let at = 0, best = -1; const steep = (i) => Math.atan(Math.abs(high[i + W] - high[i - W]) / (2 * W * ((end - from) / n) * l.R)) * 57.3;
  for (let i = W; i < n - W; i++) if (us[i] > from + 20 / l.R && us[i] < end - 90 / l.R && steep(i) > best) { best = steep(i); at = i; }
  const spot = (u, up) => { const { d } = l.on(0, u), h = l.land([d])[0][0]; return d.map((c) => c * (1 + (h + up) / l.R)); }, back = us[at] - from > 0.45 ? -0.45 : 0.45;
  const off = (d) => Math.min(...ways.map((w) => Math.hypot(...w.map((c, i) => c - d[i])) * l.R)), flights = { 'down to': [spot(us[at] + back, 0.2 * l.R), spot(us[at], 0)], 'low along': l.kind === 2 ? [spot(us[at] - 15 / l.R, 15), spot(us[at] + 25 / l.R, 14)] : [spot(us[at] - 15 / l.R, 5), spot(us[at] + 25 / l.R, 3)] };
  l.free();
  return { steep: best, off, flights };
}

async function fly([what, planet, seconds, deck]) {
  const b = window.__EPHEMERIS_BLOOD, r = b.renderer, gl = r.gl, { exports: e, game } = b, { HEAD, MESH, PLANET, PROGRAM, STRIDE, TILE_FLOATS, TILE_SLOTS } = await import('/arcade/ephemeris/layout.js'), S = 13, N = S * S, F = TILE_FLOATS / N, H = 1080, W = 1920;
  const sub = (a, c) => a.map((v, i) => v - c[i]), len = (a) => Math.hypot(...a);
  // ---- the tiles as the game sent them, and which corners of each are drawn ----
  let terrain = null;
  const tiles = new Map(), used = new Map(), fresh = new Set(), seams = new Set(), tile = r.tile, stitch = r.stitch, render = r.render, draw = gl.drawElements;
  r.tile = (slot, v) => { tiles.set(slot, Float32Array.from(v)); fresh.add(slot); tile(slot, v); };
  r.stitch = (slot, idx) => {
    if (idx[0] === idx[1] && idx[1] === idx[2]) { tiles.delete(slot); used.delete(slot); } else { const u = new Uint8Array(N); for (const k of idx) if (k >= slot * N && k < slot * N + N) u[k - slot * N] = 1; used.set(slot, u); seams.add(slot); }
    // (and which vertex array is that of the tiles)
    const bind = gl.bindVertexArray;
    gl.bindVertexArray = (v) => { terrain = v ?? terrain; bind.call(gl, v); };
    stitch(slot, idx);
    delete gl.bindVertexArray;
  };
  // ---- the ground's shader, once more ----
  const twins = new Map(), buffer = gl.createBuffer(), back = gl.createTransformFeedback(), told = new Float32Array(TILE_SLOTS * N * 3);
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buffer); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, told.byteLength, gl.STREAM_READ); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
  const SET = { [gl.FLOAT]: 'uniform1fv', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv' };
  const twin = (p) => {
    if (twins.has(p)) return twins.get(p);
    const q = gl.createProgram(), text = gl.getAttachedShaders(p).map((s) => [gl.getShaderParameter(s, gl.SHADER_TYPE), gl.getShaderSource(s)]);
    for (const [type, source] of [text.find(([t]) => t === gl.VERTEX_SHADER), [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 c; void main() { c = vec4(1.); }']]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(q, s); }
    gl.transformFeedbackVaryings(q, ['eye'], gl.INTERLEAVED_ATTRIBS); gl.linkProgram(q);
    if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q));
    const pairs = []; for (let i = 0, n = gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i < n; i++) { const { name, type, size } = gl.getActiveUniform(q, i); for (let k = 0; k < size; k++) { const one = size > 1 ? name.replace('[0]', `[${k}]`) : name; pairs.push([type, gl.getUniformLocation(p, one), gl.getUniformLocation(q, one)]); } }
    twins.set(p, { q, pairs }); return twins.get(p);
  };
  // (the flood and the sun's view are drawn from the same tiles)
  const isGround = new Map(), ground = (p) => { if (!isGround.has(p)) { const text = gl.getShaderSource(gl.getAttachedShaders(p).find((s) => gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.VERTEX_SHADER)); isGround.set(p, deck ? /vec3 lifted\(\)/.test(text) : /settled\(\)/.test(text) && !/vec3 lifted\(\)|uniform mat4 sunMatrix/.test(text)); } return isGround.get(p); };
  let got = false;
  gl.drawElements = function (mode, count, ...more) {
    draw.call(gl, mode, count, ...more);
    const p = gl.getParameter(gl.CURRENT_PROGRAM);
    if (got || count < TILE_SLOTS || gl.getParameter(gl.VERTEX_ARRAY_BINDING) !== terrain || !ground(p)) return;
    const { q, pairs } = twin(p), values = pairs.map(([, from]) => from && gl.getUniform(p, from));
    gl.useProgram(q);
    pairs.forEach(([type, from, to], i) => { if (!from) return; if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(to, false, values[i]); else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(to, false, values[i]); else if (SET[type]) gl[SET[type]](to, typeof values[i] === 'number' ? [values[i]] : values[i]); else gl.uniform1i(to, values[i]); });
    gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, back); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffer);
    gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, TILE_SLOTS * N); gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, told);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); gl.useProgram(p);
    got = true;
  };
  let last = null;
  r.render = (d, n, s) => { got = false; render(d, n, s); last = { d: d.slice(0, n * STRIDE), n, s }; };
  // ---- the way down, and low ----
  let hands = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  b.input.read = () => hands;
  if (planet) {
    e.eph_start(game, -1); e.eph_warp(game, planet.x + planet.radius * 3, planet.y, planet.z, planet.x, planet.y, planet.z); b.step(0);
    const off = (q) => Math.hypot(q.x - planet.x, q.y - planet.y, q.z - planet.z), at = () => { for (let k = 0; k < last.d.length; k += STRIDE) if (last.d[k] === PROGRAM.GROUND && last.d[k + PLANET.seed] && Math.abs(last.d[k + PLANET.radius] - planet.radius) < 0.01) return last.d.subarray(k + HEAD.model, k + HEAD.model + 16); return null; }, M = planet.way && at();
    // (over the place that was asked for, as the planet has turned)
    const n = (M ? [0, 1, 2].map((k) => M[k] * planet.way[0] + M[4 + k] * planet.way[1] + M[8 + k] * planet.way[2]) : [0.52, 0.47, 0.71]).map((v) => v * planet.radius), g = 1 + (planet.low ?? 0); // (where the ground is there)
    for (let i = 0; i < 3; i++) { const q = JSON.parse(b.text(2)).filter((q) => q.name === planet.name).sort((a, c) => off(a) - off(c))[0]; e.eph_warp(game, q.x + n[0] * (g + 0.2), q.y + n[1] * (g + 0.2), q.z + n[2] * (g + 0.2), q.x + n[0] * g - n[1] * 0.6, q.y + n[1] * g + n[0] * 0.6, q.z + n[2] * g); b.step(0); }
    if (planet.from) for (let i = 0; i < 4; i++) { const q = JSON.parse(b.text(2)).filter((q) => q.name === planet.name).sort((a, c) => off(a) - off(c))[0], T = at(), its = (v) => [q.x, q.y, q.z].map((c, k) => c + planet.radius * (T[k] * v[0] + T[4 + k] * v[1] + T[8 + k] * v[2])); e.eph_warp(game, ...its(planet.from), ...its(planet.to)); b.step(0); }
  } else e.eph_start(game, Number(what));
  for (let i = 0; i < 1500 && !b.whole(); i++) { b.step(0); await new Promise((q) => setTimeout(q, 20)); }
  e.eph_terrain_again(game);
  const name = (x, y, z) => { const n = Math.hypot(x, y, z); return `${Math.round((x / n) * 1e6)},${Math.round((y / n) * 1e6)},${Math.round((z / n) * 1e6)}`; };
  let shown = null, before = new Map(), high = Infinity, frames = 0, trades = 0, crack = 0;
  const under = {}; // by how high the ship is
  const moments = [], track = [];
  for (let i = 0; i < seconds * 60; i++) {
    hands = [planet && !(high < 40) ? 0 : 0.25 * Math.sin(i / 60), high < 30 ? (high < 5 ? 0.12 : -0.03) : 0, 0, 0, 0, 0, 0, high > 12 || i % 240 < 120 ? 1 : 0, 0];
    b.step(1 / 60);
    let at = -1;
    if (last) for (let k = 0; k < last.d.length; k += STRIDE) if (last.d[k] === PROGRAM.GROUND && last.d[k + PLANET.tiled] > 0) { at = k; break; }
    if (at < 0 || !got) { fresh.clear(); seams.clear(); shown = null; continue; }
    const l = last.d, M = l.subarray(at + HEAD.model, at + HEAD.model + 16), unit = l[at + PLANET.unit], V = last.s.view, f = last.s.lens[1] * H / 2, now = new Map(), seen = new Map(), ups = new Map();
    high = b.module.debug(game).altitude / unit; frames++; track.push([0, 1, 2].map((k) => l[at + PLANET.shipDir + k]));
    const flood = !deck && l[at + PLANET.stuff] > 0.5 ? (l[at + PLANET.stretch] + l[at + PLANET.level] + 1.5) * unit : 0;
    // (the corners of a tile as they are seen from the eye, put back into the world's frame)
    for (const [slot, u] of used) {
      const t = tiles.get(slot); if (!t) continue;
      const h = new Float64Array(N); ups.set(slot, h);
      for (let k = 0; k < N; k++) {
        const q = k * F, p = [t[q], t[q + 1], t[q + 2]], c = (slot * N + k) * 3, w = [-told[c] - M[12], -told[c + 1] - M[13], -told[c + 2] - M[14]];
        h[k] = len(w);
        const key = name(...p);
        if (!u[k]) { if (!now.has(key)) now.set(key, h[k]); continue; }
        // (what is drawn of the two is held against each other: a fine tile beside a coarse one leaves out every other corner)
        const had = seen.get(key);
        seen.set(key, h[k]);
        const away = len([told[c], told[c + 1], told[c + 2]]);
        if (had !== undefined && had !== h[k]) crack = Math.max(crack, (Math.abs(had - h[k]) / away) * f);
        now.set(key, h[k]);
      }
    }
    if (shown) {
      let most = 0;
      for (const slot of new Set([...fresh, ...seams])) {
        const t = tiles.get(slot), is = used.get(slot), h = ups.get(slot), had = fresh.has(slot) ? null : before.get(slot);
        if (!t || !is) continue;
        if (fresh.has(slot)) trades++;
        const was = Array.from({ length: N }, (_, k) => shown.get(name(t[k * F], t[k * F + 1], t[k * F + 2])));
        for (let k = 0; k < N; k++) {
          const x = k % S, y = (k / S) | 0;
          if (!is[k] || (had && had[k])) continue;
          let old = had && (x % 2 || y % 2) ? undefined : was[k];
          if (old === undefined) { const [a, c] = x % 2 && y % 2 ? [k + 1 - S, k - 1 + S] : x % 2 ? [k - 1, k + 1] : [k - S, k + S]; if (was[a] === undefined || was[c] === undefined) continue; old = (was[a] + was[c]) / 2; }
          if (Math.max(h[k], old) < flood) continue;
          const c = (slot * N + k) * 3, q = [-told[c], -told[c + 1], -told[c + 2]], up = sub(q, [M[12], M[13], M[14]]).map((v) => v / h[k]), away = len(q), lean = (q[0] * up[0] + q[1] * up[1] + q[2] * up[2]) / away;
          const v = [0, 1, 2].map((n) => V[n] * q[0] + V[3 + n] * q[1] + V[6 + n] * q[2]);
          if (lean > 0 || v[2] > 0 || (Math.abs(v[0]) / -v[2]) * f > W / 2 || (Math.abs(v[1]) / -v[2]) * f > H / 2) continue;
          most = Math.max(most, ((Math.abs(h[k] - old) * Math.sqrt(1 - lean * lean)) / away) * f);
        }
      }
      if (most >= 1) moments.push(most);
    }
    fresh.clear(); seams.clear(); before = new Map(used); shown = now;
  }
  if (!planet && !deck) {
    // (what the game itself has there: src/root.blood, eph_land)
    const world = b.module.planets(game).find((q) => q.home && q.kind === Number(what)), baker = e.eph_baker(world.seed, world.make, 1, world.radius), ROOM = 6000, from = b.module.take(ROOM * 8), to = b.module.take(ROOM * 8);
    for (const up of [0.4, 1, 2]) for (let i = 0; i < 20; i++) {
      e.eph_park(game, Number(what), -60 + ((i * 47) % 120), (i * 137.5) % 360, up, 30, 0);
      for (let k = 0; k < 2; k++) b.step(0);
      let at = -1;
      for (let k = 0; k < last.d.length; k += STRIDE) if (last.d[k] === PROGRAM.GROUND && last.d[k + PLANET.tiled] > 0) { at = k; break; }
      if (at < 0 || !got) continue;
      const l = last.d, M = l.subarray(at + HEAD.model, at + HEAD.model + 16), unit = l[at + PLANET.unit], way = l.subarray(at + PLANET.shipDir, at + PLANET.shipDir + 3), ways = [], drawn = [];
      // the surface as it is drawn: in the middle of every edge of the triangles near by, and of the two that make a square
      for (const [slot, u] of used) for (let k = 0; k < N; k++) for (const o of [1, S, S - 1]) {
        const x = k % S, y = (k / S) | 0, m = k + o;
        if (o === 1 ? x === S - 1 : o === S ? y === S - 1 : x === 0 || y === S - 1) continue;
        if (!u[k] || !u[m]) continue;
        // (told as seen from the eye: into the world's own frame)
        const p = [0, 1, 2].map((n) => -(told[(slot * N + k) * 3 + n] + told[(slot * N + m) * 3 + n]) / 2 - M[12 + n]), q = [0, 1, 2].map((n) => p[0] * M[n * 4] + p[1] * M[n * 4 + 1] + p[2] * M[n * 4 + 2]), n = len(q);
        if ((Math.hypot(q[0] / n - way[0], q[1] / n - way[1], q[2] / n - way[2]) * n) / unit > 0.5 || ways.length >= ROOM - 3) continue;
        ways.push(q[0] / n, q[1] / n, q[2] / n); drawn.push(n);
      }
      if (!drawn.length) continue;
      b.module.f64(from, ways.length).set(ways);
      e.eph_land(baker, from, ways.length, to, ways.length);
      const land = b.module.f64(to, ways.length);
      (under[up] ??= []).push(Math.max(...drawn.map((n, k) => Math.abs((n - world.radius) / unit - land[k * 3]) * 1000)));
    }
    e.eph_baker_free(baker);
  }
  Object.assign(r, { tile, stitch, render }); gl.drawElements = draw;
  return { seconds: frames / 60, trades, moments, crack, track, under: Object.entries(under).map(([up, all]) => [up, all.sort((a, c) => a - c)]).sort((a, c) => a[0] - c[0]), error: gl.getError() };
}

/** Low along a gap of the core of a giant, over some 40 km of it. */
function inGap(p) {
  const { from, to } = closeTo(p), { R } = wellOf(p), way = from.map((c, i) => to[i] - c), n = Math.hypot(...way), spot = (at, far, up) => { const v = at.map((c, i) => c + (way[i] / n) * far), l = Math.hypot(...v); return v.map((c) => (c / l) * ((Math.hypot(...at) + up) / R)); };
  return { 'low in a gap of': [spot(from, 0, -6), spot(from, 42, -6)] };
}

await turn(1);
const browser = await launch(), page = await openGame(browser, await serve(root), { size: [1280, 720], seed: day });
await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); });
for (const name of asked) {
  const [what, over] = name.split(':');
  const veined = /^(vein|wall|cover|skips)(-|$)/.test(what), shape = what.split('-')[1];
  const [mark, body] = what.includes('/') ? what.split('/') : ['none', what];
  const core = what === 'core', p = /^\d$/.test(what) ? null : core ? near(day, 4).find((q) => q.sort === 'giant' && wellOf(q)?.kind === 'core') : veined ? near(day, 4).find((q) => q.make % 16 === 7 && (!shape || q.body === shape) && longTold(q)?.kind === ({ vein: 1, wall: 2, cover: 3, skips: 4 })[what.split('-')[0]]) : near(day, body === what ? 4 : 7).find((q) => q.sort === what || `${q.sort}/${q.make >> 4}` === what || (q.body === body && q.mark === mark && q.radius > 300)), steep = core || veined || p?.body !== body ? null : body === what ? steepest(p) : beside(p);
  if (!p && !/^\d$/.test(what)) { say(false, `${what}: not there`); continue; }
  const vein = veined ? overVein(p) : null;
  for (const [how, [from, to]] of Object.entries(vein?.flights ?? (core ? inGap(p) : { '': [] }))) {
    const { seconds: s, trades, moments, crack, under, error, track } = await page.evaluate(fly, [what, p && { from, to, name: p.name, x: p.x, y: p.y, z: p.z, radius: p.radius, way: steep?.way, low: steep?.low }, seconds, over === 'deck']);
    const n = (lo, hi) => moments.filter((v) => v >= lo && v < hi).length, worst = Math.max(0, ...moments);
    // (so much of the flight it was no further than that from the middle of the vein, which is 11 km wide with its banks)
    const near_ = vein && track.filter((d) => vein.off(d) < 12).length / track.length;
    say((!vein || near_ > (how !== 'low along' ? 0.1 : what.startsWith('vein') ? 0.6 : what.startsWith('wall') ? 0.4 : 0.25)) && !error && s > seconds * 0.6 && trades > 50 && n(8, Infinity) <= LARGE && worst < MOST && crack < CRACK && under.every(([up, all]) => up > 1 || !UNDER[what] || (all[Math.floor(all.length * 0.9)] < UNDER[what][0] && all.at(-1) < UNDER[what][1])), `${name}${steep ? ` (${p.name}, ${p.sort}, ${steep.steep.toFixed(0)} degrees steep there)` : ''}${core ? ` (${how} ${p.name})` : ''}${vein ? ` (${how} the ${what.startsWith('cover') ? 'covered way' : what.split('-')[0]} of ${p.name}, ${p.body}, ${vein.steep.toFixed(0)} degrees steep there; over it for ${(100 * near_).toFixed(0)}%)` : ''}: ${s.toFixed(1)} s over it, ${trades} tiles; moments with a shift of 1 to 3 pixels ${n(1, 3)}, 3 to 8 ${n(3, 8)}, 8 and more ${n(8, Infinity)}, at worst ${worst.toFixed(1)}; two tiles apart by ${crack.toFixed(2)} at most${under.length ? `; the ground drawn under a ship is off by, at nine places of ten and at the worst: ${under.map(([up, all]) => `${all[Math.floor(all.length * 0.9)].toFixed(0)} and ${all.at(-1).toFixed(0)} m from ${up} km up`).join(', ')}` : ''}`);
  }
}
await browser.close();
finish();
