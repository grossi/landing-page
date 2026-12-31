// Stands at a place where something happens by itself on a bare planet (src/worlds/7_events.blood), for pictures and checks.

/** Puts the game that `page` has open near the nearest such place of planet `p` (from planets.mjs): `far` km from it and
 *  `high` over it, by day or by `night`. Null if there is none. After that `there()` in the page goes back to it, for the
 *  planet moves on, and `turned(round, over, toward)` looks from there to one side and up, by radians.
 *  `upward()` is the way up there.
 *  With `hall`, the number of a crop, it is about the `which`th nearest thing of that crop instead: then `within(eye, to)`
 *  puts the ship at one point of its model, looking at another. */
export async function goThere(page, p, { sort, night = false, far = 34, high = 7, hall = null, which = 0 }) {
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade, .eph-loading { display: none !important; }' });
  return page.evaluate(([p, night, far, high, sort, hall, which]) => {
    const b = window.__EPHEMERIS_BLOOD, e = b.exports, g = b.game, m = b.module;
    b.stop(); b.pin(1); e.eph_start(g, -1);
    const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
    const find = () => JSON.parse(b.text(2)).filter((q) => q.name === p.name).sort((s, t) => Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) - Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z))[0];
    // (several stars may have its name: the one it goes round is the nearest)
    const starOf = (q) => { const off = (s) => Math.hypot(s.x - q.x, s.y - q.y, s.z - q.z); return JSON.parse(b.text(2)).filter((s) => s.name === p.star).sort((s, t) => off(s) - off(t))[0]; };
    e.eph_warp(g, p.x + p.radius * 4, p.y, p.z, p.x, p.y, p.z); b.fly(4, [], { each: 2 });
    let q = find(), sun = [-0.790231, 0.597492, 0.134917];
    const scale = Math.min(1, p.radius / 620), stretch = p.radius / scale;
    if (p.star) { const s = starOf(q); if (s) sun = unit([s.x - q.x, s.y - q.y, s.z - q.z]); }
    const at = (w, r) => [q.x, q.y, q.z].map((c, i) => c + w[i] * r);
    // its axes, from where the eye is in its own frame
    let own = []; const axes = () => { q = find(); own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g, ...at(w, 4 * q.radius), q.x, q.y, q.z); b.fly(1, [], { each: 1, dt: 0 }); return m.planets(g).find((r) => r.seed === p.seed).way; }); }; axes();
    const out_ = (d) => own.map((w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]), in_ = (d) => [0, 1, 2].map((i) => own[0][i] * d[0] + own[1][i] * d[1] + own[2][i] * d[2]);
    // the light from one side, some forty degrees up; or none
    const side = unit(cross(sun, Math.abs(sun[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), up = in_(sun.map((c, i) => (night ? -0.6 : 0.68) * c + (night ? 0.8 : 0.733) * side[i]));
    // (what comes down a mountain is seen from below it)
    const lowest = (d) => {
      if (sort !== 15) return null;
      const x = unit(cross(d, [0.3, 0.8, 0.5])), y = cross(d, x), h = e.eph_baker(p.seed, p.dealt, 0, p.radius), dirs = Array.from({ length: 24 }, (_, i) => { const w = (i / 24) * 6.2832; return x.map((c, j) => c * Math.cos(w) + y[j] * Math.sin(w)); });
      m.f64(from, 72).set(dirs.flatMap((w) => unit(d.map((c, j) => c + (w[j] * 14) / stretch)))); e.eph_land(h, from, 72, to, 72); e.eph_baker_free(h);
      const high = Array.from(m.f64(to, 72)).filter((_, i) => i % 3 === 0); return dirs[high.indexOf(Math.min(...high))];
    };
    const from = m.take(600), to = m.take(8000), k = e.eph_baker(p.seed, p.dealt, 0, p.radius);
    m.f64(from, 3).set(up.map((c) => c * (stretch + 5)));
    if (hall !== null) {
      m.f64(from, 3).set(up.map((c) => c * (stretch + 40)));
      const big = m.take(60000 * 8), n = e.eph_things(k, p.make, from, 3, big, 60000), v = Array.from(m.f64(big, n * 12)), all = Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)).filter((t) => t[0] === hall && t[9] > 2.5); e.eph_baker_free(k);
      const off = (t) => Math.hypot(...up.map((c, i) => c * stretch - t[2 + i])), it = all.sort((a, c) => off(a) - off(c))[which];
      if (!it) return null;
      const [, , x, y, z, qx, qy, qz, qw, wide, tall] = it, turned = ([a, b, c]) => { const u = 2 * (qy * c - qz * b), v = 2 * (qz * a - qx * c), w = 2 * (qx * b - qy * a); return [a + qw * u + qy * w - qz * v, b + qw * v + qz * u - qx * w, c + qw * w + qx * v - qy * u]; };
      const place = ([a, b, c]) => { const t = turned([a * wide, b * tall, c * wide]), g = [x + t[0], y + t[1], z + t[2]], r = Math.hypot(...g); return at(out_(g.map((w) => w / r)), r * scale); };
      // from one place to another, both in the thing's own measure
      window.within = (eye, to) => { axes(); e.eph_warp(g, ...place(eye), ...place(to)); };
      // a point toward the sun from another, in the same measure
      window.sunward = (eye) => { axes(); const s_ = p.star && starOf(q), [a, b_, c] = in_(s_ ? unit([s_.x - q.x, s_.y - q.y, s_.z - q.z]) : sun), u = 2 * (-qy * c + qz * b_), v = 2 * (-qz * a + qx * c), w = 2 * (-qx * b_ + qy * a); return [a + qw * u - qy * w + qz * v, b_ + qw * v - qz * u + qx * w, c + qw * w - qx * v + qy * u].map((m_, i) => eye[i] + m_); };
      return { n: all.length, name: p.name, radius: p.radius, wide, tall, model: it[1], off: off(it) };
    }
    const n = e.eph_scenes(k, from, 3, to, 1000), v = Array.from(m.f64(to, n * 5)); e.eph_baker_free(k);
    const near = Array.from({ length: n }, (_, i) => v.slice(i * 5, i * 5 + 5)).sort((a, c) => Math.hypot(...a.slice(0, 3).map((x, i) => x - up[i] * stretch)) - Math.hypot(...c.slice(0, 3).map((x, i) => x - up[i] * stretch)))[0];
    if (!near) return null;
    const r = Math.hypot(...near.slice(0, 3)), d = unit(near.slice(0, 3)), aside = lowest(d) ?? unit(cross(d, in_(sun))), a = far / stretch, way = d.map((c, i) => c * Math.cos(a) + aside[i] * Math.sin(a));
    // (`round` and `over`, radians: with the head turned to one side, and up. `toward`: from what else than the place)
    const look = (round, over, toward) => {
      const eye = at(out_(way), (r + high) * scale), to = toward ?? at(out_(d), (r + high * 0.75) * scale).map((c, i) => c - eye[i]), up = unit(out_(way)), right = unit(cross(to, up));
      const by = (v, axis, w) => { const c = Math.cos(w), s = Math.sin(w), x = cross(axis, v), k = (1 - c) * (axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]); return v.map((q, i) => q * c + x[i] * s + axis[i] * k); };
      const aim = by(by(to, right, over), up, -round);
      e.eph_warp(g, ...eye, ...eye.map((c, i) => c + aim[i]));
    };
    window.there = () => { axes(); look(0, 0); };
    window.turned = look;
    window.upward = () => unit(out_(way));
    window.there(); b.fly(60, [0, 0, 0, 1], { each: 10 }); window.there();
    return { n, name: p.name, radius: p.radius };
  }, [p, night, far, high, sort, hall, which]);
}
