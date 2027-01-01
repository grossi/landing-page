// Flies as a player does, by the day and not by hand, and looks for what the picture does that no motion explains.
//   node tools/eyes.mjs OUT_DIR [--size 1920x1080] [--root DIR] [--each 0.5] [--most 24] [--beside 2] FLIGHT.json | '[{...}]'
//
// A flight: { name, day, touch, legs: [...] }. It begins at home as Play does. The legs, one after another:
// A home world goes by its number, 0 to 6: its name is another each day.
//   { warp: "NAME" | 0..6 | {planet}, radii: 3.5, side: [x,y,z] }  put the ship there, looking at it
//   { park: [world, lat, lon, km, heading, pitch] }
//   { to: "NAME", until: km over it, most: s }              on the burn, as straight as a hand steers
//   { low: s, high: km, burn: share, weave: 0..1 }          along the ground, up and down with it
//   { stop: s }   { look: s, by: 0.004 }                    S held; then the mouse looks about
//   { drift: s }  { burn: s, x, y }                         hands off; or held just so
//   { up: s }                                               away from the ground on the burn
//
// `film: [[from, to], ...]` in a flight saves every picture of those seconds, and ends with the last.
//
// Every picture is laid over the last one. A point of it counts for as much as it differs from all that is
// within a pixel of where it was: on the world at hand, standing in space, infinitely far, or going along with the
// ship; the least of these. That is summed over squares of 16 pixels. Motion gives a square about the same from
// frame to frame; what pops or flickers gives one of them far more than those before and after. Fifteen frames
// apart it is done once more (`came`), for what comes in a fifth of a second and not at once.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { heldClock } from './arrive.mjs';
import { drawn, launch, openGame, serve } from './browser.mjs';
import { args, option } from './common.mjs';
import { turn } from './turn.mjs';

const size = option('--size', '1920x1080').split('x').map(Number), root = option('--root'), each = Number(option('--each', 0.5)), beside = Number(option('--beside', 2)), most = Number(option('--most', 24));
const [out, given] = args;
if (!given) throw new Error('usage: node tools/eyes.mjs OUT_DIR FLIGHTS');
const flights = JSON.parse(given.trim().startsWith('[') ? given : readFileSync(given, 'utf8'));
mkdirSync(out, { recursive: true });

