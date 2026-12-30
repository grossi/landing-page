// What comes into the picture by itself on the way to a world, and which draw it was.
//   node tools/arrive.mjs [--url URL] [--out DIR] [--list] [flight ...]     e.g. down0 low2
//
// Flies as a player does, at a player's speed: `downK` from space to the first place
// of world K, on the burn and then off it; `lowK` from there low over open ground.
// Each picture is laid over an earlier one of the same flight, every point of it moved
// to where the ship's own way has taken it. What still differs came by itself: a model
// that was not there, a tree that grew, ground that got sharp. What was hidden before
// does not count, nor what a pixel's width explains. Left out as well is what changes with
// the eye and does not arrive: the window a wall has in it round the ship, whatever is
// nearer than two km, the rings of a planet. The glint of the sun on water is still in it.
//
// Three numbers for each flight. `came` is all of it together, on the world and what stands
// on it, and `sky` the same behind them, where the air gets thicker: 1 is a whole picture gone
// from black to white, a fifth of a second at a time. `jump` is the most that came from
// one frame to the next, in any of 16 x 9 parts of the picture, of 255. Then who did it,
// the worst moments, and what was put on the list when it was already large (--list).
//
// The waves, the weather and all that moves of itself hold still, and are left out, or
// they would be all there is to see. The clock is the tool's own: a machine that is busy
// flies more slowly, but a worker's work takes as much of the flight as it would have.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { turn } from './turn.mjs';

const args = process.argv.slice(2), option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1]; };
const given = option('--url'), out = option('--out'), listed = args.includes('--list');
const names = args.filter((a) => !a.startsWith('--'));
const flights = names.length ? names : [0, 1, 2, 3, 4, 5, 6].flatMap((k) => [`down${k}`, `low${k}`]);

/** Runs before the page does: a clock that can be held, and workers that keep to it. */
export const heldClock = () => {
  const real = performance.now.bind(performance), waiting = [];
  let held = null;
  performance.now = () => held ?? real();
  window.__clock = {
    real,
    hold() { held ??= real(); },
    tick(ms) {
      held += ms;
      waiting.sort((a, b) => a.due - b.due);
      while (waiting.length && waiting[0].due <= held) waiting.shift().run();
    },
  };
  const Own = window.Worker;
  window.Worker = class extends Own {
    postMessage(...a) { this.sent = held; this.began = real(); super.postMessage(...a); }
    set onmessage(fn) {
      this.addEventListener('message', (ev) => {
        if (held === null) fn.call(this, ev);
        else waiting.push({ due: (this.sent ?? held) + real() - this.began, run: () => fn.call(this, ev) });
      });
    }
  };
};

