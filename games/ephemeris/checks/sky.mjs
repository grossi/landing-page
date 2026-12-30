// What the hole bends is a sky painted for it, worlds and all. Here the real renderer
// draws the real game on a WebGL that only keeps count: no GPU, some seconds.
// And a planet that is before the sun hides it, from under a world's sky as from over it.
//   node checks/sky.mjs
import { finish, say } from '../tools/common.mjs';
import { HEAD, PROGRAM, STRIDE } from '../web/layout.js';
import { Game, e } from './core.mjs';
import { toward } from './gates.mjs';

globalThis.location = { search: '' };
const { createRenderer } = await import('../web/gl.js'), { read, sceneOf } = await import('../web/state.js');
const numbers = new Map();
/** The number of a constant of WebGL's: any will do, if those that are counted, as TEXTURE3 is, lie in a row. */
const C = (name) => {
  const [, row, nth] = /^(TEXTURE|COLOR_ATTACHMENT)(\d+)$/.exec(name) ?? [name, name, 0];
  if (!numbers.has(row)) numbers.set(row, 4096 + 64 * numbers.size);
  return numbers.get(row) + Number(nth);
};
const calls = { list: [], on: false };
function mockGL() {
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
function open(g, w = 1280, h = 720) {
  const gl = mockGL(), r = createRenderer({ width: w, height: h, getContext: () => gl });
  r.noise(new Float64Array(65536));
  while (!r.warm(8));
  let frames = 0;
  g.on = { mesh: r.upload };
  return { r,
    /** One frame of game and picture, as host.js does. */
    step(dt, x = 0, y = 0, burn = false) {
      const s = g.frame(dt, x, y, burn, w, h);
      frames++;
      r.render(g.list(), g.draws, sceneOf(read(s), w, h, { ratio: 1, now: frames / 60, frame: frames }));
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

// what every program was told last: a uniform is sent only when it changes
const told = new Map();
/** What each draw that `work` makes was told: the uniforms of its program, by name. */
function drawsOf(work) {
  calls.list = [];
  calls.on = true;
  work();
  calls.on = false;
  const draws = [];
  let program = null;
  for (const [name, a, ...rest] of calls.list) {
    if (name === 'useProgram') program = a;
    else if (/^draw(Arrays|Elements)/.test(name)) draws.push({ ...told.get(program) });
    else if (name.startsWith('uniform') && a) {
      const [v, from = 0, many] = name.startsWith('uniformMatrix') ? rest.slice(1) : rest;
      told.set(a.p, { ...told.get(a.p), [a.n]: v?.length ? [...v.slice(from, many ? from + many : undefined)] : rest });
    }
  }
  return draws;
}
const { STAR, GROUND, MOON } = PROGRAM;
for (const search of ['', '?depth=log']) {
  location.search = search;
  const g = new Game('20261127');
  let v;
  g.start(1, -1);
  drawsOf(() => { v = open(g); v.step(1 / 60); });
  /** From `up` planet radii over a world's day side: how many suns, planets and moons are drawn before something nearer, and how much of the sun its sky says is hidden. */
  const look = (name, up) => {
    const { x, y, z, radius } = g.text(4).find((p) => p.name === name), n = Math.hypot(x, y, z), side = [(-0.75 * x) / n, (-0.75 * y) / n + 0.65, (-0.75 * z) / n], m = Math.hypot(...side);
    e.eph_warp(g.h, ...[x, y, z].map((c, k) => c + (side[k] / m) * radius * (1 + up)), 0, 0, 0);
    drawsOf(() => v.step(0));
    const draws = drawsOf(() => v.step(0)), list = g.list(), balls = [];
    for (let at = 0; at < g.draws * STRIDE; at += STRIDE) {
      if (![STAR, GROUND, MOON].includes(list[at]) || list[at + HEAD.blend]) continue;
      const place = [...list.slice(at + HEAD.place, at + HEAD.place + 3)], u = draws.find((d) => d.depthBy && d.model && place.every((c, k) => d.model[12 + k] === c)), away = Math.hypot(...place);
      if (u) balls.push({ star: list[at] === STAR, out: list[at + HEAD.mode] >= 8, away, depth: search ? u.depthFrom[0] + Math.log2(1 + away) * u.depthBy[0] : -u.depth[1] / away });
    }
    balls.sort((a, b) => a.away - b.away);
    return { many: balls.length, out: balls.some((b) => b.star && b.out), wrong: balls.filter((b, i) => balls.slice(0, i).some((a) => a.depth >= b.depth)).length, hides: draws.find((d) => d.hides)?.hides[0] };
  };
  const under = look('IMBORA-3', 0.2), over = look('IMBORA-3', 0.6), low = look('IMBORA-3', 0.05), bare = look('ALKMIR-1', 0.05);
  const how = search ? ', by the logarithm' : '';
  say(under.out && !over.out && under.many > 5 && !under.wrong && !over.wrong, `what is nearer hides the sun under a sky and over it: ${under.wrong} and ${over.wrong} of ${under.many} drawn before what is nearer${how}`);
  say(low.hides > 0.2 && bare.hides === 0, `and the sky knows how much of the sun it hides: ${low.hides?.toFixed(2)}, and ${bare.hides} where nothing is before it${how}`);
}
finish();
