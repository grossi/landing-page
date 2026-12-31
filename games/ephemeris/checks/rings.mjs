// A ring from near by is made of pieces. No piece may change its size, come in or go out at
// once, be let in where it could be noticed, or change its likeness while it is large; the
// field may not slide away from who stands still in it; and going through the plane of the ring may
// not turn the picture over.
//   node checks/rings.mjs [--numbers] [--of OTHER]
// With `--numbers` it opens no browser. OTHER is the folder of another copy of the game, for
// the pictures alone.
import { finish, flag, option, say } from '../tools/common.mjs';
import { EXTRA, HEAD, MESH, PIECE_ROOM, PROGRAM, STRIDE } from '../web/layout.js';

const SEED = '20261231', numbersOnly = flag('--numbers'), other = option('--of'), OUTER = 1950, FIFTH = 830; // the radii of the two home worlds with rings
const long = (v) => Math.hypot(...v), FULL = { w: 1920, h: 1080 };

if (!other) {
  const { Game, e } = await import('./core.mjs'), g = new Game(SEED), lists = new Map(), points = new Map();
  g.on = { mesh(id, stride, verts, index, of) { if (id >= MESH.PIECES && id < MESH.PIECES + PIECE_ROOM) lists.set(id, verts.slice()); else points.set(id, [verts.length / stride, index.length]); } };
  g.start();
  g.frame(1 / 60, 0, 0, false, FULL);
  const draws = () => { const d = g.list(), out = []; for (let at = 0; at < g.draws * STRIDE; at += STRIDE) out.push(d.slice(at, at + STRIDE)); return out; };
  /** The ring of a home world, absolute: its middle, and its axes. */
  const ringOf = (radius) => {
    const d = draws().find((d) => d[0] === PROGRAM.RINGS && Math.abs(long(d.slice(8, 11)) - radius) < 1), p = g.text(2).find((q) => q.solid && Math.abs(q.radius - radius) < 0.5);
    const axes = [8, 12, 16].map((k) => [...d.slice(k, k + 3)].map((v) => v / radius));
    return (q) => [p.x, p.y, p.z].map((c, k) => c + q[0] * axes[0][k] + q[1] * axes[1][k] + q[2] * axes[2][k]);
  };
  /** The pieces of this frame, by a name of their own. */
  const pieces = () => {
    const all = new Map();
    for (const d of draws()) {
      if (d[0] !== PROGRAM.PIECE) continue;
      const v = lists.get(d[HEAD.list]);
      for (let i = 0; i < d[HEAD.count]; i++) {
        const at = v.subarray(i * 16, i * 16 + 16), size = long(at.subarray(0, 3)), place = at.slice(9, 12), away = long(place);
        all.set(`${d[EXTRA + 12]} ${at[12]} ${Math.floor(Math.log2(size / 0.3) + 1e-6)}`, { size, shown: at[15], mesh: d[HEAD.mesh], place, away, pixels: (size / away) * 810 });
      }
    }
    return all;
  };
  for (const [name, from, to] of [['down through it', [3300, 0, 700], [3300, 300, 0]], ['along in it', [3300, 0, 3], [3100, 900, 0]]]) {
    const at = ringOf(OUTER);
    e.eph_warp(g.h, ...at(from), ...at(to));
    for (let i = 0; i < 20; i++) g.frame(1 / 60, 0, 0, true, FULL);
    let was = pieces(), most = 0, resized = 0, sprung = 0, largest = 0, came = 0, changed = 0;
    for (let i = 0; i < 420; i++) {
      g.frame(1 / 60, 0, 0, i < 200, FULL);
      const now = pieces(), debug = g.debug(), nose = debug.nose;
      most = Math.max(most, now.size);
      // (those at the edge of what is looked at come and go with the way the camera looks, and
      // the nearest are passed from one frame to the next)
      const inside = (p) => p.place.reduce((s, v, k) => s + v * nose[k], 0) > Math.cos(0.5) * p.away && p.away > 2.2 * p.size + debug.speed / 15;
      for (const [key, p] of now) {
        const q = was.get(key);
        if (q && Math.abs(q.size / p.size - 1) > 1e-4) resized++;
        if (q && q.mesh !== p.mesh) changed = Math.max(changed, Math.min(p.pixels, q.pixels));
        // (at a thousand km/s all of the way in is a few frames)
        if (q ? Math.abs(q.shown - p.shown) > (debug.speed > 400 ? 0.5 : 0.15) && p.away > 2.2 * p.size : inside(p) && p.shown > 0.25) sprung++;
        if (!q && inside(p)) { came++; largest = Math.max(largest, p.pixels); }
      }
      for (const [key, q] of was) if (!now.has(key) && inside(q) && q.shown > 0.25) sprung++;
      was = now;
    }
    say(most > 300, `${name}: up to ${most} pieces to be seen at once`);
    say(!resized && !sprung, `${name}: ${resized} changed their size, and ${sprung} came in or went out at once`);
    say(changed < 50, `${name}: none has another likeness from more than ${changed.toFixed(0)} pixels of radius on`);
    say(largest < 2 && came > 50, `${name}: ${came} were let in, none larger than ${largest.toFixed(1)} pixels`);
  }
  // brought to a stop in the thick of each ring, by whoever then looks about
  for (const radius of [OUTER, FIFTH]) {
    const at = ringOf(radius), within = (p) => { const ring = ringOf(radius), c = ring([0, 0, 0]); return [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((q) => { const x = ring(q); return p.reduce((s, v, k) => s + (v - c[k]) * (x[k] - c[k]), 0); }); };
    e.eph_warp(g.h, ...at([radius * 1.62, 0, 0]), ...at([radius * 1.62, 900, 0]));
    for (let i = 0; i < 300; i++) g.frame(1 / 60, 0, 0, false, { ...FULL, slow: true });
    const from = within(g.debug().p), stands = g.debug().stands, nose = g.debug().nose, sizes = new Map();
    let most = 0, resized = 0;
    for (let i = 0; i < 600; i++) {
      g.frame(1 / 60, 0, 0, false, { ...FULL, look: [0.006, 0] });
      const now = pieces();
      most = Math.max(most, now.size);
      for (const [key, p] of now) { if (sizes.has(key) && Math.abs(sizes.get(key) / p.size - 1) > 1e-4) resized++; sizes.set(key, p.size); }
    }
    const slid = long(within(g.debug().p).map((v, k) => v - from[k])), turned = g.debug().nose.reduce((s, v, k) => s + v * nose[k], 0) < 0.99;
    say(stands && turned && slid < 1 && most > 100 && !resized, `a ship at a stop in the ring of a world of ${radius} km stays among its pieces: ${slid.toFixed(2)} km off after ten seconds of looking about, with up to ${most} in view`);
  }
  // Beyond home the sheet is painted by a shader and its pieces are strewn by the module, and both work out
  // where there is any of it. The shader's words are read as JavaScript here, for a ring that does not close
  {
    const { SOURCES } = await import('../web/shaders/space.js'), { seedOf, string } = await import('./core.mjs'), text = SOURCES.rings.join(''), words = text.slice(text.indexOf('float ringArcs('));
    const arcs = new Function('number', `const fract = (x) => x - Math.floor(x), floor = Math.floor, min = Math.min, int = Math.trunc, smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      return (a) => {${words.slice(words.indexOf('{') + 1, words.indexOf('\n}')).replace('float many', 'const many')}\n};`);
    let rings = 0, seen = 0, off = 0;
    const parts = new Set();
    for (let x = -4; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = -4; z <= 4; z++) {
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 2 || rings > 5) continue;
      const c = JSON.parse(string((o, n) => e.eph_cell(seedOf(SEED), x, y, z, o, n)));
      if (!c.pois.some((p) => /-\d+$/.test(p.name))) continue;
      const at = c.beacon.slice(0, 3), find = () => draws().find((d) => d[0] === PROGRAM.RINGS && d[EXTRA + 14] === 2 && long(d.slice(20, 23)) < 9000);
      e.eph_warp(g.h, at[0] + 4000, at[1] + 5200, at[2] + 3000, ...at);
      g.frame(1 / 60, 0, 0, false, FULL);
      const ring = find();
      if (!ring) continue;
      rings++;
      // from close over it, at eight places round it
      const eye = g.debug().p, mid = [0, 1, 2].map((k) => ring[20 + k] + eye[k]), R = ring[EXTRA + 12], out = 1.45 + 0.6 * ring[EXTRA];
      for (let q = 0; q < 8; q++) {
        const a = (q * Math.PI) / 4, to = mid.map((v, k) => v + out * (Math.cos(a) * ring[8 + k] + Math.sin(a) * ring[12 + k]));
        e.eph_warp(g.h, ...to.map((v, k) => v + 0.3 * ring[16 + k]), ...to);
        g.frame(1 / 60, 0, 0, false, FULL);
        const now = find();
        if (!now) continue;
        const told = now.slice(EXTRA, EXTRA + 12), shader = arcs((k) => told[k - 1]);
        for (const p of pieces().values()) {
          const v = [0, 1, 2].map((k) => p.place[k] - now[20 + k]), along = (k) => v.reduce((s, n, i) => s + (n * now[k + i]) / R, 0) / R, far = Math.hypot(along(8), along(12));
          if (Math.abs(far - out) > 0.12 || Math.abs(along(16)) > 0.4) continue;
          seen++;
          const u = shader(Math.atan2(along(12), along(8)));
          if (u > 0.5) parts.add(`${rings} ${q}`);
          // (a thin rest of it goes all round)
          if (u < 0.01) off++;
        }
      }
    }
    say(rings > 3 && seen > 100 && off < seen * 0.1 && parts.size > 5, `beyond home, in ${rings} rings that do not close: of ${seen} pieces ${off} lie outside the arcs that the sheet shows`);
  }
  // and on the way to a sun whose planets have some, each comes in out of the distance
  {
    const { seedOf, string } = await import('./core.mjs');
    let suns = 0, rings = 0, most = 0;
    for (let x = -4; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = -4; z <= 4; z++) {
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 3 || suns > 11) continue;
      const c = JSON.parse(string((o, n) => e.eph_cell(seedOf(SEED), x, y, z, o, n))), planets = c.pois.filter((p) => /-\d+$/.test(p.name));
      if (!planets.length || c.pois[0].name === planets[0].name) continue;
      const at = c.beacon.slice(0, 3), n = long(at), first = new Map(), sizes = planets.map((p) => p.radius);
      suns++;
      for (let far = 32000; far > 9000; far -= 150) {
        e.eph_warp(g.h, ...at.map((v) => v * (1 - far / n)), ...at);
        g.frame(1 / 60, 0, 0, false, { w: 1280, h: 720 });
        const eye = g.debug().p;
        for (const d of draws()) {
          if (d[0] !== PROGRAM.RINGS || long([0, 1, 2].map((k) => d[20 + k] + eye[k] - at[k])) > 6000) continue;
          const own = sizes.findIndex((r) => Math.abs(r - d[EXTRA + 12]) < 0.6);
          if (own >= 0 && !first.has(own)) first.set(own, d[HEAD.alpha]);
        }
      }
      rings += first.size;
      most = Math.max(most, ...first.values());
    }
    say(rings > 6 && most < 0.1, `the ${rings} rings round the planets of ${suns} suns come in out of the distance: at first ${(100 * most).toFixed(0)}% of one is there at most`);
  }
  // the moon of the video, from near by
  const w = g.text(2).find((p) => p.name === 'THE WATCH');
  e.eph_warp(g.h, w.x + 2 * w.radius, w.y, w.z, w.x, w.y, w.z);
  g.frame(0, 0, 0, false, FULL);
  const moon = draws().filter((d) => d[0] === PROGRAM.MOON).sort((a, b) => long(a.slice(20, 23)) - long(b.slice(20, 23)))[0], [corners, indexes] = points.get(moon[HEAD.mesh]), faces = (indexes || corners) / 3;
  // half a face's edge lies this much under a ball's edge that is 1080 pixels across
  const under = 540 * (1 - Math.cos(Math.sqrt((16 * Math.PI) / (Math.sqrt(3) * faces)) / 2));
  say(under < 0.25, `a moon as large as the screen is round to ${under.toFixed(2)} pixels`);
}

