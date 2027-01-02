// The large things on the likes of home worlds and in the halls of giants are solid all the way up (`Scatter.reaches`), without a browser:
//   node checks/solid.mjs [--day D]
// The highest limbs of the highest of them are flown at level, from four sides, on the burn. Nobody gets into one, and nobody is thrown.
// And over the clouds that lanterns hang from there is nothing of them: one flies right over where each has its root.
// A ship that rests on one of those stays there when its flight is left and gone on with, and the camera does not leap.
// The camera stays out of the rock too, and off the ship, where a cliff comes up out of the water.
import { finish, option, say } from '../tools/common.mjs';
import { largeOf, pillarsOf } from '../tools/hall.mjs';
import { frameOf, over, putAt, steer } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { Game, e, numbers } from './core.mjs';

const DT = 1 / 60, HIGH = 78, len = (v) => Math.hypot(...v), unit = (v) => v.map((c) => c / len(v)), sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a.reduce((s, c, i) => s + c * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const off = (rods, q) => Math.min(...rods.map(({ a, b, r }) => { const ab = sub(b, a), u = Math.max(0, Math.min(1, dot(sub(q, a), ab) / Math.max(1e-9, dot(ab, ab)))); return len(sub(q, a.map((c, i) => c + ab[i] * u))) - r; }));

for (const [what, day, pick] of [['pillars of a giant', option('--day', '20261127'), (p) => p.make % 16 === 8], ['large things of a Choir', '20261231', (p) => p.sort?.startsWith('like3')]]) {
  let tried = 0, met = 0, deepest = 9, thrown = 0, planets = 0;
  for (const p of near(day, 4).filter(pick)) {
    if (planets >= 3) break;
    const R = Math.max(620, p.radius), high = (q) => len(q) - R;
    // (the thickest place of each that is so high over the clouds or the ground)
    const its = (p.make % 16 === 8 ? pillarsOf(p).filter((t) => t.model >= 16 && t.model < 32) : largeOf(p)).map((t) => ({ ...t, at: t.rods.flatMap((r) => [0.2, 0.5, 0.8].map((u) => ({ q: r.a.map((c, i) => c + (r.b[i] - c) * u), r: r.r }))).filter((x) => high(x.q) > HIGH + 6).sort((x, y) => y.r - x.r)[0] })).filter((t) => t.at).slice(0, 3);
    if (!its.length) continue;
    planets++;
    const g = over(day, p);
    for (const t of its) for (let k = 0; k < 4; k++) {
      const up = unit(t.at.q), side = unit(cross(up, [0.3, 0.2, 0.9])), ahead = cross(up, side), a = k * Math.PI / 2 + 0.3, way = side.map((c, i) => c * Math.cos(a) + ahead[i] * Math.sin(a)), from = t.at.q.map((c, i) => c + way[i] * (t.at.r + 30));
      if (off(t.rods, from) < 6) continue;
      putAt(g, p, from, t.at.q); tried++;
      let least = 99, was = frameOf(g)?.q, last = 99;
      for (let i = 0; i < 260 && was; i++) {
        const f = frameOf(g); if (!f) break;
        const d = off(t.rods, f.q); least = Math.min(least, d); was = f.q;
        g.frame(DT, ...(d > 3 ? steer(g, f, t.at.q) : [0, 0]), true);
        // (so high up one goes fast: thrown is who goes farther in a frame than in the last, by far)
        const now = frameOf(g), step = now ? len(sub(now.q, was)) : 0; if (step > last + 1.5) thrown = Math.max(thrown, step); last = step;
      }
      if (least < 1.5) met++;
      deepest = Math.min(deepest, least);
    }
    e.eph_free(g.h);
  }
  say(tried > 7 && met > 0.5 * tried && deepest > -0.9 && !thrown, `${what} over ${HIGH} km high: of ${tried} flights at them on ${planets} planets ${met} come to them, none deeper in than ${Math.max(0, -deepest).toFixed(2)} km, and ${thrown ? `one is thrown ${thrown.toFixed(1)} km in a frame` : 'none is thrown'}`);
}
{ let tried = 0, past = 0, nearest = 0;
  for (const p of near('20261127', 4).filter((q) => q.make % 16 === 8)) {
    const its = pillarsOf(p).filter((t) => t.model < 16); if (!its.length || tried > 15) continue;
    const g = over('20261127', p);
    for (const t of its.filter((_, i) => i % 9 === 0).slice(0, 8)) {
      // (the clouds are 75 of its own km over its middle; and 9 more, in the same)
      const up = unit(t.at), R = len(t.at) + 80 * t.size, side = unit(cross(up, [0.3, 0.2, 0.9])), at = (k) => unit(up.map((c, i) => c * R + side[i] * k)).map((c) => c * R);
      putAt(g, p, at(-34), at(30)); tried++; let least = 99;
      for (let i = 0; i < 420; i++) { const f = frameOf(g); if (!f) break; const along = dot(f.q, side); least = Math.min(least, len(sub(unit(f.q), up)) * R); if (along > 15) break; g.frame(DT, ...steer(g, f, at(Math.min(60, along + 30))), true); }
      if (least < 1.5) past++; nearest = Math.max(nearest, least);
    }
    e.eph_free(g.h);
  }
  say(tried > 7 && past === tried, `${past} of ${tried} ships fly over the root of a lantern, five of its km over the clouds, as if nothing were there${past < tried ? `; one comes no nearer than ${nearest.toFixed(1)} km` : ''}`);
}
{ let tried = 0, down = 0, deepest = 9, thrown = 0; // and from over it down into the clouds right there, or beside its middle. (How deep one is in it goes by the shorter way out: to its side, or up)
  for (const p of near('20261127', 4).filter((q) => q.make % 16 === 8)) {
    const list_ = pillarsOf(p).filter((t) => t.model < 16); if (!list_.length || tried > 15) continue;
    const g = over('20261127', p);
    for (const t of list_.filter((_, i) => i % 9 === 4).slice(0, 8)) {
      const up = unit(t.at), side = unit(cross(up, [0.3, 0.2, 0.9])), R = len(t.at) + 92 * t.size, by = (tried % 3) * 2, at = (h) => up.map((c, i) => c * (R + h) + side[i] * by);
      putAt(g, p, at(0), at(-60)); tried++; let last = 99, touch = false;
      for (let i = 0; i < 700; i++) { const f = frameOf(g); if (!f) break; g.frame(DT, ...steer(g, f, at(-60)), i < 90); const now = frameOf(g), step = now ? len(sub(now.q, f.q)) : 0;
        if (step > last + 0.6) thrown = Math.max(thrown, step); last = Math.max(step, last * 0.9); if (now && g.debug().deep > 0) deepest = Math.min(deepest, Math.max(off(t.rods, now.q), -g.debug().deep)); if (now && g.debug().deep > 0 && off(t.rods, now.q) < 0.5) touch = true; if (now && len(now.q) < R - 27 * t.size) break; }
      if (touch) down++;
    }
    e.eph_free(g.h);
  }
  say(tried > 7 && down > 0.5 * tried && deepest > -0.3 && !thrown, `${tried} ships go down into the clouds over the root of one, and ${down} come to it: none gets farther into it than ${Math.max(0, -deepest).toFixed(2)} km, and ${thrown ? `one is thrown ${thrown.toFixed(1)} km in a frame` : 'none is thrown'}`);
}
{ // who rests on a root stays there, when the flight is left and gone on with as well; and the camera neither leaps nor comes onto the ship, whatever way one looks from there
  const p = near('20261127', 4).find((q) => q.name === 'ZEPHVEL-2' && q.make % 16 === 8), all = pillarsOf(p); let n = 0, moved = 0, leap = 1, least = 9, refused = 0;
  for (const i of [0, 1, 2, 5, 9]) for (const [h, to] of [[80, [0, 50, 0]], [76, [0, 110, 0]], [76, [30, 90, 0]], [79, [30, 79, 0]]]) {
    const t = all[i], g = over('20261127', p), again = new Game('20261127'); putAt(g, p, t.to([0, h, 0]), t.to(to)); n++; let was = 0;
    for (let k = 0; k < 150; k++) { g.frame(DT, 0, 0, false, { slow: true }); const f = frameOf(g), arm = len(sub(f.eye, f.q)); if (k > 3) { leap = Math.max(leap, arm / was, was / arm); least = Math.min(least, arm); } was = arm; }
    const q = frameOf(g).q; if (again.takeUp(g.putDown())) { again.frame(0, 0, 0, false, { slow: true }); moved = Math.max(moved, len(sub(frameOf(again).q, q))); } else refused++;
    e.eph_free(g.h); e.eph_free(again.h);
  }
  say(!refused && moved < 0.01, `${n} ships that rest over the root of one are left and gone on with: none is moved by more than ${moved.toFixed(2)} km`);
  say(leap < 1.25 && least > 0.2, `and their camera comes no nearer than ${least.toFixed(2)} km, and never by more than ${leap.toFixed(2)} in a frame`);
}
{ // beside a cliff under water: round one spot, so near to it that there is hardly room for a lens, and farther and farther about
  const g = new Game('20261231'), R = 1950, k = e.eph_baker(0, 6, 1, R), into = (q) => numbers(unit(q), 3, (a, n, o, m) => e.eph_land(k, a, n, o, m))[0] - (len(q) - R); let s = 11; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  g.start(6);
  for (const [wide, many, deep] of [[0.006, 60, () => -0.1 - 0.2 * r()], [0.003, 50, () => -0.2 - 1.3 * r()], [0.03, 50, () => -0.2 - 1.3 * r()]]) {
    let inn = 0, seen = 0, least = 9, leap = 1, swing = 0;
    for (let i = 0; i < many; i++) {
      const la = -14.81 + wide * (2 * r() - 1), lo = 37 + wide * (2 * r() - 1), at = deep(); let was = null;
      g.park(6, la, lo, at, 360 * r(), -25 + 50 * r());
      for (let j = 0; j < 100; j++) {
        g.frame(DT, i % 4 === 1 ? 0.6 : 0, i % 4 === 2 ? 0.3 : 0, false, { slow: i % 4 !== 3 }); const f = frameOf(g); if (!f || j < 11) continue;
        // (not while the ship lies in the surface itself, where the lens is on its way from one side of it to the other)
        if (into(f.q) > -0.05 || g.debug().deep < 0.05) { was = null; continue; }
        const off = sub(f.eye, f.q), arm = len(off), way = unit(off); seen++; if (into(f.eye) > 0.02) inn++; least = Math.min(least, arm);
        if (was) { leap = Math.max(leap, arm / was.arm, was.arm / arm); swing = Math.max(swing, 2 * Math.asin(Math.min(1, len(sub(way, was.way)) / 2)) * 180 / Math.PI); } was = { arm, way };
      }
    }
    say(seen > 50 * many && !inn && least > 0.15 && leap < 1.25 && swing < 12, `within ${wide} degrees of a cliff under water, ${many} starts: the camera is in the rock in ${inn} of ${seen} frames, comes no nearer to the ship than ${least.toFixed(2)} km, and never by more than ${leap.toFixed(2)} or round it by ${swing.toFixed(0)} degrees in a frame`);
  }
  e.eph_free(g.h); e.eph_baker_free(k);
}
finish();
