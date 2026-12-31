// Where the tools that time a frame put the ship, and how: gpu.mjs, versus.mjs.
import { WORLDS } from './common.mjs';
import { near } from './planets.mjs';

/** The nearest planet beyond home of each sort on the day that the tools use. */
const STRANGERS = Object.fromEntries(near('20261127', 4).reverse().map((p) => [p.sort, p]));

export const VIEWS = {
  space: { start: -1 }, 'the Eyelet': { eyelet: 5 }, 'the Eyelet, far': { eyelet: 16 }, 'the Eyelet, the edge': { eyelet: 2.6 }, 'the Eyelet, inside': { eyelet: 2.6, fly: 150 },
  ...Object.fromEntries(WORLDS.flatMap((name, k) => [[`world ${k} glide`, { start: k, fly: 60 }], [`world ${k} place`, { start: k, fly: 420, down: 1 }], [`world ${k} high`, { over: name }]])),
  'world 5 flood': { start: 5, fly: 60, at: 75 }, 'world 4 tornado': { park: [4, -10.4, -28.6, 6, 90, 0] }, 'world 4 heads': { start: 4, at: 62, park: [4, -7.02, -30.34, 13.7, -48, -14] },
  'world 0 mouth': { start: 0, at: 24, park: [0, 8, 18, 20, -80, -20] }, 'world 0 stopped': { start: 0, at: 57, park: [0, -14, -171, 22, 28, -8] }, 'world 0 patience': { start: 0, at: 63, park: [0, 11, -62.2, 2.4, 287, 14] },
  'world 6 listener': { start: 6, at: 107, park: [6, -15.5, 153.5, 16, -40, -14] }, 'world 6 hall': { start: 6, at: 112, park: [6, -14, 152.2, 2.5, -84, 2] }, 'world 6 ear': { start: 6, at: 5, park: [6, 13.2, -72.3, 8, 15, -10] }, 'world 6 night': { start: 6, at: 5, park: [6, -5, 170, 60, 0, -20] },
  // under it: on the reef, among grass and in the kelp, over the edge, at the bottom, and by night
  'world 6 reef': { start: 6, at: 5, park: [6, 8.26, -5.65, -4.2, 60, -6] }, 'world 6 grass': { start: 6, at: 5, park: [6, 6.54, -4.35, -4.2, 60, -4] }, 'world 6 kelp': { start: 6, at: 5, park: [6, 8.96, -5.24, -12, 80, 6] }, 'world 6 edge': { start: 6, at: 5, park: [6, 7.3, -7.4, -10, 180, -18] },
  'world 6 wall': { start: 6, at: 5, park: [6, 7.02, -7.6, -26, 300, 5] }, 'world 6 terrace': { start: 6, at: 5, park: [6, 5.82, -4.1, -42.5, 60, -3] }, 'world 6 vents': { start: 6, at: 5, park: [6, 6.12, -7.1, -73, 140, -5] }, 'world 6 dark kelp': { start: 6, at: 5, park: [6, 4.04, 152.1, -12, 80, 6] },
  ...Object.fromEntries(Object.entries(STRANGERS).sort().flatMap(([sort, p]) => ['low', 'near'].map((view) => [`${sort} ${view}`, { beyond: p, view }]))),
};

/** Puts the ship over a planet beyond home (planets.mjs), on its day side: `orbit`, its edge from `edge14`, 1.4 radii, and the like, or `down`, `low` or `near` the
 *  ground with the sun ahead and to one side. Null if it is not there. */