if (!numbersOnly) {
  const { launch, openGame, serve } = await import('../tools/browser.mjs'), { turn } = await import('../tools/turn.mjs');
  await turn(1);
  const browser = await launch(), url = await serve(other);
  const page = await openGame(browser, url, { size: [960, 540], seed: SEED, trouble: (text) => { if (!text.includes('404')) say(false, text.slice(0, 500)); }, ready: (p) => p.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled([4, 6]), null, { timeout: 90000, polling: 100 }) });
  /** How many of a hundred parts of the picture change by more than 12 of 255 from one of these places to the next, at the most. */
  const turned = (steps) => page.evaluate(async (steps) => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, small = new OffscreenCanvas(32, 18).getContext('2d', { willReadFrequently: true }), view = document.getElementById('view');
    b.stop();
    b.pin(1);
    e.eph_start(game, -1);
    small.imageSmoothingQuality = 'high';
    const { count } = b.module.frame(game, 0, innerWidth, innerHeight, [0, 0, 0, 0, 0, 0, 0, 0]), d = b.module.list(game, count).slice();
    let was = null, most = 0;
    for (const { ring, from, to, park } of steps) {
      if (park) e.eph_park(game, ...park);
      else {
        const p = JSON.parse(b.text(2)).find((q) => q.solid && Math.abs(q.radius - ring) < 0.5);
        let axes;
        for (let at = 0; at < count * 112; at += 112) if (d[at] === 11 && Math.abs(Math.hypot(d[at + 8], d[at + 9], d[at + 10]) - ring) < 1) axes = [8, 12, 16].map((k) => [...d.slice(at + k, at + k + 3)].map((v) => v / ring));
        const place = (q) => [p.x, p.y, p.z].map((c, k) => c + q[0] * axes[0][k] + q[1] * axes[1][k] + q[2] * axes[2][k]);
        e.eph_warp(game, ...place(from), ...place(to));
      }
      b.fly(1, [], { dt: 0 });
      b.collect();
      for (let i = 0; i < (was ? 3 : 40); i++) b.step(0);
      small.drawImage(view, 0, 0, 32, 18);
      const now = small.getImageData(0, 0, 32, 18).data;
      if (was) {
        let far = 0;
        for (let i = 0; i < now.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(now[i + k] - was[i + k]))) > 12) far++;
        most = Math.max(most, (100 * far) / (32 * 18));
      }
      was = now;
    }
    return most;
  }, steps);
  for (const [ring, r] of [[OUTER, 3300], [FIFTH, 1350]]) {
    const over = await turned([9, 6, 3, 1, -1, -3, -6, -9].map((h) => ({ ring, from: [r, 0, h], to: [r * 0.94, r * 0.45, h] })));
    // (one large piece may go by close to the eye)
    say(over < 40, `through the plane of a ring of a world of ${ring} km, ${over.toFixed(0)} of 100 parts of the picture change at once at the most`);
  }
  // under a world's sky a ring is behind all of that world, and over it wherever it is: one may not show from the other
  for (const world of [4, 6]) {
    const edge = await turned([199.7, 200.3].map((up) => ({ park: [world, 30, 20, up, 120, 5] }))), back = await turned([199.7, 200.3].map((up) => ({ park: [world, -10, 200, up, 280, 0] })));
    say(Math.max(edge, back) < 2, `and ${Math.max(edge, back).toFixed(0)} of 100 where the sky of world ${world} ends`);
  }
  await browser.close();
}
finish();
