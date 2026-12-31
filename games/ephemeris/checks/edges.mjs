// A cloud of a planet's own must not go out at once at the edge of the picture while one looks about:
//   node checks/edges.mjs [--root DIR] [--out DIR] [--size 1280x720]
// Some drivers drop a point whole once its middle is far enough outside. Near a plume and near a whirl, with the time
// standing still, one large puff of the game's own list is drawn alone, and the head is turned away from it step by
// step to all four sides: what it adds along the edges may change only as slowly as a soft disc does. `--root` is
// another copy of the game, `--out` keeps the worst step and the one before it, with all puffs in them.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { goThere } from '../tools/scenes.mjs';
import { turn } from '../tools/turn.mjs';
import { ripe } from '../tools/views.mjs';

/** How much 32 pixels of an edge may change in one step, of 255. */
const MOST = 2, STEP = 0.004, day = '20261231';
const size = option('--size', '1280x720').split('x').map(Number), out = option('--out', ''), root = option('--root', '');
/** Which of the page's programs draws the puffs: it lets go of its shaders once they are linked. */
function note() {
  const its = WebGL2RenderingContext.prototype, { shaderSource, attachShader, bufferData } = its, soft = new Set();
  window.puffs = new Set();
  window.filled = new WeakMap();
  its.shaderSource = function (shader, text) { if (/solid_ \* soft/.test(text)) soft.add(shader); return shaderSource.call(this, shader, text); };
  its.attachShader = function (program, shader) { if (soft.has(shader)) window.puffs.add(program); return attachShader.call(this, program, shader); };
  its.bufferData = function (where, data, ...more) { const bound = where === this.ARRAY_BUFFER && this.getParameter(this.ARRAY_BUFFER_BINDING); if (bound && data instanceof Float32Array) window.filled.set(bound, data.slice()); return bufferData.call(this, where, data, ...more); };
}
if (out) mkdirSync(out, { recursive: true });
await turn(1);
const over = new Set(), browser = await launch(), url = await (root ? serve(root) : serve());
for (const [sort, what, far, high] of [[1, 'a plume', 4, 19], [8, 'a whirl', 7, 9]]) {
  const p = near(day, 4).find((q) => q.make === 7 + 16 * sort), page = await openGame(browser, url, { size, seed: day, ready: null, before: (q) => q.addInitScript(note) });
  await goThere(page, p, { sort, far, high });
  await ripe(page);
  const got = await page.evaluate(([STEP]) => {
    const b = window.__EPHEMERIS_BLOOD, canvas = document.getElementById('view'), gl = canvas.getContext('webgl2'), W = canvas.width, H = canvas.height, DEEP = 32, LONG = 32;
    // the program of the puffs, left out or not
    // of the puffs only one is drawn, or none, or all
    const draws = gl.drawArrays.bind(gl), ALL = {}, NONE = null; let only = ALL, lists = [], lens = 1, drawn = 0;
    gl.drawArrays = (mode, first, count) => {
      const p = gl.getParameter(gl.CURRENT_PROGRAM);
      if (!window.puffs.has(p)) return draws(mode, first, count);
      const each = mode === gl.POINTS ? 1 : 6, n = lists.push({ rows: window.filled.get(gl.getVertexAttrib(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)), each }) - 1;
      lens = gl.getUniform(p, gl.getUniformLocation(p, 'lens'))[1];
      if (only === ALL) draws(mode, first, count); else if (only) {
        // (known by its size, that no other has: which of the list it is changes as the camera swings round)
        const { rows } = lists[n]; for (let k = 0; k < rows.length; k += 5 * each) if (rows[k + 4] === only.size) { drawn++; draws(mode, (k / 5), each); }
      }
    };
    const strips = [['left', 0, 0, DEEP, H], ['right', W - DEEP, 0, DEEP, H], ['top', 0, H - DEEP, W, DEEP], ['bottom', 0, 0, W, DEEP]];
    const read = (x, y, w, h) => { const v = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, v); return v; };
    /** What puff `one` adds to each block along each edge, or in another part of the picture. */
    const added = (parts, one) => {
      only = one; lists = []; b.step(0); const full = parts.map(([, x, y, w, h]) => read(x, y, w, h));
      only = NONE; b.step(0); const bare = parts.map(([, x, y, w, h]) => read(x, y, w, h)); only = ALL;
      return parts.map(([, , , w, h], n) => { const many = Math.ceil((h > w ? h : w) / LONG), sum = new Float64Array(many), of = new Float64Array(many);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, k = Math.floor((h > w ? y : x) / LONG); of[k]++; sum[k] += Math.max(Math.abs(full[n][i] - bare[n][i]), Math.abs(full[n][i + 1] - bare[n][i + 1]), Math.abs(full[n][i + 2] - bare[n][i + 2])); }
        return Array.from(sum, (v, k) => v / of[k]); });
    };
    const still = () => b.fly(1, [], { each: 1, dt: 0 });
    // until there is one as large as they get that can be seen
    let one = null, waited = 0;
    for (; waited < 130 && !one; waited += 2) {
      window.there(); still(); lists = []; b.step(0);
      const up = window.upward();
      const large = lists.flatMap(({ rows, each }) => Array.from({ length: rows.length / 5 / each }, (_, k) => { const v = rows.subarray(k * each * 5, k * each * 5 + 5), far = Math.hypot(v[0], v[1], v[2]); return { size: v[4], lift: Math.asin((v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) / far), toward: Array.from(v.subarray(0, 3)), solid: v[3] % 2, wide: (v[4] * H * lens) / far }; })).filter((q) => q.wide > 470 && q.solid > 0.07 && Math.abs(q.lift) < 0.9).sort((p, q) => q.solid - p.solid).slice(0, 8);
      for (const q of large) { window.turned(0, 0, q.toward); still(); q.seen = added([['', W / 2 - 16, H / 2 + 60, 32, 32]], q)[0][0]; if (q.seen > 10 && q.seen > (one?.seen ?? 0)) one = q; }
      if (!one) { window.there(); b.fly(120, [0, 0, 0, 1], { each: 60 }); }
    }
    if (!one) return { waited };
    const picture = (r, o) => { window.turned(r, o, one.toward); still(); b.step(0); return canvas.toDataURL('image/jpeg', 0.9); };
    const sides = [];
    for (const [name, r, o] of [['to the left', -1, 0], ['to the right', 1, 0], ['up', 0, 1], ['down', 0, -1]]) {
      const worst = { by: 0 }; let was = null, most = 0, lost = 0;
      // (straight up or down the camera would roll over, and all of the picture jump)
      for (let i = 0; i < 280 && Math.abs(one.lift + o * i * STEP) < 1.25; i++) {
        window.turned(r * i * STEP, o * i * STEP, one.toward); still(); drawn = 0;
        const now = added(strips, one);
        if (drawn !== 1) lost++;
        now.forEach((blocks, n) => blocks.forEach((v, k) => { most = Math.max(most, v); if (was && Math.abs(v - was[n][k]) > worst.by) Object.assign(worst, { by: Math.abs(v - was[n][k]), edge: strips[n][0], at: i, from: was[n][k], to: v }); }));
        was = now;
      }
      sides.push({ name, most, worst, lost, r, o });
    }
    const bad = sides.reduce((a, s) => (s.worst.by > a.worst.by ? s : a)), pictures = [bad.worst.at - 1, bad.worst.at].map((i) => picture(bad.r * i * STEP, bad.o * i * STEP));
    return { waited, one, sides, pictures };
  }, [STEP]);
  say(!!got.one, `${what}: ${got.one ? `after ${got.waited} s a puff ${got.one.wide.toFixed(0)} pixels wide, ${got.one.solid.toFixed(2)} solid, that adds ${got.one.seen.toFixed(0)} of 255` : 'no large puff to look at'}`);
  for (const { name, most, worst, lost } of got.sides ?? []) say(!lost && worst.by <= MOST, `${what}, the head turned ${name}: it adds up to ${most.toFixed(0)} at an edge, and that changes by ${worst.by.toFixed(1)} at the most from one step to the next${worst.by > MOST ? ` (${worst.edge}, step ${worst.at}: ${worst.from.toFixed(1)}, then ${worst.to.toFixed(1)})` : ''}${lost ? `; in ${lost} steps it was not found` : ''}`);
  for (const { name, most } of got.sides ?? []) if (most > 3) over.add(name);
  if (out) got.pictures?.forEach((u, i) => writeFileSync(`${out}/${sort}-${i}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
  await page.context().close();
}
await browser.close();
say(over.size === 4, `with the head turned ${[...over].join(', ')} one of them went over an edge where it could be seen`);
finish();
