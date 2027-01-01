// Nothing on the ground crawls as one flies low over it.
//   node checks/crawl.mjs [world 0..6, or sort00..sort15, or core | pillars | lanterns: in a hall under the clouds of a giant ...] [--out DIR] [--root FOLDER]
//
// Two pictures with no time between them, the ship some meters farther on in the second. The first
// is laid over the second by how far off each point of it is, and what is left over has moved, or
// changed, by itself. An edge always leaves a little. (On the frozen planets relief once stood in
// stairs, for the GPU rounds what lies between two points of a texture: rows of dots that crawled.)
// `checks/held.mjs` looks at what stands there. --out keeps the pictures, and what was left over in each.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, option, say } from '../tools/common.mjs';
import { closeTo, wellOf } from '../tools/hall.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';
import { ripe, stand } from '../tools/views.mjs';

const out = option('--out'), root = option('--root'), DAY = '20261127', W = 1280, H = 720;
/** So many of a hundred points may be off by more than 8 of 255. */
const MOST = 6;
/** How far the ship goes, planet m. */
const STEPS = [4, 16, 60];
const asked = args.length ? args : ['sort01', 'sort00', 'sort08', '5', '1'];
if (out) mkdirSync(out, { recursive: true });

/** In the page: the picture from here and from a little farther on, and what is left over between them. */
async function compare([W, H, STEPS, keep]) {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game, renderer: r } = b, gl = r.gl, NEAR = 0.008; // (as in web/gl.js)
  const { PLANET, PROGRAM, STRIDE } = await import('/arcade/ephemeris/layout.js');
  // the ship goes along with the eye, and so does its light on it; dust and specks are smaller than a pixel
  const ASIDE = new Set([PROGRAM.SHIP, PROGRAM.PLUME, PROGRAM.STREAM, PROGRAM.MOTES, PROGRAM.DOTS, PROGRAM.POINTS]);
  const whole = r.render, drop = gl.invalidateFramebuffer;
  let last = null;
  gl.invalidateFramebuffer = () => {};
  r.render = (d, n, s) => {
    const kept = new Float32Array(d.length);
    let k = 0;
    for (let at = 0; at < n * STRIDE; at += STRIDE) if (!ASIDE.has(d[at])) kept.set(d.subarray(at, at + STRIDE), k++ * STRIDE);
    last = { d: kept, n: k, s };
    whole(kept, k, s);
  };
  const made = [];
  const canvas = (format, part) => {
    const paint = gl.createTexture(), into = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, paint);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, W, H);
    for (const how of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, how, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, part, gl.TEXTURE_2D, paint, 0);
    made.push(() => { gl.deleteTexture(paint); gl.deleteFramebuffer(into); });
    return { paint, into };
  };
  gl.getExtension('EXT_color_buffer_float');
  const depth = canvas(gl.DEPTH_COMPONENT32F, gl.DEPTH_ATTACHMENT), away = canvas(gl.R32F, gl.COLOR_ATTACHMENT0), p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }'], [gl.FRAGMENT_SHADER, 'precision highp float; precision highp sampler2D; uniform sampler2D depth; out float o; void main() { o = texelFetch(depth, ivec2(gl_FragCoord.xy), 0).r; }']]) { const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\n${text}`); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.uniform1i(gl.getUniformLocation(p, 'depth'), 15);

  const start = b.module.debug(game), look = start.nose.map((v) => v * 1e5);
  /** The picture from `m` meters farther on, how near each point of it is, and where the eye was. */
  const from = (m) => {
    const to = start.p.map((v, i) => v + (start.nose[i] * m) / 1000);
    e.eph_warp(game, ...to, ...to.map((v, i) => v + look[i]));
    b.step(0);
    const color = new Uint8Array(W * H * 4), depths = new Float32Array(W * H), { d, n, s } = last;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, color);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.picture.into);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, depth.into);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    const on = [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE].filter((what) => gl.isEnabled(what));
    on.forEach((what) => gl.disable(what));
    gl.bindVertexArray(null);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, depth.paint);
    gl.bindFramebuffer(gl.FRAMEBUFFER, away.into);
    gl.viewport(0, 0, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.readPixels(0, 0, W, H, gl.RED, gl.FLOAT, depths);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    on.forEach((what) => gl.enable(what));
    let ship = [0, 0, 0], unit = 1;
    for (let at = 0; at < n * STRIDE; at += STRIDE) if (d[at] === PROGRAM.GROUND && d[at + PLANET.tiled] > 0) { ship = d.slice(at + PLANET.shipAt, at + PLANET.shipAt + 3); unit = d[at + PLANET.unit]; }
    return { color, depths, lens: [...s.lens], view: [...s.view], eye: b.module.debug(game).p.map((v, i) => v - ship[i]), unit, url: keep ? document.getElementById('view').toDataURL('image/png') : null };
  };
  const light = (c, i) => c[i] * 0.3 + c[i + 1] * 0.5 + c[i + 2] * 0.2;
  // (the camera swings to where it belongs, and what came nearer is made)
  for (let i = 0; i < 6; i++) from(0);
  const a = from(0), results = [], urls = [a.url];
  for (const m of STEPS) {
    const c = from(m), move = c.eye.map((v, i) => v - a.eye[i]), left = new Uint8ClampedArray(keep ? W * H * 4 : 0);
    let many = 0, off = 0, rough = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const at = y * W + x, z = NEAR / a.depths[at];
      if (!(z < 60)) continue;
      const vx = (((x + 0.5) / W) * 2 - 1 + a.lens[2]) * z / a.lens[0], vy = (((y + 0.5) / H) * 2 - 1 + a.lens[3]) * z / a.lens[1];
      const [i, j, k] = [0, 1, 2].map((n) => a.view[n * 3] * vx + a.view[n * 3 + 1] * vy - a.view[n * 3 + 2] * z - move[n]), v = c.view;
      const far = -(v[2] * i + v[5] * j + v[8] * k);
      if (far <= 0) continue;
      const px = (((v[0] * i + v[3] * j + v[6] * k) * c.lens[0] / far - c.lens[2] + 1) / 2) * W - 0.5, py = (((v[1] * i + v[4] * j + v[7] * k) * c.lens[1] / far - c.lens[3] + 1) / 2) * H - 0.5, ix = Math.floor(px), iy = Math.floor(py);
      if (ix < 1 || iy < 1 || ix > W - 3 || iy > H - 3) continue;
      // (it may be hidden by now)
      if (!(Math.abs(NEAR / c.depths[Math.round(py) * W + Math.round(px)] - far) < 0.02 * far)) continue;
      const fx = px - ix, fy = py - iy, q = (dx, dy) => light(c.color, ((iy + dy) * W + ix + dx) * 4);
      const by = Math.abs((q(0, 0) * (1 - fx) + q(1, 0) * fx) * (1 - fy) + (q(0, 1) * (1 - fx) + q(1, 1) * fx) * fy - light(a.color, at * 4));
      many++;
      if (by > 8) off++;
      // (is there anything to see, from this point to the next?)
      if (Math.abs(light(a.color, at * 4) - light(a.color, at * 4 + 4)) > 1) rough++;
      if (keep) left.set([by * 8, by * 3, 0, 255], ((H - 1 - y) * W + x) * 4);
    }
    if (keep) {
      const flat = Object.assign(document.createElement('canvas'), { width: W, height: H });
      flat.getContext('2d').putImageData(new ImageData(left, W, H), 0, 0);
      urls.push(c.url, flat.toDataURL('image/png'));
    }
    results.push({ moved: (Math.hypot(...move) * 1000) / c.unit, off: (off / many) * 100, rough: rough / many, share: many / (W * H) });
  }
  r.render = whole;
  gl.invalidateFramebuffer = drop;
  gl.deleteProgram(p);
  made.forEach((free) => free());
  return { results, urls, error: gl.getError() };
}

