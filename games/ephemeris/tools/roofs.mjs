// What a ship can fly under, through or into on the bare planets, without a browser:
//   node tools/roofs.mjs [--rooms] [--layer 2] [--day 20261231] [--spots 3] [form ...]
// A form is `make >> 4`: a sort (0 to 15), a pair (16 to 27) or a sort with its second family (28 to 38). For each: how many
// large things stand about, how many of them have a straight way under a roof with a kilometer to spare on every side
// (`WANTS`), how wide the widest are, how closed in one is there, and how far it is from anywhere to the next. `--rooms` looks for
// more: a room that can be reached from outside and has three fifths of the sky shut off. `--layer` is only one crop.
import { e, numbers } from '../checks/core.mjs';
import { args, flag, option } from './common.mjs';
import { near } from './planets.mjs';

const rooms = flag('--rooms'), only = option('--layer', ''), day = option('--day', '20261231'), spots = Number(option('--spots', 3)), forms = args.length ? args.map(Number) : Array.from({ length: 39 }, (_, i) => i).filter((f) => f < 16 || f > 27), WANTS = 1;
const all = near(day, 5), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
/** How far `p` is from the nearest of the rods, less how thick that is. */
const room = (rods, x, y, z) => { let least = 1e9; for (const [ax, ay, az, bx, by, bz, r] of rods) { if (r < 0) { const q = -1 - r, c = Math.cos(q), s = Math.sin(q), u = Math.abs((x - ax) * c - (z - az) * s) - bx, v = Math.abs(y - ay) - by, w = Math.abs((x - ax) * s + (z - az) * c) - bz; least = Math.min(least, Math.hypot(Math.max(0, u), Math.max(0, v), Math.max(0, w)) + Math.min(0, Math.max(u, v, w))); continue; } const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l)) : 0; least = Math.min(least, Math.hypot(x - ax - t * dx, y - ay - t * dy, z - az - t * dz) - r); } return least; };
/** Whether a ray from there meets them within `far`. */
const meets = (rods, p, d, far) => { let t = 0; for (let i = 0; i < 60 && t < far; i++) { const r = room(rods, p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); if (r < 0.03) return true; t += Math.max(0.03, r); } return false; };
const SKY = Array.from({ length: 40 }, (_, i) => { const y = (i + 0.5) / 40, a = i * 2.39996, w = Math.sqrt(1 - y * y); return [w * Math.cos(a), y, w * Math.sin(a)]; });
const middle = (l, q = 0.5) => [...l].sort((a, b) => a - b)[Math.floor(q * (l.length - 1))];
for (const form of forms) {
  const its = all.filter((p) => p.make === 7 + 16 * form).slice(0, spots), hulls = new Map(), found = [], steps = [], insides = [], inside = []; let things = 0;
  for (const [n, p] of its.entries()) {
    const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), R = p.radius / Math.min(1, p.radius / 620), way = unit([0.61 - n * 0.7, 0.5 + n * 0.2, 0.615 - n * 0.3]), at = way.map((c) => c * (R + 3));
    let many = 0; const rows = numbers(way.map((c) => c * (R + 40)), 60000, (a, c, o, m) => { many = e.eph_things(k, p.make, a, c, o, m); });
    const good = [], inner = [];
    for (let i = 0; i < many; i++) {
      const [layer, model, x, y, z, qx, qy, qz, qw, wide, tall] = rows.slice(i * 12, i * 12 + 12), q = [qx, qy, qz, qw];
      if ((only && layer !== Number(only)) || Math.max(wide, tall) < 2.5 || Math.hypot(x - at[0], y - at[1], z - at[2]) > 130) continue;
      things++;
      const key = `${layer} ${model}`; if (!hulls.has(key)) { let c = 0; const v = numbers([], 7 * 800, (a, l, o, m) => { c = e.eph_hull(p.make, layer, model, o, m); }); hulls.set(key, Array.from({ length: c }, (_, j) => v.slice(j * 7, j * 7 + 7))); }
      const rods = hulls.get(key).map((r) => [r[0] * wide, r[1] * tall, r[2] * wide, r[3] * wide, r[4] * tall, r[5] * wide, r[6] < 0 ? r[6] : r[6] * wide]); if (!rods.length) continue;
      const reach = Math.max(...rods.map((r) => Math.max(Math.hypot(r[0], r[2]), Math.hypot(r[3], r[5])) + r[6])), top = Math.max(...rods.map((r) => Math.max(r[1], r[4]) + r[6])), low = Math.min(...rods.map((r) => Math.min(r[1], r[4]) - r[6]));
      // how high the ground is, from its foot, on a grid
      const N = 13, wideness = reach * 1.3, foot = Math.hypot(x, y, z), dirs = [];
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const v = turn(q, [(a / (N - 1) * 2 - 1) * wideness, 0, (b / (N - 1) * 2 - 1) * wideness]); dirs.push(...unit([x + v[0], y + v[1], z + v[2]])); }
      const high = numbers(dirs, dirs.length, (a, c, o, m) => e.eph_land(k, a, c, o, m)).filter((_, j) => j % 3 === 0).map((h, j) => { const g = R + h, v = [dirs[j * 3] * g - x, dirs[j * 3 + 1] * g - y, dirs[j * 3 + 2] * g - z]; return turn([-qx, -qy, -qz, qw], v)[1]; });
      const ground = (u, w) => { const a = Math.min(N - 1, Math.max(0, Math.round((u / wideness + 1) / 2 * (N - 1)))), b = Math.min(N - 1, Math.max(0, Math.round((w / wideness + 1) / 2 * (N - 1)))); return high[a * N + b]; };
      let best = null;
      const from = Math.min(low, 0, ...high);
      for (let h = 0; h < 8; h++) for (let j = 0; j < 9; j++) for (let l = 0; l < 7; l++) {
        const a = (h / 8) * Math.PI, off = ((j - 4) / 5) * reach, up = from + ((l + 0.6) / 7) * (top - from), d = [Math.cos(a), Math.sin(a)]; let least = 1e9, roof = null;
        for (let s = 0; s <= 14 && least > (best?.least ?? WANTS); s++) { const g = (s / 7 - 1) * reach, u = -d[1] * off + d[0] * g, w = d[0] * off + d[1] * g; least = Math.min(least, room(rods, u, up, w), up - ground(u, w)); }
        if (least <= (best?.least ?? WANTS)) continue;
        for (let s = 2; s <= 12; s++) { const g = (s / 7 - 1) * reach, u = -d[1] * off + d[0] * g, w = d[0] * off + d[1] * g; if (meets(rods, [u, up, w], [0, 1, 0], top - up + 1)) { const shut = SKY.filter((v) => meets(rods, [u, up, w], v, 2.5 * reach)).length / SKY.length; if (shut > (roof ?? 0)) roof = shut; } }
        if (roof !== null) best = { least, roof };
      }
      // a room: what can be reached from outside and has three fifths of the sky shut off
      if (rooms) {
        const M = 25, cell = (2 * wideness) / (M - 1), H = Math.ceil((top - from) / cell) + 3, free = new Float32Array(M * M * H), on = (a, b, c) => (a * M + b) * H + c;
        const spot = (a, b, c) => [a * cell - wideness, from + c * cell, b * cell - wideness], seen = new Uint8Array(M * M * H), queue = [];
        for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) for (let c = 0; c < H; c++) { const [u, up, w] = spot(a, b, c); free[on(a, b, c)] = Math.min(room(rods, u, up, w), up - ground(u, w)); if ((a % (M - 1) === 0 || b % (M - 1) === 0 || c === H - 1) && free[on(a, b, c)] > 0.45) { seen[on(a, b, c)] = 1; queue.push([a, b, c]); } }
        while (queue.length) { const [a, b, c] = queue.pop(); for (const [i, j, l] of [[a - 1, b, c], [a + 1, b, c], [a, b - 1, c], [a, b + 1, c], [a, b, c - 1], [a, b, c + 1]]) if (i >= 0 && j >= 0 && l >= 0 && i < M && j < M && l < H && !seen[on(i, j, l)] && free[on(i, j, l)] > 0.45) { seen[on(i, j, l)] = 1; queue.push([i, j, l]); } }
        // (and the ground hides the sky as well)
        const shut = (p) => SKY.filter((v) => { for (let s = cell; s < 2.5 * reach; s += cell) { const q_ = [p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s]; if (Math.abs(q_[0]) < wideness && Math.abs(q_[2]) < wideness && q_[1] < ground(q_[0], q_[2])) return true; } return meets(rods, p, v, 2.5 * reach); }).length / SKY.length;
        let much = 0, widest = 0, most = 0;
        for (let a = 1; a < M - 1; a++) for (let b = 1; b < M - 1; b++) for (let c = 0; c < H - 1; c++) { const f = free[on(a, b, c)]; if (!seen[on(a, b, c)] || f < 0.5 || (a + 2 * b + 3 * c) % 7) continue; const p = spot(a, b, c); if (!meets(rods, p, [0, 1, 0], top - p[1] + 1)) continue; const s = shut(p); if (s >= 0.6) { much += 7 * cell ** 3; widest = Math.max(widest, f); most = Math.max(most, s); } }
        if (much > 20) insides.push({ much, widest, most, key }), inner.push([x, y, z]);
      }
      if (best) { good.push([x, y, z]); found.push({ key, size: Math.max(wide, tall), ...best }); }
    }
    // from places all about, to the nearest
    for (let i = 0; i < 60; i++) { const a = i * 2.39996, r = 60 * Math.sqrt((i + 0.5) / 60), s = unit([way[1], -way[0], 0]), t = [way[1] * s[2] - way[2] * s[1], way[2] * s[0] - way[0] * s[2], way[0] * s[1] - way[1] * s[0]], q = way.map((c, j) => c * R + (s[j] * Math.cos(a) + t[j] * Math.sin(a)) * r); inside.push(inner.length ? Math.min(...inner.map((g) => Math.hypot(...g.map((c, j) => c - q[j])))) : Infinity); steps.push(good.length ? Math.min(...good.map((g) => Math.hypot(...g.map((c, j) => c - q[j])))) : Infinity); }
    e.eph_baker_free(k);
  }
  const gone = steps.filter((v) => v === Infinity).length / (steps.length || 1);
  console.log(`form ${String(form).padStart(2)} (${its.map((p) => p.name).join(' ')}): ${things} large things, ${found.length} with a way under a roof${found.length ? `, up to ${(2 * Math.max(...found.map((f) => f.least))).toFixed(1)} km wide (${(2 * middle(found.map((f) => f.least))).toFixed(1)} in the middle), the sky shut off by ${(100 * middle(found.map((f) => f.roof))).toFixed(0)}% (at best ${(100 * Math.max(...found.map((f) => f.roof))).toFixed(0)}%), models ${[...new Set(found.map((f) => f.key))].join(', ')}; the next is ${middle(steps) === Infinity ? 'nowhere' : `${middle(steps).toFixed(0)} km off in the middle, ${middle(steps, 0.9).toFixed(0)} for one in ten`}` : ''}${gone ? `; none on ${(100 * gone).toFixed(0)}% of them` : ''}`);
  if (rooms) console.log(`  ${insides.length} with a room in them${insides.length ? `, ${middle(insides.map((r) => r.much)).toFixed(0)} cubic km in the middle, up to ${(2 * Math.max(...insides.map((r) => r.widest))).toFixed(1)} km of free way (${(2 * middle(insides.map((r) => r.widest))).toFixed(1)} in the middle), ${(100 * middle(insides.map((r) => r.most))).toFixed(0)}% of the sky shut off, models ${[...new Set(insides.map((r) => r.key))].join(', ')}; the next is ${middle(inside) === Infinity ? 'nowhere' : `${middle(inside).toFixed(0)} km off in the middle, ${middle(inside, 0.9).toFixed(0)} for one in ten`}` : ''}`);
}
