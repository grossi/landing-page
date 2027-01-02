// Where the tools that time a frame put the ship, and how: gpu.mjs, versus.mjs.
import { WORLDS } from './common.mjs';
import { lightOf } from './light.mjs';
import { firstLong } from './long.mjs';
import { near } from './planets.mjs';

/** The nearest planet beyond home of each sort on the day that the tools use. */
const STRANGERS = Object.fromEntries(near('20261127', 4).reverse().map((p) => [p.sort, p]));

/** Places along the long things (src/worlds/7_long.blood): of the nearest planet of that day that has one of a kind, by both its numbers of km from its beginning or, less than nothing,
 *  from its end: from where, so high over the ground, to where. They are told in the planet's own frame, so that a build without it can be put there too. */
const ALONG = {}, LONGS = {
  vein: [1, [['in it', 200, 3, 240, 4], ['its well', -60, 20, 0, 8, 24], ['its lake', 4, 5, 60, 0], ['its last', -52, 8, -0.01, 13, 5], ['high', 260, 60, 460, 0, 20]]],
  wall: [2, [['in its lane', 300, 12.5, 340, 11.5], ['beside it', 300, 7, 330, 8, 22], ['its neck', 75, 22, 0.01, 10, 9], ['its end', -150, 16, -20, 3], ['in the last', -24, 4.4, -0.01, 4.4], ['high', 260, 60, 460, 0, 20]]],
  cover: [3, [['in it', 300, 4.5, 340, 4.5], ['over it', 300, 24, 350, 6, 14], ['its hall', 45, 30, 0.01, 6, 12], ['its end', -75, 4.5, -25, 2], ['its stair', -30, 12, -0.01, -2], ['high', 260, 60, 460, 0, 20]]],
  skips: [4, [['at its first', 66, 14, 0.01, 8, 9], ['in its first', 0.5, 5, 40, 9], ['its stone', -38, 9, -0.01, 4], ['its last', -120, 12, -0.01, 3], ['high', 200, 60, 420, 0, 20]]],
};
for (const [what, [kind, spots]] of Object.entries(LONGS)) {
  const its = firstLong(near('20261127', 4), kind); if (!its) continue;
  for (const [name, at, high, to, over, aside = 0] of spots) {
    const { l, p } = its, [from, end] = l.runs[0], spot = (km, up, x) => { const { d, way } = l.on(0, km < 0 && name !== 'its well' ? end + km / l.R : from + km / l.R), side = [d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]], h = l.land([d])[0][0]; return d.map((c, i) => c * (l.R + h + up) + side[i] * x); };
    ALONG[`${what}, ${name}`] = { beyond: p, view: { from: spot(at, high, aside), to: spot(to, over, 0) } };
  }
  its.l.free();
}

// (and along the light of the nearest dark giant)
{ const p = near('20261127', 5).find((q) => lightOf(q)), l = p && lightOf(p); if (l) for (const [name, s, y, to, over, x = 0] of [['in its gorge', 200, -44, 260, -46], ['over it', 200, 14, 300, -20, 10], ['its tree', 462, -12, 560, -6, -8], ['high', 200, 70, 420, 0, 30]]) ALONG[`light, ${name}`] = { beyond: p, view: { from: l.way(s, y, x), to: l.way(to, over) } }; }

export const VIEWS = {
  ...ALONG,
  space: { start: -1 }, 'the Eyelet': { eyelet: 5 }, 'the Eyelet, far': { eyelet: 16 }, 'the Eyelet, the edge': { eyelet: 2.6 }, 'the Eyelet, inside': { eyelet: 2.6, fly: 150 },
  ...Object.fromEntries(WORLDS.flatMap((name, k) => [[`world ${k} glide`, { start: k, fly: 60 }], [`world ${k} place`, { start: k, fly: 420, down: 1 }], [`world ${k} high`, { over: name }]])),
  'world 5 flood': { start: 5, fly: 60, at: 75 }, 'world 5 night': { start: 5, park: [5, 35, 147.5, 3, 30, -14] }, 'world 5 night, high': { start: 5, park: [5, 20, 115, 25, 30, -20] }, 'world 4 tornado': { park: [4, -10.4, -28.6, 6, 90, 0] }, 'world 4 heads': { start: 4, at: 62, park: [4, -7.02, -30.34, 13.7, -48, -14] },
  'world 0 mouth': { start: 0, at: 24, park: [0, 8, 18, 20, -80, -20] }, 'world 0 stopped': { start: 0, at: 57, park: [0, -14, -171, 22, 28, -8] }, 'world 0 patience': { start: 0, at: 63, park: [0, 11, -62.2, 2.4, 287, 14] },
  'world 6 listener': { start: 6, at: 107, park: [6, -15.5, 153.5, 16, -40, -14] }, 'world 6 hall': { start: 6, at: 112, park: [6, -14, 152.2, 2.5, -84, 2] }, 'world 6 ear': { start: 6, at: 5, park: [6, 13.2, -72.3, 8, 15, -10] }, 'world 6 night': { start: 6, at: 5, park: [6, -5, 170, 60, 0, -20] },
  // under it: on the reef, among grass and in the kelp, over the edge, at the bottom, and by night
  'world 6 reef': { start: 6, at: 5, park: [6, 8.26, -5.65, -4.2, 60, -6] }, 'world 6 grass': { start: 6, at: 5, park: [6, 6.54, -4.35, -4.2, 60, -4] }, 'world 6 kelp': { start: 6, at: 5, park: [6, 8.96, -5.24, -12, 80, 6] }, 'world 6 edge': { start: 6, at: 5, park: [6, 7.3, -7.4, -10, 180, -18] },
  'world 6 wall': { start: 6, at: 5, park: [6, 7.02, -7.6, -26, 300, 5] }, 'world 6 terrace': { start: 6, at: 5, park: [6, 5.82, -4.1, -42.5, 60, -3] }, 'world 6 vents': { start: 6, at: 5, park: [6, 6.12, -7.1, -73, 140, -5] }, 'world 6 dark kelp': { start: 6, at: 5, park: [6, 4.04, 152.1, -12, 80, 6] },
  ...Object.fromEntries(Object.entries(STRANGERS).sort().flatMap(([sort, p]) => ['low', 'near'].map((view) => [`${sort} ${view}`, { beyond: p, view }]))),
};