await turn(1);
const browser = await launch(), strangers = near(DAY, 4);
const page = await openGame(browser, await serve(root), { size: [W, H], seed: DAY, ready: null });
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); b.exports.eph_start(b.game, -1); });
for (const what of asked) {
  if (/^\d$/.test(what)) await page.evaluate((k) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_start(b.game, k); b.fly(420, [0, -0.06], { each: 10 }); }, Number(what));
  else {
    const hall = /^(core|pillars|lanterns)$/.test(what) ? strangers.find((q) => wellOf(q)?.kind === what) : null;
    const p = hall ?? strangers.find((q) => q.sort === what && !q.star) ?? strangers.find((q) => q.sort === what);
    if (!p || !(await stand(page, p, hall ? closeTo(hall) : 'near'))) { say(false, `${what}: not there`); continue; }
  }
  await ripe(page);
  const { results, urls, error } = await page.evaluate(compare, [W, H, STEPS, !!out]), least = Math.min(...results.map((r) => r.share)), most = Math.max(...results.map((r) => r.off)), rough = Math.min(...results.map((r) => r.rough));
  if (out) urls.forEach((url, i) => writeFileSync(`${out}/${what}-${i === 0 ? 'here' : `${STEPS[(i - 1) >> 1]}m${i % 2 ? '' : '-left'}`}.png`, Buffer.from(url.split(',')[1], 'base64')));
  say(!error && least > 0.2 && rough > 0.1 && most < MOST, `${what}: ${results.map((r) => `${r.off.toFixed(1)}% off after ${r.moved.toFixed(0)} m`).join(', ')}${least > 0.2 ? '' : `, but only ${(least * 100).toFixed(0)}% of the picture could be compared`}${rough > 0.1 ? '' : `, but there is hardly anything to see (${(rough * 100).toFixed(0)}%)`}${error ? `, GL error ${error}` : ''}`);
}
await browser.close();
finish();