/** One flight, in the page. */
const watch = async ({ legs, each, most, film = [] }) => {
  const b = window.__EPHEMERIS_BLOOD, clock = window.__clock, { exports: e, game } = b, r = b.renderer, gl = r.gl, canvas = document.getElementById('view');
  const { HEAD, PLANET, PROGRAM, STRIDE } = await import('/arcade/ephemeris/layout.js');
  const { read } = await import('/arcade/ephemeris/state.js');
  b.stop();
  b.pin(1);
  b.step(0); // (the picture is as large as it will be only from the next one on)
  gl.invalidateFramebuffer = () => {};
  const names = Object.fromEntries(Object.entries(PROGRAM).map(([k, v]) => [v, k.toLowerCase()]));
  const sub = (a, c) => a.map((v, i) => v - c[i]), add = (a, c, k = 1) => a.map((v, i) => v + c[i] * k), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], len = (a) => Math.hypot(...a), unit = (a) => { const n = len(a) || 1; return a.map((v) => v / n); };
  const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const look = () => b.module.debug(game);

  // ---- what the renderer is asked for ----
  let drew = false, list = null, scene = null, work = {};
  const real = r.render, looks = r.looksAnew();
  r.render = (d, n, s) => { drew = true; list = [d.slice(0, n * STRIDE), n]; scene = { ...s, lens: [...s.lens], view: s.view.slice() }; real(d, n, s); };
  for (const name of ['tile', 'nearBlock', 'skinFace', 'skinDone', 'kitMesh', 'kitDrop', 'upload', 'dropSkin']) { const own = r[name]; if (typeof own === 'function') r[name] = (...a) => { work[name] = (work[name] ?? 0) + 1; return own(...a); }; }

  // (the numbers of the frame, as the page got them)
  const last_ = { numbers: null }, own_ = b.module.frame;
  b.module.frame = (...a) => { const got = own_(...a); last_.numbers = got.numbers.slice(0, 53).map((v) => +v.toFixed(5)); return got; };

  // ---- pictures ----
  const W = canvas.width, H = canvas.height, CW = Math.floor(W / 16), CH = Math.floor(H / 16);
  gl.getExtension('EXT_color_buffer_float');
  // (units of the tool's own: what the game has bound stays bound, or its next picture would lack it)
  const FREE = 16;
  const texture = (inner, mips = 1) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + FREE + 4); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mips, inner, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
  const target = (inner, at, mips, level = 0, t = texture(inner, mips)) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, level); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f }; };
  const shot = () => ({ c: target(gl.RGBA8, gl.COLOR_ATTACHMENT0), z: target(gl.DEPTH_COMPONENT32F, gl.DEPTH_ATTACHMENT) });
  const ring = Array.from({ length: 8 }, shot), old = shot(), diff = target(gl.RGBA16F, gl.COLOR_ATTACHMENT0, 5), cells = target(gl.RGBA16F, gl.COLOR_ATTACHMENT0, 5, 4, diff.t), [kept, keptWent] = [0, 1].map(() => Array.from({ length: 8 }, () => target(gl.RGBA16F, gl.COLOR_ATTACHMENT0)));
  const program = (() => {
    const p = gl.createProgram(), sh = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\n${text}`); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); };
    sh(gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }');
    sh(gl.FRAGMENT_SHADER, `precision highp float; precision highp sampler2D;
      uniform sampler2D c1, c0, z1, z0; uniform vec4 L1, L0; uniform mat3 V1, V0; uniform vec3 gone; uniform mat4 P1, P0; uniform float reach; uniform bool late;
      out vec4 o; const vec2 S = vec2(${W}., ${H}.);
      // where a point (from the eye now, in space) was in the picture before, and how far off
      vec3 was(vec3 q) { vec3 u = V0 * q; if (u.z > -1e-6) return vec3(-1.); return vec3(((u.xy * L0.xy) / -u.z - L0.zw + 1.) * .5 * S, -u.z); }
      float off(vec3 c, vec3 at) {
        ivec2 j = ivec2(floor(at.xy)); if (j.x < 1 || j.y < 1 || j.x > int(S.x) - 2 || j.y > int(S.y) - 2) return 0.;
        vec3 lo = vec3(1.), hi = vec3(0.);
        for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec3 k = texelFetch(c0, j + ivec2(x, y), 0).rgb; lo = min(lo, k); hi = max(hi, k); }
        vec3 d = max(max(c - hi, lo - c), 0.); return max(d.r, max(d.g, d.b));
      }
      bool hid(vec3 at, bool solid) {
        ivec2 j = ivec2(floor(at.xy)); if (at.z < 0. || j.x < 2 || j.y < 2 || j.x > int(S.x) - 3 || j.y > int(S.y) - 3) return true;
        float near = 0.; for (int y = -2; y < 3; y++) for (int x = -2; x < 3; x++) near = max(near, texelFetch(z0, j + ivec2(x, y), 0).r);
        return solid ? near > .008 / at.z * 1.03 : near > 0.;
      }
      void main() {
        ivec2 i = ivec2(gl_FragCoord.xy); vec3 c = texelFetch(c1, i, 0).rgb; float z = texelFetch(z1, i, 0).r;
        float w = z > 0. ? .008 / z : 1e9; vec2 n = gl_FragCoord.xy / S * 2. - 1.;
        vec3 q = transpose(V1) * vec3((n + L1.zw) * w / L1.xy, -w); bool world = false; vec3 a = q + gone, g = a;
        if (reach > 0. && z > 0.) { vec3 d = q - P1[3].xyz; if (dot(d, d) < reach * reach) { world = true; mat3 A = mat3(P1); float k = dot(A[0], A[0]); vec3 l = transpose(A) * d / k; g = mat3(P0) * l + P0[3].xyz; } }
        if (late) {
          // only what was in sight then, in front of nothing nearer
          vec3 at = z > 0. ? was(world ? g : a) : was(q * 1e-6); ivec2 j = ivec2(floor(at.xy));
          if (at.z < 0. || j.x < 2 || j.y < 2 || j.x > int(S.x) - 3 || j.y > int(S.y) - 3) { o = vec4(0.); return; }
          float near = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) near = max(near, texelFetch(z0, j + ivec2(x, y), 0).r);
          if (z > 0. ? near > .008 / at.z * 1.03 : near > 0.) { o = vec4(0.); return; }
          float d = min(off(c, at), off(c, vec3(gl_FragCoord.xy, 1.))); o = vec4(max(d - .03, 0.)); return;
        }
        // (what something nearer hid is not new. What has gone is found by laying the pictures over each other the other way round)
        if (hid(z > 0. ? was(world ? g : a) : was(q * 1e-6), z > 0.)) { o = vec4(0.); return; }
        float d = off(c, vec3(gl_FragCoord.xy, 1.)); d = min(d, off(c, was(q * 1e-3))); d = min(d, off(c, was(a))); if (world) d = min(d, off(c, was(g)));
        o = vec4(max(d - .02, 0.));
      }`);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, at: Object.fromEntries(['c1', 'c0', 'z1', 'z0', 'L1', 'L0', 'V1', 'V0', 'gone', 'P1', 'P0', 'reach', 'late'].map((n) => [n, gl.getUniformLocation(p, n)])) };
  })();
  const take = (into) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into.c.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.picture.into); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into.z.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const sums = new Float32Array(CW * CH * 4);
  /** Lays the picture `now` over `then`; the mean of each square, of 255. */
  const compare = (now, then, late, keep) => {
    const u = program.at;
    gl.useProgram(program.p);
    [[now.c.t, 'c1'], [then.c.t, 'c0'], [now.z.t, 'z1'], [then.z.t, 'z0']].forEach(([t, name], i) => { gl.activeTexture(gl.TEXTURE0 + FREE + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[name], FREE + i); });
    gl.uniform4fv(u.L1, now.s.lens); gl.uniform4fv(u.L0, then.s.lens); gl.uniformMatrix3fv(u.V1, false, now.s.view); gl.uniformMatrix3fv(u.V0, false, then.s.view);
    gl.uniform3fv(u.gone, sub(now.eye, then.eye));
    const same = now.world && then.world && now.tag === then.tag;
    gl.uniform1f(u.reach, same ? now.reach : 0); gl.uniform1i(u.late, late ? 1 : 0);
    gl.uniformMatrix4fv(u.P1, false, now.world ?? new Float32Array(16)); gl.uniformMatrix4fv(u.P0, false, then.world ?? new Float32Array(16));
    gl.bindFramebuffer(gl.FRAMEBUFFER, diff.f); gl.viewport(0, 0, W, H);
    for (const what of [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(what);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (keep) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, diff.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, keep.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.activeTexture(gl.TEXTURE0 + FREE + 4); gl.bindTexture(gl.TEXTURE_2D, diff.t); gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cells.f); gl.readPixels(0, 0, CW, CH, gl.RGBA, gl.FLOAT, sums);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + FREE + i); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.enable(gl.DEPTH_TEST);
    const out = new Float32Array(CW * CH);
    for (let i = 0; i < out.length; i++) out[i] = sums[i * 4] * 255;
    return out;
  };
  const small = target(gl.RGBA8, gl.COLOR_ATTACHMENT0), pending = [];
  /** A picture as a file, all of it small or a part of it as it is; `mask` for what differs. It is read at once, and written behind the flight. */
  const save = (name, t, { x = 0, y = 0, w = W, h = H, to = w, mask = false } = {}) => {
    const tw = Math.min(to, w), th = Math.round((h * tw) / w), bytes = new Uint8ClampedArray(tw * th * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.f);
    if (mask) {
      const light = new Float32Array(w * h * 4);
      gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, light);
      for (let i = 0; i < w * h; i++) { bytes[i * 4] = bytes[i * 4 + 1] = bytes[i * 4 + 2] = Math.min(255, light[i * 4] * 1020); bytes[i * 4 + 3] = 255; }
    } else if (tw < w) {
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.f);
      gl.blitFramebuffer(x, y, x + w, y + h, 0, 0, tw, th, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, small.f);
      gl.readPixels(0, 0, tw, th, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    } else gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    pending.push((async () => {
      const full = new OffscreenCanvas(tw, th), c = new OffscreenCanvas(to, Math.round((h * to) / w)), g = c.getContext('2d');
      full.getContext('2d').putImageData(new ImageData(bytes, tw, th), 0, 0);
      g.translate(0, c.height); g.scale(1, -1); g.drawImage(full, 0, 0, c.width, c.height);
      const buffer = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.88 })).arrayBuffer());
      let text = ''; for (let i = 0; i < buffer.length; i += 32768) text += String.fromCharCode(...buffer.subarray(i, i + 32768));
      await window.__save(name, btoa(text));
    })());
  };

  // ---- the hands ----
  let hands = new Array(11).fill(0);
  b.input.read = () => hands;
  const spots = () => JSON.parse(b.text(2));
  const known = new Map();
  /** A named place as it is now: of two of a name the one that is nearest to where it was. */
  const find = (name) => { if (typeof name === 'number') { const w = spots()[1 + name]; known.set(w.name, [w.x, w.y, w.z]); return w; } const all = spots().filter((q) => q.name === name), from = known.get(name) ?? look().p; let best = null, off = Infinity; for (const q of all) { const f = Math.hypot(q.x - from[0], q.y - from[1], q.z - from[2]); if (f < off) { off = f; best = q; } } if (best) known.set(name, [best.x, best.y, best.z]); return best; };
  const steer = (d, aim) => { const v = unit(sub(aim, d.p)), x = dot(v, cross(d.nose, d.crown)), y = dot(v, d.crown), side = Math.hypot(x, y) || 1, a = Math.acos(Math.max(-1, Math.min(1, dot(v, d.nose)))); return [(x / side) * Math.min(1, a * 3), (y / side) * Math.min(1, a * 3)]; };
  /** The world at hand: its middle, from the list. */
  const under = () => { if (!list) return null; const [d, n] = list; for (let i = 0; i < n * STRIDE; i += STRIDE) if (d[i] === PROGRAM.GROUND && d[i + PLANET.tiled] > 0) return { at: i, tag: d[i + PLANET.tag], m: d.slice(i + HEAD.model, i + HEAD.model + 16), radius: d[i + PLANET.radius], unit: d[i + PLANET.unit], kind: d[i + PLANET.kind], seed: d[i + PLANET.seed] }; return null; };
  let eye = [0, 0, 0], leg = 0, legAt = 0, began = 0, tick = 0;
  const begin = async (l) => {
    if (l.warp !== undefined) { const p = typeof l.warp !== 'object' ? find(l.warp) : l.warp, side = unit(l.side ?? [0.5, 0.3, 0.8]), at = add([p.x, p.y, p.z], side, p.radius * (l.radii ?? 3.5)); if (p.name) known.set(p.name, [p.x, p.y, p.z]); e.eph_warp(game, ...at, p.x, p.y, p.z); if (l.off) { const d = look(), v = add(add(d.nose, cross(d.nose, d.crown), l.off[0]), d.crown, l.off[1]); e.eph_warp(game, ...at, ...add(at, v, 1000)); } }
    if (l.park) e.eph_park(game, ...l.park);
    // (whoever flies there has had the way to have it made)
    if (l.warp !== undefined || l.park) { const from = clock.real(); while (clock.real() - from < 25000 && !(clock.real() - from > 500 && b.whole())) { await pass(); b.step(0); } if (!b.whole()) said.push(`leg ${leg}: not whole after 25 s`); }
  };
  /** Lets the clock go on by a frame, with nothing flown. */
  const pass = async () => { clock.tick(1000 / 60); await new Promise((q) => setTimeout(q, 16)); };
  /** The hands for this frame, or null where the leg is over. */
  const pilot = (l, t, s) => {
    const h = new Array(11).fill(0), d = look(), w = under();
    if (l.warp !== undefined || l.park) return t > 0.5 ? null : h;
    const high = w ? d.altitude / w.unit : Infinity, up = w ? unit(sub(d.p, add(eye, [w.m[12], w.m[13], w.m[14]]))) : [0, 1, 0];
    if (l.to !== undefined) { const p = find(l.to); if (!p || t > (l.most ?? 90)) return null; const range = len(sub(d.p, [p.x, p.y, p.z])) - p.radius, k = Math.min(1, p.radius / 620); if (range < (l.until ?? 60) * k || (w && range < p.radius && high < (l.until ?? 60))) return null; const aim = add([p.x, p.y, p.z], unit(add(unit(sub(d.p, [p.x, p.y, p.z])), d.crown, l.aside ?? 0.35)), p.radius); [h[0], h[1]] = steer(d, aim); h[7] = l.coast && range < p.radius * l.coast ? 0 : 1; return h; }
    if (t > (l.low ?? l.stop ?? l.look ?? l.drift ?? l.burn ?? l.up)) return null;
    if (l.low) { const want = l.high ?? 4, level = unit(sub(d.nose, up.map((v) => v * dot(d.nose, up)))), climb = Math.max(-0.35, Math.min(0.5, (want - high) / Math.max(6, high * 0.8))); [h[0], h[1]] = steer(d, add(d.p, add(level, up, climb), 100)); h[0] = Math.max(-1, Math.min(1, h[0] + (l.weave ?? 0.25) * Math.sin(t * 0.55 + (l.phase ?? 0)))); h[7] = (t * 0.25) % 1 < (l.burn ?? 0.4) ? 1 : 0; return h; }
    if (l.stop) { h[8] = 1; return h; }
    if (l.look) { const k = l.by ?? 0.004; h[9] = k * Math.sin(t * 0.7 + 0.4); h[10] = k * 0.45 * Math.sin(t * 1.1); return h; }
    if (l.burn) { h[0] = l.x ?? 0; h[1] = l.y ?? 0; h[7] = 1; return h; }
    if (l.up) { [h[0], h[1]] = steer(d, add(d.p, add(d.nose, up, 0.9), 100)); h[7] = 1; return h; }
    return h; // drift
  };

  // ---- what is on the list, to say who it was ----
  const things = () => {
    const [d, n] = list, got = looks.unfold(d, n, scene, H), out = new Map(), V = scene.view, L = scene.lens, w = under();
    for (let i = 0; i < got.count; i++) {
      const at = i * STRIDE, id = got.list[at], mesh = got.list[at + HEAD.mesh], p = [got.list[at + HEAD.place], got.list[at + HEAD.place + 1], got.list[at + HEAD.place + 2]];
      const u = [V[0] * p[0] + V[3] * p[1] + V[6] * p[2], V[1] * p[0] + V[4] * p[1] + V[7] * p[2], V[2] * p[0] + V[5] * p[1] + V[8] * p[2]];
      const x = ((u[0] * L[0]) / -u[2] - L[2] + 1) * 0.5 * W, y = ((u[1] * L[1]) / -u[2] - L[3] + 1) * 0.5 * H, size = Math.hypot(got.list[at + HEAD.model], got.list[at + HEAD.model + 1], got.list[at + HEAD.model + 2]);
      let key = `${names[id] ?? `effect${id - PROGRAM.EFFECT}`}${id >= PROGRAM.GROUND && id <= PROGRAM.MOTES || id > PROGRAM.EFFECT ? `:${got.list[at + PLANET.kind]}` : ''} mesh ${mesh}${got.list[at + HEAD.list] > 0 ? ` list` : ''}`, k = 1;
      while (out.has(k > 1 ? `${key} #${k}` : key)) k++;
      out.set(k > 1 ? `${key} #${k}` : key, { alpha: got.hidden[i] ? 0 : got.list[at + HEAD.alpha], count: got.list[at + HEAD.count], x, y, far: len(p), size, behind: u[2] > 0 });
    }
    return out;
  };
  const changed = (a, c) => { const out = []; for (const [k, v] of c) { const o = a.get(k); if (!o) out.push({ k, by: v.alpha, v, what: 'came' }); else if (Math.abs(o.alpha - v.alpha) > 0.04) out.push({ k, by: Math.abs(o.alpha - v.alpha), v, what: `${o.alpha.toFixed(2)} to ${v.alpha.toFixed(2)}` }); else if (o.count !== v.count) out.push({ k, by: 0.05, v, what: `${o.count} to ${v.count}` }); } for (const [k, v] of a) if (!c.has(k)) out.push({ k, by: v.alpha, v, what: 'went' }); return out; };

  // ---- the flight ----
  const said = [], filmed = [], holds = [], events = [], rows = [], strip = [], maps = [], came = [], infos = [];
  let last = null, lastThings = new Map(), quiet = -1, oldAt = -1, base = null;
  clock.hold();
  let wall = clock.real();
  await begin(legs[0]);
  for (tick = 0; ; tick++) {
    const t = (tick - legAt) / 60;
    let h = pilot(legs[leg], t, null);
    while (!h) { leg++; legAt = tick; if (leg >= legs.length) break; await begin(legs[leg]); h = pilot(legs[leg], 0, null) ?? null; }
    if (!h) break;
    const frameAt = clock.real();
    hands = h;
    work = {};
    clock.tick(1000 / 60);
    drew = false;
    b.step(1 / 60);
    // the page holds the picture, and the game's time with it, while it lacks a shader
    if (!drew) { const from = clock.real(); while (!drew && clock.real() - from < 60000) { await pass(); b.step(0); } holds.push([+(tick / 60).toFixed(2), Math.round(clock.real() - from)]); }
    const d = look(), numbers = last_.numbers, w = under(), f = ring[tick % 8];
    // (the eye: the ship less where it is from the eye)
    let ship = [0, 0, 0]; { const [l, n] = list; for (let at = 0; at < n * STRIDE; at += STRIDE) if (l[at] === PROGRAM.SHIP) { ship = [l[at + HEAD.place], l[at + HEAD.place + 1], l[at + HEAD.place + 2]]; break; } }
    eye = sub(d.p, ship);
    Object.assign(f, { s: scene, eye, world: w?.m ?? null, tag: w?.tag, reach: w ? w.radius * 1.35 : 0 });
    take(f);
    const now = things(), info = { t: +(tick / 60).toFixed(3), leg, kind: w?.kind ?? null, high: w ? +(d.altitude / w.unit).toFixed(2) : null, speed: +d.speed.toFixed(2), dark: d.dark, work: { ...work }, who: changed(lastThings, now) };
    lastThings = now;
    infos[tick] = info;
    if (last) { const came_ = compare(f, last, false, kept[tick % 8]), went = compare(last, f, false, keptWent[tick % 8]); maps[tick % 8] = came_.map((v, i) => Math.max(v, went[i])); } else maps[tick % 8] = new Float32Array(CW * CH);
    last = f;
    // of three frames ago, for then it is known what came after
    if (tick >= 7) {
      const m = tick - 3, of = (k) => maps[(m + k + 8) % 8], v = of(0), round = [of(-3), of(-2), of(2), of(3)];
      let top = 0, cell = -1, many = 0, sum = 0, usual = 0;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const i = y * CW + x, mine = v[i];
        sum += mine;
        if (mine < 3) continue;
        let most_ = 0;
        for (const o of round) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const j = (y + dy) * CW + x + dx; if (x + dx >= 0 && x + dx < CW && j >= 0 && j < o.length && o[j] > most_) most_ = o[j]; }
        const over = mine - 1.25 * most_ - 2;
        if (over > 0) { many++; usual += over; if (over > top) { top = over; cell = i; } }
      }
      const score = top + Math.min(40, usual / 12);
      rows.push([infos[m].t, +top.toFixed(1), many, +(sum / (CW * CH)).toFixed(3)]);
      const step = legs[infos[m].leg], cut = step.warp !== undefined || step.park || infos[m].t < 0.4;
      if (top > 5 && !cut) worst: {
        const cx = (cell % CW) * 16 + 8, cy = Math.floor(cell / CW) * 16 + 8, i = infos[m];
        const who = i.who.filter((q) => !q.v.behind || q.by > 0.3).map((q) => ({ ...q, off: Math.hypot(q.v.x - cx, q.v.y - cy) })).sort((p, q) => p.off - q.off).slice(0, 6).map((q) => `${q.k} ${q.what}, ${q.off.toFixed(0)} px off, ${q.v.far.toFixed(0)} km`);
        const it = { ...i, who, top: +top.toFixed(1), many, score: +score.toFixed(1), x: cx, y: H - cy, file: null };
        // the worst of half a second, with pictures of it
        const near = events.at(-1);
        if (near && it.t - near.t < 0.5) { near.more = (near.more ?? 0) + 1; if (it.score <= near.score) break worst; it.more = near.more; events.pop(); }
        events.push(it);
        const pictured = events.filter((q) => q.file);
        if (it.score > 12 && (pictured.length < most || it.score > Math.min(...pictured.map((q) => q.score)))) {
          if (pictured.length >= most) pictured.sort((p, q) => p.score - q.score)[0].file = null;
          it.file = `${it.t.toFixed(2).padStart(6, '0')}`;
          const size_ = { x: Math.max(0, Math.min(W - 480, cx - 240)), y: Math.max(0, Math.min(H - 270, cy - 135)), w: 480, h: 270, to: 960 };
          const a = ring[(m - 1 + 8) % 8], c = ring[m % 8], z = ring[(m + 1) % 8];
          save(`${it.file}-a.jpg`, a.c, size_); save(`${it.file}-b.jpg`, c.c, size_); save(`${it.file}-c.jpg`, z.c, size_); save(`${it.file}-m.jpg`, kept[m % 8], { ...size_, mask: true }); save(`${it.file}-w.jpg`, keptWent[m % 8], { ...size_, mask: true });
          save(`${it.file}-all.jpg`, c.c, { to: 960 });
        }
      }
    }
    if (tick % 15 === 0) {
      if (oldAt >= 0) { const v = compare(f, old, true), mean = v.reduce((p, q) => p + q, 0) / v.length; let top = 0, cell = 0; v.forEach((q, i) => { if (q > top) { top = q; cell = i; } }); came.push([info.t, +mean.toFixed(3), +top.toFixed(1), (cell % CW) * 16 + 8, H - Math.floor(cell / CW) * 16 - 8]); }
      const of = old; take(of); Object.assign(of, { s: f.s, eye: f.eye, world: f.world, tag: f.tag, reach: f.reach }); oldAt = tick;
    }
    // (`film`: every picture of some moments, whole; and no farther than the last of them)
    if (film.some(([from, to]) => info.t >= from && info.t <= to)) { save(`film-${info.t.toFixed(3).padStart(7, '0')}.jpg`, f.c, { to: 960 }); filmed.push({ ...info, eye, nose: d.nose, altitude: d.altitude, heat: d.heat, state: numbers }); }
    if (film.length && info.t > Math.max(...film.map(([, to]) => to))) break;
    if (tick % Math.round(each * 60) === 0) { const name = `strip-${String(strip.length).padStart(4, '0')}.jpg`; strip.push({ name, t: info.t, leg, high: info.high, speed: info.speed, kind: info.kind }); save(name, f.c, { to: 640 }); }
    // never ahead of the clock on the wall, or a worker would seem slower than it is
    const spent = clock.real() - frameAt;
    await new Promise((q) => setTimeout(q, Math.max(0, 16 - spent)));
  }
  await Promise.all(pending);
  return { seconds: tick / 60, took: (clock.real() - wall) / 1000, events, rows, came, strip, holds, filmed, slow: said };
};