/** Puts the ship over a planet beyond home (planets.mjs), on its day side: `orbit`, its edge from `edge14`, 1.4 radii, and the like, or `down`, `low` or `near` the
 *  ground with the sun ahead and to one side; or from one place to another, both in the planet's frame, local km. Null if it is not there. */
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
  // (several stars may have its name: the one it goes round is the nearest)
  if (p.star) { const s = list().filter((x) => x.name === p.star).sort((v, w) => Math.hypot(v.x - q.x, v.y - q.y, v.z - q.z) - Math.hypot(w.x - q.x, w.y - q.y, w.z - q.z))[0]; if (s) { const v = [s.x - q.x, s.y - q.y, s.z - q.z], n = Math.hypot(...v); sun = v.map((x) => x / n); } }
  const t = Math.abs(sun[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  let side = cross(sun, t);
  const m = Math.hypot(...side);
  side = side.map((v) => v / m);
  const scale = Math.min(1, q.radius / 620), at = (way, r) => [q.x, q.y, q.z].map((c, i) => c + way[i] * r);
  if (view.from) {
    // which way it is turned: where the eye is in its own frame, from three sides
    const there = () => { q = find(); const own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g, ...at(w, 4 * q.radius), q.x, q.y, q.z); b.fly(1, [], { each: 1, dt: 0 }); return b.module.planets(g).find((r) => r.seed === p.seed).way; }), on = (d) => at(own.map((w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]), scale); e.eph_warp(g, ...on(view.from), ...on(view.to)); };
    there();
    b.fly(110, [0, 0], { each: 10 });
    there();
    b.fly(3, [0, 0], { each: 3, dt: 0 });
    return { scale };
  }
  if (view === 'orbit') {
    e.eph_warp(g, ...at(sun.map((v, i) => v * 0.8 + side[i] * 0.6), 3 * q.radius), q.x, q.y, q.z);
    b.fly(20, [], { each: 10 });
    return { scale };
  }
  // its landmark, from so many tenths of a radius (`mark20`), from the side with the sky behind it
  // (`marked`), from low down some way before it (`marklow`), from over its lowest ground (`markin`);
  // and along the cliff where two lands meet, from the lower one (`cliff`)
  if (view.startsWith('mark') || view === 'cliff') {
    if (p.mark === 'none') return null;
    // which way it is turned: where the eye is in its own frame, from three sides
    const own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => {
      e.eph_warp(g, ...at(w, 4 * q.radius), q.x, q.y, q.z);
      b.fly(1, [], { each: 1, dt: 0 });
      const list = b.module.planets(g).find((r) => r.seed === p.seed);
      return list.way;
    });
    const turned = (d) => own.map((w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]);
    const m = turned(p.way), day = m[0] * sun[0] + m[1] * sun[1] + m[2] * sun[2];
    // (nobody sees one by night)
    if (day < 0.25) return null;
    let aside = cross(m, sun);
    const k = Math.hypot(...aside);
    aside = aside.map((v) => v / k);
    // (how high the ground is there, on whatever body it lies)
    const ground = (d) => { const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), f = b.module.take(24), o = b.module.take(24), l = Math.hypot(...d); b.module.f64(f, 3).set(d.map((v) => v / l)); e.eph_land(k, f, 3, o, 3); const h = b.module.f64(o, 3)[0]; e.eph_baker_free(k); return h * scale; };
    const inside = (w) => own.reduce((s, o, i) => s.map((v, j) => v + o[j] * w[i]), [0, 0, 0]);
    if (view === 'cliff') {
      if (p.mark !== 'meet') return null;
      // over the border at two places, some way from each other: where the land climbs the most over 12 km
      const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), from = b.module.take(30000), to = b.module.take(30000), stretch = p.radius / scale, step = 1.5 / stretch, side = cross(p.way, p.pole);
      const climb = (turn) => {
        const mid = p.way.map((v, i) => v * Math.cos(turn) + side[i] * Math.sin(turn)), dirs = [];
        for (let i = 0; i < 1000; i++) { const a = (i - 500) * Math.min(step, 0.0007), d = mid.map((v, j) => v * Math.cos(a) + p.pole[j] * Math.sin(a)); dirs.push(d); }
        b.module.f64(from, 3000).set(dirs.flat());
        e.eph_land(k, from, 3000, to, 3000);
        const high = Array.from(b.module.f64(to, 3000)).filter((_, i) => i % 3 === 0), mean = (i, n) => { let s = 0; for (let j = 0; j < n; j++) s += high[i + j]; return s / n; }, n = Math.round(8 / (Math.min(step, 0.0007) * stretch));
        let best = n * 3;
        for (let i = n * 3; i < 1000 - n * 3; i++) if (mean(i + n, n * 2) - mean(i - n * 3, n * 2) > mean(best + n, n * 2) - mean(best - n * 3, n * 2)) best = i;
        return [dirs[best - n], high[best - n], dirs[best], high[best]];
      };
      const [here, low] = climb(0), [, , on, next] = climb(45 / stretch);
      e.eph_baker_free(k);
      const there = () => e.eph_warp(g, ...at(turned(here), q.radius + (low + 4.5) * scale), ...at(turned(on), q.radius + (next + 1) * scale));
      there();
      b.fly(110, [0, 0], { each: 10 });
      q = find();
      there();
    } else if (view === 'markin') {
      // the lowest of the ground about its middle, and the lowest some forty km on from there
      const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), from = b.module.take(30000), to = b.module.take(30000), stretch = p.radius / scale;
      const lowest = (mid, near, far) => {
        const u = Math.abs(mid[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], a = cross(mid, u), n = Math.hypot(...a), c = cross(mid, a.map((v) => v / n)), dirs = [];
        for (let i = 0; i < 1000; i++) { const r = near + ((far - near) * i) / 1000, t = i * 2.39996, d = mid.map((v, j) => v + r * ((a[j] / n) * Math.cos(t) + c[j] * Math.sin(t))), l = Math.hypot(...d); dirs.push(d.map((v) => v / l)); }
        b.module.f64(from, 3000).set(dirs.flat());
        e.eph_land(k, from, 3000, to, 3000);
        const high = b.module.f64(to, 3000);
        let best = 0;
        for (let i = 1; i < 1000; i++) if (high[i * 3] < high[best * 3]) best = i;
        return [dirs[best], high[best * 3]];
      };
      const [here, low] = lowest(p.way, 0, 0.2), [on, next] = lowest(here, 36 / stretch, 44 / stretch);
      e.eph_baker_free(k);
      const there = () => e.eph_warp(g, ...at(turned(here), q.radius + (low + 2.5) * scale), ...at(turned(on), q.radius + (next + 5) * scale));
      there();
      b.fly(110, [0, 0], { each: 10 });
      q = find();
      there();
    } else if (view === 'marked') { const from = aside.map((v, i) => v * 0.82 + m[i] * 0.57); e.eph_warp(g, ...at(from, 1.7 * q.radius), ...at(m, q.radius + ground(p.way))); } else if (view === 'marklow') {
      const wide = Math.max(p.wide, 0.05), a = Math.min(0.5, wide * 1.6 + 0.05), way = m.map((v, i) => v * Math.cos(a) + aside[i] * Math.sin(a)), low = ground(inside(way)), foot = ground(p.way);
      const there = () => e.eph_warp(g, ...at(way, q.radius + low + 8 * scale), ...at(m, q.radius + foot - p.tall * 0.4 * scale));
      // (once to be level, and once more to look)
      there();
      b.fly(110, [0, 0], { each: 10 });
      q = find();
      there();
    } else { const from = m.map((v, i) => v * 0.94 + sun[i] * 0.33), n = Math.hypot(...from); e.eph_warp(g, ...at(from.map((v) => v / n), (Number(view.slice(4)) / 10) * q.radius), q.x, q.y, q.z); }
    b.fly(150, [], { each: 50, dt: 0 });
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
  // its night side, from space, over the pole of its aurora (which is as far from its axis as may be: any will do)
  if (view === 'night') {
    e.eph_warp(g, ...at(sun.map((v, i) => -v * 0.94 + side[i] * 0.34), 2.2 * q.radius), q.x, q.y, q.z);
    b.fly(60, [], { each: 20, dt: 0 });
    return { scale };
  }
  // the sun some forty degrees up, ahead and to one side; or well under the horizon (`dark`)
  const up = view === 'dark' ? sun.map((v, i) => -v * 0.5 + side[i] * 0.866) : sun.map((v, i) => v * 0.68 + side[i] * 0.733), north = cross(up, side), n = Math.hypot(...north), flat = side.map((v, i) => v - up[i] * 0.733), f = Math.hypot(...flat);
  const ahead = flat.map((v, i) => (v / f) * 0.8 + (north[i] / n) * 0.6), high = { down: 60, low: 9, dark: 5, near: 2.2 }[view] * scale, tip = { down: 0.42, low: 0.16, dark: -0.1, near: 0.06 }[view];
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
