// What the hole bends is a sky painted for it, worlds and all. Here the real renderer
// draws the real game on a WebGL that only keeps count: no GPU, some seconds.
//   node checks/sky.mjs
import { Game, e } from './core.mjs';
import { toward } from './gates.mjs';

globalThis.location = { search: '' };
const { createRenderer } = await import('../web/gl.js');
const names = new Map(); let next = 4096;
const C = (n) => { if (!names.has(n)) { const b = n.replace(/\d+$/, ''); if (/^(TEXTURE|COLOR_ATTACHMENT)\d+$/.test(n)) { if (!names.has(b + '#')) { names.set(b + '#', next); next += 64; } return names.get(b + '#') + Number(n.slice(b.length)); }
  names.set(n, next); next += 64; } return names.get(n); };
const calls = { list: [], on: false };
function mockGL() {
  const st = { fb: {}, depthMask: true, unit: 0, tex: {}, prog: null };
  let id = 1;
  const fn = {
    getExtension: (n) => (/lose/i.test(n) || /timer/.test(n) ? null : new Proxy({ clipControlEXT() {} }, { get: (t, k) => t[k] ?? C(`${n}.${String(k)}`) })),
    getProgramParameter: (p, k) => (k === C('ACTIVE_UNIFORMS') ? p.uniforms.length : true),
    getActiveUniform: (p, i) => ({ name: p.uniforms[i] }),
    getUniformLocation: (p, n) => ({ p, n }),
    getSyncParameter: () => C('SIGNALED'), isContextLost: () => false, getParameter: () => 0,
    createProgram: () => ({ uniforms: [], src: '' }), createShader: () => ({}),
    shaderSource: (s, t) => { s.t = t; },
    attachShader: (p, s) => { const u = new Set(p.uniforms); for (const m of s.t.replace(/\/\/.*$/gm, '').matchAll(/uniform\s+(?:highp\s+|lowp\s+|mediump\s+)?\w+\s+([^;]+);/g)) for (const n of m[1].split(',')) u.add(n.trim().replace(/\[.*$/, '')); p.uniforms = [...u]; },
    fenceSync: () => ({}),
  };
  const gl = new Proxy({}, { get(_, k) {
    if (typeof k !== 'string') return undefined;
    if (/^[A-Z0-9_]+$/.test(k)) return C(k);
    return (...a) => {
      if (calls.on) calls.list.push([k, ...a]);
      if (fn[k]) return fn[k](...a);
      if (k.startsWith('create')) return { k: k.slice(6), id: id++ };
      return undefined;
    };
  } });
  return gl;
}
const S = 112;
function open(g, w = 1280, h = 720) {
  const gl = mockGL(), canvas = { width: w, height: h, getContext: () => gl };
  const r = createRenderer(canvas);
  r.noise(new Float64Array(65536));
  while (!r.warm(8));
  const p = (globalThis.PP ??= e.blood_alloc(900 * 448, 16) >>> 0);
  let frames = 0;
  // meshes go to the renderer
  g.drain = function () {
    this.scratch = globalThis.SCR ??= { v: e.blood_alloc(8 << 20, 16) >>> 0, i: e.blood_alloc(4 << 20, 16) >>> 0, h: e.blood_alloc(32, 16) >>> 0 };
    const { v, i, h: head } = this.scratch;
    while (e.eph_mesh_next(this.h, head, 5)) {
      const [id, stride, nv, ni, of] = new Uint32Array(e.memory.buffer, head, 5);
      e.eph_mesh_take(this.h, v, nv, i, ni);
      r.upload(id, stride, new Float32Array(e.memory.buffer, v, nv), new Uint32Array(e.memory.buffer, i, ni), of);
    }
    while (e.eph_terrain(this.h, v, 1859, i, 864) >= 0);
  };
  return { gl, r, canvas,
    list(count) { e.eph_draws(g.h, p, 900 * S); return new Float32Array(e.memory.buffer, p, count * S); },
    /** One frame of game and picture, as host.js does. */
    step(dt, x = 0, y = 0, burn = false) {
      const s = g.frame(dt, x, y, burn, w, h); frames++;
      const d = this.list(g.draws);
      const f = 1 / Math.tan((s[1] * Math.PI) / 360);
      r.render(d, g.draws, { lens: [f / (w / h), f, s[2], s[3]], view: new Float32Array(s.slice(4, 13)), time: s[13], tide: s[51], density: s[14], dark: s[15], terrain: s[33], ratio: 1, now: frames / 60, frame: frames,
        ground: s[40] > 0 ? { ship: [s[37], s[38], s[39]], scale: s[40], altitude: s[41], slide: [s[44], s[45]], sun: [s[48], s[49], s[50]] } : null });
      return s;
    } };
}
/** Sides of the sky painted while `work` runs. */
function painted(work) {
  calls.list = [];
  calls.on = true;
  work();
  calls.on = false;
  const first = C('TEXTURE_CUBE_MAP_POSITIVE_X');
  return calls.list.filter((c) => c[0] === 'framebufferTexture2D' && c[3] >= first && c[3] < first + 6).length;
}
let bad = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
const g = new Game('20261127'), v = open(g);

// among the worlds the hole is far off: it may cost next to nothing
g.start(0);
let sides = 0;
for (let i = 0; i < 1200; i++) {
  const p = g.text(4).find((q) => q.name.includes(['TAUALK', 'MIRKHE'][Math.floor(i / 600)])), s = toward(g.debug(), [p.x, p.y, p.z]);
  sides += painted(() => v.step(1 / 60, s.x, s.y, s.off < 0.4));
}
say(sides <= 1200 / 6 + 12, `among the worlds a side of the sky is painted ${(sides / 1200).toFixed(2)} times a frame`);

// in by several ways, and home again: worlds are on the sky, and stay there over the edge
let entries = 0, peopled = 0, kept = 0, most = 0;
for (const dir of [[1, 0.13, 0], [-1, 0.13, 0], [0, 0.13, -1], [0.2, 1, 0.1]]) {
  g.start(1, -1);
  for (let i = 0; i < 5; i++) v.step(1 / 60);
  for (const home of [true, false]) {
    if (home) { e.eph_warp(g.h, -47000, 22300, -67000, -67000, 22300, -67000); v.step(1 / 60); }
    const m = g.debug().mouth, R = g.raw()[81], n = Math.hypot(...dir);
    e.eph_warp(g.h, ...m.map((x, k) => x + (dir[k] / n) * 3.4 * R), ...m);
    for (let i = 0; i < 20; i++) v.step(1 / 60);

    for (let i = 0; i < 900; i++) {
      const before = [...v.r.skies].sort((a, b) => b.used - a.used).find((k) => k.peopled);
      most = Math.max(most, painted(() => v.step(1 / 60)));
      if (g.debug().side === 2) {
        entries++;
        if (before) peopled++;
        for (let k = 0; k < 12; k++) v.step(1 / 60);
        if (before && v.r.skies.includes(before) && before.painted >= 6 && before.peopled) kept++;
        break;
      }

    }
    for (let i = 0; i < 600 && g.debug().side === 2; i++) v.step(1 / 60);
    for (let i = 0; i < 30; i++) v.step(1 / 60);
  }
}
say(entries === 8 && peopled === 8, `there are worlds on the sky that is bent: on ${peopled} of ${entries} ways in`);
say(kept === peopled, `and they are still there behind a ship that has gone over the edge: on ${kept} of ${peopled}`);
say(most <= 2, `never more than ${most} sides are painted in a frame near the hole`);
process.exit(bad ? 1 : 0);