await turn(1);
const url = await serve(root), browser = await launch();
async function fly(flight) {
  const dir = `${out}/${flight.name}`;
  mkdirSync(dir, { recursive: true });
  const said = [], tell = [];
  const page = await openGame(browser, url, { size: flight.size ?? size, seed: flight.day, query: flight.query, ready: drawn, trouble: (text) => { said.push(text.slice(0, 300)); }, before: async (page) => { await page.addInitScript(heldClock); await page.exposeFunction('__save', (name, text) => writeFileSync(`${dir}/${name}`, Buffer.from(text, 'base64'))); } });
  await page.click('#play');
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false' && window.__EPHEMERIS_BLOOD.stats().phase === 'flight', null, { timeout: 90000, polling: 50 });
  try {
    const got = await page.evaluate(watch, { legs: flight.legs, film: flight.film, each, most });
    writeFileSync(`${dir}/flight.json`, JSON.stringify({ ...flight, ...got, said }));
    const worst = [...got.events].sort((a, c) => c.score - a.score);
    tell.push(`${flight.name}: ${got.seconds.toFixed(0)} s flown in ${got.took.toFixed(0)}, ${got.events.length} jumps, held ${got.holds.map(([t, ms]) => `${ms} ms at ${t} s`).join(', ') || "never"}${got.slow.length ? ` (${got.slow})` : ""}${said.length ? `; the page said ${said.slice(0, 2).join(' | ')}` : ''}`);
    for (const v of worst.slice(0, 12)) tell.push(`  ${String(v.score).padStart(5)} (${v.top}, ${v.many} squares${v.more ? `, ${v.more} more` : ''}) at ${v.t} s, leg ${v.leg} ${Object.keys(flight.legs[v.leg])[0]}, kind ${v.kind}, ${v.high ?? '-'} km up, ${v.speed} km/s, at ${v.x},${v.y}: ${v.who.slice(0, 3).join(' | ')} ${JSON.stringify(v.work)} ${v.file ?? ''}`);
    const late = [...got.came].sort((a, c) => c[1] - a[1]).slice(0, 5);
    tell.push(`  came in a quarter of a second: ${late.map(([t, mean, top, x, y]) => `${mean} (${top} at ${x},${y}) at ${t} s`).join('; ')}`);
  } catch (error) { tell.push(`${flight.name}: ${String(error).slice(0, 900)}`); }
  await page.context().close();
  console.log(tell.join('\n'));
}
const queue = [...flights];
await Promise.all(Array.from({ length: Math.min(beside, queue.length) }, async () => { for (let f = queue.shift(); f; f = queue.shift()) await fly(f).catch((error) => console.log(`${f.name}: ${String(error).slice(0, 300)}`)); }));
await browser.close();
process.exit(0);