export const stand = (page, p, view) => page.evaluate(([p, view]) => {
  const b = window.__EPHEMERIS_BLOOD, e = b.exports, g = b.game;
  const list = () => JSON.parse(b.text(2)), off = (a) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
  const find = () => list().filter((q) => q.name === p.name).sort((a, c) => off(a) - off(c))[0];
  e.eph_start(g, -1);
  e.eph_warp(g, p.x + p.radius * 4, p.y, p.z, p.x, p.y, p.z);
  b.fly(4, [], { each: 2 });
  let q = find();
  if (!q) return null;
  let sun = [-0.790231, 0.597492, 0.134917];
  if (p.star) { const s = list().find((x) => x.name === p.star); if (s) { const v = [s.x - q.x, s.y - q.y, s.z - q.z], n = Math.hypot(...v); sun = v.map((x) => x / n); } }
  const t = Math.abs(sun[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  let side = cross(sun, t);
  const m = Math.hypot(...side);
  side = side.map((v) => v / m);
  const scale = Math.min(1, q.radius / 620), at = (way, r) => [q.x, q.y, q.z].map((c, i) => c + way[i] * r);
  if (view === 'orbit') {
    e.eph_warp(g, ...at(sun.map((v, i) => v * 0.8 + side[i] * 0.6), 3 * q.radius), q.x, q.y, q.z);
    b.fly(20, [], { each: 10 });
    return { scale };
  }
  // its edge against the sky, from so many tenths of a radius from its middle
  if (view.startsWith('edge')) {
    const far = Number(view.slice(4)) / 10, way = sun.map((v, i) => v * 0.8 + side[i] * 0.6), along = sun.map((v, i) => v * 0.6 - side[i] * 0.8), low = 1 / far, out = Math.sqrt(1 - low * low);
    const limb = way.map((v, i) => v * low + along[i] * out), look = far > 2.5 ? limb.map((v) => v * 0.5) : limb;
    e.eph_warp(g, ...at(way, far * q.radius), ...at(look, q.radius));
    // (what stands there is made some thousands a frame)
    b.fly(150, [], { each: 50, dt: 0 });
    return { scale };
  }
  // the sun some forty degrees up, ahead and to one side
  const up = sun.map((v, i) => v * 0.68 + side[i] * 0.733), north = cross(up, side), n = Math.hypot(...north), flat = side.map((v, i) => v - up[i] * 0.733), f = Math.hypot(...flat);
  const ahead = flat.map((v, i) => (v / f) * 0.8 + (north[i] / n) * 0.6), high = { down: 60, low: 9, near: 2.2 }[view] * scale, tip = { down: 0.42, low: 0.16, near: 0.06 }[view];
  const put = (h) => { q = find(); const from = at(up, h); e.eph_warp(g, ...from, ...from.map((v, i) => v + ahead[i] - up[i] * tip)); return b.fly(3, [], { each: 3, dt: 0 }).altitude; };
  // (once low down, so that the ship is level before it is put where it is to be)
  let h = q.radius + 60 * scale;
  for (let i = 0; i < 5; i++) h -= (put(h) - 12 * scale) * 0.9;
  b.fly(110, [0, 0], { each: 10 });
  for (let i = 0; i < 7; i++) h -= (put(h) - high) * 0.9;
  b.fly(view === 'near' ? 50 : 8, [0, 0], { each: 10 });
  return { scale };
}, [p, view]);
/** Until the planet at hand has its shaders, skin and models, and its ground is sharp. */
export const ripe = (page) => page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD; b.renderer.warm(8); b.step(0); return (b.whole ? b.whole() : b.settled([1, 2, 3, 6, 7, 8])) && b.sharp(); }, null, { timeout: 60000, polling: 60 });

/** Puts the ship of a page there, with all the pixels its screen has, and waits until the ground is as sharp as it gets. */
export async function put(page, view) {
  if (view.beyond) {
    await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.release(); b.pin(devicePixelRatio); });
    await stand(page, view.beyond, view.view);
    return ripe(page);
  }
  await page.evaluate((v) => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
    const named = (name) => JSON.parse(b.text(2)).find((q) => q.name === name);
    b.stop();
    b.pin(devicePixelRatio);
    if (v.start !== undefined) e.eph_start(game, v.start);
    if (v.park && v.at) b.fly(v.at * 60, [0, 0.3]);
    if (v.park) e.eph_park(game, ...v.park);
    if (v.eyelet) { const p = named('THE EYELET'); e.eph_start(game, -1); e.eph_warp(game, p.x + p.radius * v.eyelet * 0.5, p.y, p.z + p.radius * v.eyelet * 0.85, p.x, p.y, p.z); }
    // on the way down, a third of a radius up, just under where the ball it is from space has faded
    if (v.over) {
      e.eph_start(game, -1);
      b.step(0);
      const p = named(v.over);
      e.eph_warp(game, p.x * (1 - (1.25 * p.radius) / Math.hypot(p.x, p.y, p.z)), p.y + p.radius * 0.45, p.z * (1 - (1.25 * p.radius) / Math.hypot(p.x, p.y, p.z)), p.x, p.y, p.z);
    }
    if (v.at && !v.park) b.fly(v.at * 60, [0, 0.3]);
    if (v.fly) b.fly(v.fly, [0, v.down ? -0.06 : 0]);
  }, view);
  await page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD; b.step(0); return b.sharp(); }, null, { timeout: 40000, polling: 50 });
}
