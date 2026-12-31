// What happens by itself on the bare planets: the nearest place of a sort, filmed through one round.
//   node tools/events.mjs OUT_DIR [--day 20261231] [--night] [--far 34] [--high 7] [--shots 8] [--every 60] [sort ...]
// A sort is one that something happens on: 0 1 2 8 9 15 (src/worlds/7_events.blood). `--far` and `--high` are where the ship
// is, km from the place and over it; `--every` the seconds that the pictures are spread over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from './browser.mjs';
import { args, flag, option } from './common.mjs';
import { near } from './planets.mjs';
import { turn } from './turn.mjs';
import { ripe } from './views.mjs';

const day = option('--day', '20261231'), night = flag('--night'), far = Number(option('--far', 34)), high = Number(option('--high', 7)), shots = Number(option('--shots', 8)), every = Number(option('--every', 60)), size = option('--size', '1280x720').split('x').map(Number);
const [out, ...only] = args, all = near(day, 4), sorts = only.length ? only.map(Number) : [0, 1, 2, 8, 9, 15];
mkdirSync(out, { recursive: true });
await turn(1);
const browser = await launch(), url = await serve();
async function film(sort) {
  const p = all.find((q) => q.make === 7 + 16 * sort) ?? all.find((q) => q.sort === `sort${String(sort).padStart(2, '0')}`);
  const page = await openGame(browser, url, { size, seed: day, ready: null });
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade, .eph-loading { display: none !important; }' });
  const found = await page.evaluate(([p, night, far, high, sort]) => {
    const b = window.__EPHEMERIS_BLOOD, e = b.exports, g = b.game, m = b.module;
    b.stop(); b.pin(1); e.eph_start(g, -1);
    const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
    const find = () => JSON.parse(b.text(2)).filter((q) => q.name === p.name).sort((s, t) => Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) - Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z))[0];
    e.eph_warp(g, p.x + p.radius * 4, p.y, p.z, p.x, p.y, p.z); b.fly(4, [], { each: 2 });
    let q = find(), sun = [-0.790231, 0.597492, 0.134917];
    const scale = Math.min(1, p.radius / 620), stretch = p.radius / scale;
    if (p.star) { const s = JSON.parse(b.text(2)).find((x) => x.name === p.star); if (s) sun = unit([s.x - q.x, s.y - q.y, s.z - q.z]); }
    const at = (w, r) => [q.x, q.y, q.z].map((c, i) => c + w[i] * r);
    // its axes, from where the eye is in its own frame
    let own = []; const axes = () => { q = find(); own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g, ...at(w, 4 * q.radius), q.x, q.y, q.z); b.fly(1, [], { each: 1, dt: 0 }); return m.planets(g).find((r) => r.seed === p.seed).way; }); }; axes();
    const out_ = (d) => own.map((w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]), in_ = (d) => [0, 1, 2].map((i) => own[0][i] * d[0] + own[1][i] * d[1] + own[2][i] * d[2]);
    // the light from one side, some forty degrees up; or none
    const side = unit(cross(sun, Math.abs(sun[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), up = in_(sun.map((c, i) => (night ? -0.6 : 0.68) * c + (night ? 0.8 : 0.733) * side[i]));
    // (what comes down a mountain is seen from below it)
    const lowest = (d) => {
      if (sort !== 15) return null;
      const x = unit(cross(d, [0.3, 0.8, 0.5])), y = cross(d, x), h = e.eph_baker(p.seed, p.make, 0, p.radius), dirs = Array.from({ length: 24 }, (_, i) => { const w = (i / 24) * 6.2832; return x.map((c, j) => c * Math.cos(w) + y[j] * Math.sin(w)); });
      m.f64(from, 72).set(dirs.flatMap((w) => unit(d.map((c, j) => c + (w[j] * 14) / stretch)))); e.eph_land(h, from, 72, to, 72); e.eph_baker_free(h);
      const high = Array.from(m.f64(to, 72)).filter((_, i) => i % 3 === 0); return dirs[high.indexOf(Math.min(...high))];
    };
    const from = m.take(600), to = m.take(8000), k = e.eph_baker(p.seed, p.make, 0, p.radius);
    m.f64(from, 3).set(up.map((c) => c * (stretch + 5)));
    const n = e.eph_scenes(k, from, 3, to, 1000), v = Array.from(m.f64(to, n * 5)); e.eph_baker_free(k);
    const near = Array.from({ length: n }, (_, i) => v.slice(i * 5, i * 5 + 5)).sort((a, c) => Math.hypot(...a.slice(0, 3).map((x, i) => x - up[i] * stretch)) - Math.hypot(...c.slice(0, 3).map((x, i) => x - up[i] * stretch)))[0];
    if (!near) return null;
    const r = Math.hypot(...near.slice(0, 3)), d = unit(near.slice(0, 3)), aside = lowest(d) ?? unit(cross(d, in_(sun))), a = far / stretch, way = d.map((c, i) => c * Math.cos(a) + aside[i] * Math.sin(a));
    window.there = () => { axes(); e.eph_warp(g, ...at(out_(way), (r + high) * scale), ...at(out_(d), (r + high * 0.75) * scale)); };
    window.there(); b.fly(60, [0, 0, 0, 1], { each: 10 }); window.there();
    return { n, name: p.name, radius: p.radius };
  }, [p, night, far, high, sort]);
  if (!found) { console.log(`sort ${sort}: nowhere near`); return; }
  await ripe(page).catch(() => console.log('not all there'));
  for (let i = 0; i < shots; i++) {
    const u = await page.evaluate((s) => { const b = window.__EPHEMERIS_BLOOD; if (s > 0) b.fly(Math.round(s * 60), [0, 0, 0, 1], { each: 60 }); window.there(); b.fly(2, [0, 0, 0, 1], { each: 1 }); b.step(0); return document.getElementById('view').toDataURL('image/jpeg', 0.88); }, i ? every / shots : 0);
    writeFileSync(`${out}/${String(sort).padStart(2, '0')}-${i}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(`sort ${sort}: ${found.name}, ${found.radius.toFixed(0)} km, ${found.n} places in sight`);
  await page.context().close();
}
for (let i = 0; i < sorts.length; i += 3) await Promise.all(sorts.slice(i, i + 3).map(film));
await browser.close();
process.exit(0);