/** One flight, in the page. */
const watch = async ([name, pictures]) => {
  const b = window.__EPHEMERIS_BLOOD, clock = window.__clock, { exports: e, game } = b, r = b.renderer, gl = r.gl;
  const STRIDE = 112, EXTRA = 28, W = 640, H = 360, LAG = 12, kind = Number(name.slice(-1)), low = name.startsWith('low');
  b.stop();
  b.pin(1);
  // (the page was asked to have everything ready: from here on it comes as it does for a player)
  b.release?.();
  gl.invalidateFramebuffer = () => {};
  const debug = (b.debugAt ??= e.blood_alloc(768, 16) >>> 0), told = (b.toldAt ??= e.blood_alloc(192, 16) >>> 0);
  const look = () => { e.eph_debug(game, debug, 96); const d = new Float64Array(e.memory.buffer, debug, 96); return { p: [...d.slice(0, 3)], nose: [...d.slice(57, 60)], crown: [...d.slice(60, 63)], altitude: d[20], speed: d[11] }; };
  const place = (i) => { e.eph_place(game, kind, i, told, 24); const v = new Float64Array(e.memory.buffer, told, 24), row = (k) => [...v.slice(k * 3, k * 3 + 3)]; return { goal: row(0), foot: row(1), up: row(2), right: row(3), aft: row(4), scale: v[15], radius: v[19] }; };
  const add = (a, c, k = 1) => a.map((v, i) => v + c[i] * k), sub = (a, c) => add(a, c, -1), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], unit = (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); };
  const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];

  // ---- the hands ----
  let hands = [0, 0, 0];
  b.input.read = () => [hands[0], hands[1], 0, 0, 0, 0, 0, hands[2]];
  const toward = (d, aim) => { const v = unit(sub(aim, d.p)), x = dot(v, cross(d.nose, d.crown)), y = dot(v, d.crown), side = Math.hypot(x, y) || 1, off = Math.acos(Math.max(-1, Math.min(1, dot(v, d.nose)))); return [(x / side) * Math.min(1, off * 3.2), (y / side) * Math.min(1, off * 3.2)]; };
  if (low) e.eph_start(game, 1, kind);
  else {
    e.eph_start(game, 1, -1);
    b.step(0);
    // from the side where no other world is in the way
    const c = place(9), p = place(0), others = JSON.parse(b.text(4)).filter((q) => q.solid).map((q) => [q.x, q.y, q.z, q.radius]).filter((q) => Math.hypot(...sub(q.slice(0, 3), c.goal)) > 1);
    let at = null, best = -Infinity;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, from = add(c.goal, unit(add(add(p.up, p.right, 0.45 * Math.cos(a)), p.aft, 0.45 * Math.sin(a))), p.radius * 3.3), room = Math.min(...others.map((q) => Math.hypot(...sub(q.slice(0, 3), from)) / q[3]));
      if (room > best) { best = room; at = from; }
    }
    e.eph_warp(game, ...at, ...p.foot);
  }
  const far = place(low ? 5 : 0);
  const steer = (i) => {
    const d = look(), p = place(low ? 5 : 0), high = d.altitude / p.scale;
    if (!low) return [...toward(d, add(p.foot, p.up, 7 * p.scale)), high > 30 ? 1 : 0];
    // round toward a place on another side of the world, level, and then hands off
    const c = place(9).goal, up = unit(sub(d.p, c)), way = unit(sub(p.up, up.map((v) => v * dot(p.up, up))));
    if (i < 150) return [...toward(d, add(add(d.p, way, 100), up, high > 5 ? -14 : 0)), 0];
    return [0, 0, i % 420 > 180 ? 1 : 0];
  };

  // ---- one picture, and how far off each point of it is ----
  const make = (inner, format, w, h) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, format, gl.TEXTURE_2D, t, 0); return { t, f }; };
  const canvas = document.getElementById('view');
  b.step(0);
  const tools = (b.arrive ??= (() => {
    const color = make(gl.RGBA8, gl.COLOR_ATTACHMENT0, W, H), depth = make(gl.DEPTH_COMPONENT32F, gl.DEPTH_ATTACHMENT, canvas.width, canvas.height), away = make(gl.R32F, gl.COLOR_ATTACHMENT0, W, H);
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }'], [gl.FRAGMENT_SHADER, 'precision highp float; precision highp sampler2D; uniform sampler2D depth; out float away; void main() { ivec2 at = ivec2(gl_FragCoord.xy) * 2; away = max(max(texelFetch(depth, at, 0).r, texelFetch(depth, at + ivec2(1, 0), 0).r), max(texelFetch(depth, at + ivec2(0, 1), 0).r, texelFetch(depth, at + 1, 0).r)); }']]) { const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\n${text}`); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p, 'depth'), 15);
    return { color, depth, away, p };
  })());
  const colors = (into) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tools.color.f);
    gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tools.color.f);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, into);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const depths = (into) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.picture.into);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tools.depth.f);
    gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, tools.depth.t);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tools.away.f);
    gl.viewport(0, 0, W, H);
    gl.useProgram(tools.p);
    for (const what of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE]) gl.disable(what);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.readPixels(0, 0, W, H, gl.RED, gl.FLOAT, into);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  };

  // ---- the list, less the ship and all that moves of itself ----
  // each thing by what draws it, with where it stands on the turning world
  const radii = new Map();
  const reach = (id) => {
    const kept = r.kept.get(id) ?? r.sizes?.get(id);
    if (typeof kept === 'number') return kept;
    if (!radii.has(id) || radii.get(id)[0] !== kept) { let m = 0; if (kept) for (let i = 0; i < kept[1].length; i += kept[0]) m = Math.max(m, Math.hypot(kept[1][i], kept[1][i + 1], kept[1][i + 2])); radii.set(id, [kept, m]); }
    return radii.get(id)[1];
  };
  const LOOSE = new Set([3, 4, 5, 11, 17, 30, 31, 32, 40]);
  const first = new Map(), OF_WORLD = (id) => id > 100 || [8, 9, 10, 14, 15, 16].includes(id), owner = (d, at) => (OF_WORLD(d[at]) ? d[at + EXTRA + 22] : -1);
  let world = null, before = new Map(), arrivals = [], still = new Map();
  /** What a draw is to be called. */
  const called = (id, at, d) => (id === 8 ? 'ground' : id === 9 ? 'flood' : id === 14 ? 'sky' : id === 15 ? 'clouds' : id === 10 ? 'air' : id === 16 ? (d[at + 6] > 0 ? 'growth' : 'built') : id > 100 ? `effect ${id - 100}` : 'space');
  const real = (b.realRender ??= r.render);
  let list = null, frameOf = null;
  r.render = (d, n, s) => {
    list = [d.slice(0, n * STRIDE), n];
    frameOf = { ...s };
  };
  /** The frame's list as it is measured. */
  const second = r.looksAnew?.();
  const quiet = () => {
    const [d, n] = list, kept = new Float32Array(n * STRIDE), whose = [];
    let k = 0;
    world = null;
    for (let i = 0; i < n; i++) if (d[i * STRIDE] === 8 && d[i * STRIDE + EXTRA] === kind && d[i * STRIDE + EXTRA + 1] === 0) { world ??= d.slice(i * STRIDE + 8, i * STRIDE + 24); }
    for (let i = 0; i < n; i++) if (OF_WORLD(d[i * STRIDE]) && !first.has(owner(d, i * STRIDE))) first.set(owner(d, i * STRIDE), Float32Array.of(...d.subarray(i * STRIDE + 80, i * STRIDE + 112), d[i * STRIDE + EXTRA + 15]));
    // how much of each thing the renderer shows: it brings in slowly what is put on the list all at once
    const shown = new Map();
    if (second) { const { list: u, count } = second.unfold(d, n, frameOf, canvas.height); for (let i = 0; i < count; i++) { const at = i * STRIDE, id = u[at + 1] >= 2e6 ? u[at + 1] - (u[at + 1] % 4) : u[at + 1], key = `${u[at]}:${id}:${u[at + 20].toFixed(2)}`; shown.set(key, Math.max(shown.get(key) ?? 0, u[at + 27])); } }
    const standing = new Map();
    const now = new Map(), seen = new Map(), T = world && [world[12], world[13], world[14]];
    for (let i = 0; i < n; i++) {
      const at = i * STRIDE, id = d[at];
      if (LOOSE.has(id)) continue;
      const what = called(id, at, d);
      if (world && (id === 16 || id > 100) && !(d[at + 6] > 0)) {
        // where it stands in the world's own frame: what has moved since moves of itself
        const m = d.subarray(at + 8, at + 24), rel = [m[12] - T[0], m[13] - T[1], m[14] - T[2]], own = [0, 4, 8].map((c) => rel[0] * world[c] + rel[1] * world[c + 1] + rel[2] * world[c + 2]);
        const turned = [0, 4, 8].flatMap((c) => [0, 4].map((q) => m[q] * world[c] + m[q + 1] * world[c + 1] + m[q + 2] * world[c + 2]));
        const nth = seen.get(`${id}:${d[at + 1]}`) ?? 0, key = `${id}:${d[at + 1]}:${nth}`;
        seen.set(`${id}:${d[at + 1]}`, nth + 1);
        const size = reach(d[at + 1]) * Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])), off = Math.max(size, Math.hypot(m[12], m[13], m[14]));
        now.set(key, { what, mesh: d[at + 1], px: (size / off) * 2 * frameOf.lens[1] * 360, alpha: second ? shown.get(`${id}:${d[at + 1]}:${d[at + 20].toFixed(2)}`) ?? 0 : d[at + 27], of: `${id}:${d[at + 1]}`, own, near: Math.max(1.5 * d[at + EXTRA + 3], size * 0.5) });
        if (id > 100) continue;
        // it moves of itself if one like it stood close by a moment ago, and none just here. (They
        // are not told apart by their order: that changes whenever one of them comes or goes)
        const here = own.concat(turned), gap = (o, from, to) => Math.max(...here.slice(from, to).map((v, j) => Math.abs(v - o[from + j]))), had = (still.get(d[at + 1]) ?? []).filter((o) => gap(o, 0, 3) < 2 * d[at + EXTRA + 3]);
        (standing.get(d[at + 1]) ?? standing.set(d[at + 1], []).get(d[at + 1])).push(here);
        if (had.length && !had.some((o) => gap(o, 0, 9) < 0.002)) moving.add(d[at + 1]);
        if (moving.has(d[at + 1])) continue;
      } else if (id > 100) continue;
      kept.set(d.subarray(at, at + STRIDE), k * STRIDE);
      // (the clocks that its world sends along, and how high its flood stands)
      const clocks = first.get(owner(d, at));
      if (clocks) { kept.set(clocks.subarray(0, 32), k * STRIDE + 80); kept[k * STRIDE + EXTRA + 15] = clocks[32]; }
      whose.push(what);
      k++;
    }
    still = standing;
    if (tick > 5) for (const it of now.values()) if (![...before.values()].some((o) => o.of === it.of && Math.hypot(...sub(o.own, it.own)) < it.near) && it.px * Math.min(1, it.alpha) > 6) arrivals.push({ ...it, t: tick / 60, high });
    before = now;
    return { kept, k, whose };
  };
  /** The ship from the eye, in space. */
  const shipOf = () => { const [d, n] = list; for (let i = 0; i < n; i++) if (d[i * STRIDE] === 30) return [...d.subarray(i * STRIDE + 20, i * STRIDE + 23)]; return [0, 0, -1]; };
  const moving = new Set();
  const time = { time: null };

  // ---- the flight ----
  const ring = [], parts = new Float64Array(144);
  let tick = 0, high = Infinity;
  const total = {}, moments = [], jumps = [];
  /** Lays the picture now over one before. Fills `sum` for each part, and says how much of the whole came. */
  function compare(now, then, tol, mask) {
    const sum = new Float64Array(144), P = now.world, Q = then.world, S = now.s, L = S.lens, V = S.view, S2 = then.s, L2 = S2.lens, V2 = S2.view, a = now.rgb, c = then.rgb, far = 1.35 * now.radius;
    let all = 0, sky_ = 0;
    // the way to the ship, now and then, and how wide the window round it is
    const to = (f) => { const v = f.ship, n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n, Math.cos(Math.min(1.2, Math.atan((0.45 * f.unit) / n)))]; }, A = to(now), B = to(then);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, z = now.z[i];
      const w = z > 0 ? 0.008 / z : 1e9;
      let vx = (((x + 0.5) / W) * 2 - 1 + L[2]) * w / L[0], vy = (((y + 0.5) / H) * 2 - 1 + L[3]) * w / L[1], vz = -w;
      // out of the view (its rows are the camera's axes), then into the world's own frame
      let px = V[0] * vx + V[1] * vy + V[2] * vz, py = V[3] * vx + V[4] * vy + V[5] * vz, pz = V[6] * vx + V[7] * vy + V[8] * vz;
      // (another world, or what flies about in space, goes its own way: only what stands on
      // this one is followed, and the sky)
      let sky = z === 0;
      const n1 = Math.hypot(px, py, pz);
      if ((px * A[0] + py * A[1] + pz * A[2]) / n1 > A[3] || (!sky && w < 2 * now.unit)) continue;
      if (!sky) {
        if (!P || !Q) continue;
        const ox = px - P[12], oy = py - P[13], oz = pz - P[14];
        if (ox * ox + oy * oy + oz * oz < far * far) {
          const lx = ox * P[0] + oy * P[1] + oz * P[2], ly = ox * P[4] + oy * P[5] + oz * P[6], lz = ox * P[8] + oy * P[9] + oz * P[10];
          px = Q[0] * lx + Q[4] * ly + Q[8] * lz + Q[12]; py = Q[1] * lx + Q[5] * ly + Q[9] * lz + Q[13]; pz = Q[2] * lx + Q[6] * ly + Q[10] * lz + Q[14];
        } else continue;
      }
      const n2 = Math.hypot(px, py, pz);
      if ((px * B[0] + py * B[1] + pz * B[2]) / n2 > B[3]) continue;
      const ux = V2[0] * px + V2[3] * py + V2[6] * pz, uy = V2[1] * px + V2[4] * py + V2[7] * pz, uz = V2[2] * px + V2[5] * py + V2[8] * pz;
      if (uz > -1e-6) continue;
      const sx = ((ux * L2[0]) / -uz - L2[2] + 1) * 0.5 * W, sy = ((uy * L2[1]) / -uz - L2[3] + 1) * 0.5 * H;
      const jx = Math.floor(sx), jy = Math.floor(sy);
      if (jx < 1 || jy < 1 || jx > W - 2 || jy > H - 2) continue;
      const j = jy * W + jx;
      // something nearer stood before it then: it was hidden, and is not new
      let near_ = 0;
      for (const o of [j, j - 1, j + 1, j - W, j + W]) near_ = Math.max(near_, then.z[o]);
      if (!sky && near_ > (0.008 / -uz) * 1.03) continue;
      if (sky && near_ > 0) continue;
      let worst = 0;
      for (let q = 0; q < 3; q++) {
        let lo = 255, hi = 0;
        for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx < 2; dx++) { const v = c[(j + dy + dx) * 4 + q]; if (v < lo) lo = v; if (v > hi) hi = v; }
        const v = a[i * 4 + q], over = v > hi ? v - hi : lo - v;
        if (over > worst) worst = over;
      }
      if (worst <= tol) continue;
      worst -= tol;
      if (sky) { sky_ += worst; continue; }
      sum[Math.floor((y * 9) / H) * 16 + Math.floor((x * 16) / W)] += worst;
      all += worst;
      if (mask) mask[i] = worst;
    }
    for (let q = 0; q < 144; q++) sum[q] /= (W * H) / 144;
    return { sum, all: all / (W * H) / 255, sky: sky_ / (W * H) / 255 };
  }
  const paint = (l, more = {}) => real(l.kept, l.k, { ...frameOf, time: time.time ??= frameOf.time, tide: time.tide ??= frameOf.tide, ...more });
  const without = (l, what) => { const kept = new Float32Array(l.kept.length); let k = 0; for (let i = 0; i < l.k; i++) if (l.whose[i] !== what) kept.set(l.kept.subarray(i * STRIDE, i * STRIDE + STRIDE), k++ * STRIDE); return { kept, k, whose: [] }; };
  const frames = low ? 1500 : 3000, scratch = new Uint8Array(W * H * 4);
  clock.hold();
  let began = clock.real();
  for (let i = 0; i < 90; i++) { clock.tick(1000 / 60); b.step(0); await new Promise((q) => setTimeout(q, 12)); }
  began = clock.real();
  let settled = 0, came = null, uploads = 0;
  const wasTile = r.tile;
  r.tile = (...a) => { uploads++; wasTile(...a); };
  for (tick = 0; tick < frames; tick++) {
    hands = steer(tick);
    clock.tick(1000 / 60);
    b.step(1 / 60);
    const d = look();
    high = d.altitude / far.scale;
    const l = quiet();
    paint(l);
    const f = ring.length > LAG ? ring.shift() : { rgb: new Uint8Array(W * H * 4), z: new Float32Array(W * H) };
    Object.assign(f, { world: world && world.slice(), radius: far.radius, s: { lens: [...frameOf.lens], view: frameOf.view.slice() }, ship: list[0].length ? shipOf() : [0, 0, -1], unit: far.scale, uploads });
    colors(f.rgb);
    depths(f.z);
    ring.push(f);
    if (ring.length > 1) {
      const one = compare(f, ring.at(-2), 6), most = Math.max(...one.sum);
      jumps.push({ t: tick / 60, high, most, part: one.sum.indexOf(most), i: jumps.length });
    }
    if (tick % LAG === 0 && ring.length > LAG) {
      const mask = new Float32Array(W * H), got = compare(f, ring[0], 8, mask);
      // whose it is: what is not the same without it
      const whose = new Uint8Array(W * H), kinds = ['growth', 'built', 'clouds', 'flood', 'sky', 'air'].filter((w) => l.whose.includes(w)), by = {};
      if (got.all > 0.00002) {
        kinds.forEach((w, n) => { paint(without(l, w)); colors(scratch); for (let i = 0; i < W * H; i++) if (mask[i] && !whose[i] && Math.abs(scratch[i * 4] - f.rgb[i * 4]) + Math.abs(scratch[i * 4 + 1] - f.rgb[i * 4 + 1]) + Math.abs(scratch[i * 4 + 2] - f.rgb[i * 4 + 2]) > (w === 'air' || w === 'sky' || w === 'clouds' ? 60 : 12)) whose[i] = n + 1; });
        paint(l, { plain: true });
        colors(scratch);
        for (let i = 0; i < W * H; i++) if (mask[i]) {
          const w = whose[i] ? kinds[whose[i] - 1] : f.z[i] === 0 ? 'space' : Math.abs(scratch[i * 4] - f.rgb[i * 4]) + Math.abs(scratch[i * 4 + 1] - f.rgb[i * 4 + 1]) + Math.abs(scratch[i * 4 + 2] - f.rgb[i * 4 + 2]) > 6 ? 'ground, near square' : 'ground';
          by[w] = (by[w] ?? 0) + mask[i] / (W * H) / 255;
        }
        for (const [w, v] of Object.entries(by)) total[w] = (total[w] ?? 0) + v;
      }
      const most = Math.max(...got.sum);
      moments.push({ t: tick / 60, high, all: got.all, sky: got.sky, most, part: got.sum.indexOf(most), by, tiles: f.uploads - ring[0].uploads });
      if (pictures && got.all > 0.0002) {
        // the worst few are kept: before, after, and what came
        const kept = (moments.kept ??= []);
        if (kept.length < 4 || got.all > kept.at(-1).all) {
          const show = (rgb) => { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let q = 0; q < 4; q++) im.data[(y * W + x) * 4 + q] = q === 3 ? 255 : rgb[((H - 1 - y) * W + x) * 4 + q]; g.putImageData(im, 0, 0); return c.toDataURL(); };
          const lit = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { const v = Math.min(255, mask[i] * 5); lit[i * 4] = v; lit[i * 4 + 1] = v; lit[i * 4 + 2] = v; }
          const near_ = kept.findIndex((k) => Math.abs(k.t - tick / 60) < 0.7);
          if (near_ >= 0 && kept[near_].all >= got.all) { /* the same moment, already there */ } else {
            if (near_ >= 0) kept.splice(near_, 1);
            kept.push({ t: tick / 60, all: got.all, shots: [show(ring[0].rgb), show(f.rgb), show(lit)] });
            kept.sort((p, q) => q.all - p.all);
            kept.length = Math.min(4, kept.length);
          }
        }
      }
    }
    // never ahead of the clock on the wall, or a worker would seem slower than it is
    const ahead = ((tick + 1) * 1000) / 60 - (clock.real() - began);
    await new Promise((q) => setTimeout(q, Math.max(0, Math.min(17, ahead))));
    if (!low && high < 9) { if (++settled > 45) break; }
  }
  r.render = real;
  r.tile = wasTile;
  jumps.forEach((f, i) => { const round = [i - 2, i - 1, i + 1, i + 2].map((j) => jumps[j]?.most ?? 0); f.out = f.most - Math.max(...round); });
  return { seconds: tick / 60, came: moments.reduce((a, m) => a + m.all, 0), sky: moments.reduce((a, m) => a + m.sky, 0), total, jumps: [...jumps].sort((a, c) => c.out - a.out).slice(0, 3), moments: [...moments].sort((a, c) => c.all - a.all).slice(0, 6), arrivals, kept: moments.kept ?? [], rough: moments.map((m) => [+m.t.toFixed(1), +m.high.toFixed(0), +(m.all * 100).toFixed(2)]) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await turn(1);
  const server = given ? null : spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const url = given ?? await new Promise((done) => server.stdout.once('data', (d) => done(String(d).trim())));
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { console.log(String(e.stack ?? e).slice(0, 900)); process.exit(1); });
  page.on('console', (m) => { if (m.type() === 'error') { console.log(m.text().slice(0, 1500)); process.exit(1); } });
  await page.addInitScript(heldClock);
  await page.goto(`${url}?seed=20261127`);
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
  if (out) mkdirSync(out, { recursive: true });
  const where = (m) => `${(m.t).toFixed(1)} s, ${m.high > 1e6 ? 'in space' : `${m.high.toFixed(0)} km up`}, ${['left', 'left of the middle', 'middle', 'right of the middle', 'right'][Math.floor((m.part % 16) / 3.21)]} ${['at the bottom', 'below', 'level', 'above', 'at the top'][Math.floor(Math.floor(m.part / 16) / 1.81)]}`;
  const share = (by) => Object.entries(by).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([w, v]) => `${w} ${(v * 100).toFixed(2)}`).join(', ');
  for (const name of flights) {
    const got = await page.evaluate(watch, [name, !!out]);
    console.log(`${name}: ${got.seconds.toFixed(0)} s, came ${got.came.toFixed(3)}, sky ${got.sky.toFixed(3)}, jump ${got.jumps[0]?.out.toFixed(1)} of 255 (${got.jumps[0] ? where(got.jumps[0]) : ''})`);
    console.log(`    who: ${Object.entries(got.total).sort((a, c) => c[1] - a[1]).map(([w, v]) => `${w} ${v.toFixed(3)}`).join(', ')}`);
    for (const m of got.moments.slice(0, 5)) console.log(`    ${(m.all * 100).toFixed(2)}% at ${where(m)}: ${share(m.by)}${m.tiles ? `; ${m.tiles} tiles` : ''}`);
    if (listed) for (const a of got.arrivals.sort((p, q) => q.px * q.alpha - p.px * p.alpha).slice(0, 14)) console.log(`      put on the list at ${a.px.toFixed(0)} pixels, ${(a.alpha * 100).toFixed(0)}% there: ${a.what} mesh ${a.mesh}, ${a.t.toFixed(1)} s, ${a.high.toFixed(0)} km up`);
    got.kept.forEach((k, i) => k.shots.forEach((u, j) => writeFileSync(`${out}/${name}-${i}-${'abc'[j]}.png`, Buffer.from(u.split(',')[1], 'base64'))));
  }
  await browser.close();
  server?.kill();
  process.exit(0);
}
