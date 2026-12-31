// What happens by itself on the bare planets (src/worlds/7_events.blood), without a browser:
//   node checks/events.mjs [--met] [sort ...]
// 1. No puff appears or is gone in the air, for 84 seconds at many places, each in another part of its
//    round, about a ship that flies on and climbs away: each comes out of the ground or is let in, and
//    goes the same way. (Not looked at: a flash, which is meant to be sudden, and that places are found
//    two a frame and let in. What an edge of the picture does to large ones: checks/edges.mjs.)
// 2. The same place at the same time is the same, whoever comes and whenever.
// 3. How often one meets each: who flies about low, and who has stopped. (--met is only that.)
import { args, finish, flag, say } from '../tools/common.mjs';
import { e, numbers } from './core.mjs';

const NAMES = { 0: 'a falling star strikes', 1: 'a plume from the ice', 2: 'a cone throws fire', 8: 'a whirl of dust', 9: 'springs blow', 15: 'an avalanche' };
const met = flag('--met'), sorts = args.length ? args.map(Number) : Object.keys(NAMES).map(Number), R = 900;
const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const open = (sort, n) => e.eph_baker(4001 + n * 7919 + sort, 7 + 16 * sort, 0, R);
const airs = (k, at, t) => { let n = 0; const v = numbers([...at, t], 6 * 5000, (a, c, o, m) => { n = e.eph_airs(k, a, c, o, m); }); return Array.from({ length: n }, (_, i) => v.slice(i * 6, i * 6 + 6)); };
const land = (k, dirs) => numbers(dirs.flat(), dirs.length * 3, (a, c, o, m) => e.eph_land(k, a, c, o, m)).filter((_, i) => i % 3 === 0);
let state = 9;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647, ball = () => unit([random() - 0.5, random() - 0.5, random() - 0.5]);

// The forms that have two lands, by what happens there (`PAIRS` in src/worlds/7_meets.blood)
const PAIRS = { 0: 21, 1: 16, 2: 25, 8: 26, 9: 18, 15: 18 };
/** Follows all of it for so many `seconds`, thirty times each, round a ship that flies on and then climbs away. */
function follow(what, make, seconds) {
  const k = e.eph_baker(4001 + make, make, 0, R);
  // somewhere that something happens
  let up = ball();
  for (let i = 0; i < 60 && airs(k, up.map((c) => c * (R + 6)), 498).length + airs(k, up.map((c) => c * (R + 6)), 520).length < 40; i++) up = ball();
  const ahead = unit(cross(up, ball()));
  const place = (s) => { const a = (9 * s) / R, high = 6 + 260 * Math.max(0, s / seconds - 0.7) ** 2 * 11; return up.map((c, i) => (c * Math.cos(a) + ahead[i] * Math.sin(a)) * (R + high)); };
  const keyOf = (x, y, z, l) => (((x + 2048) * 4096 + y + 2048) * 4096 + z + 2048) * 4 + l;
  const cells = (list) => { const c = new Map(); for (const p of list) { const key = keyOf(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]), p[5]); const l = c.get(key); if (l) l.push(p); else c.set(key, [p]); } return c; };
  const alone = (list, c) => list.filter((p) => {
    // (a line of light is up to four times as bright as a puff is solid)
    if (p[3] <= (p[5] === 3 ? 0.2 : 0.05) || p[5] === 2) return false;
    const [x, y, z] = [Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])], s = p[5] === 3 ? 3 : 1, near = p[5] === 3 ? 2.7 : 0.8;
    for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++) for (let l = -s; l <= s; l++) for (const q of c.get(keyOf(x + i, y + j, z + l, p[5])) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < near) return false;
    return true;
  });
  let seen = 0, worst = 0, where = '', was = null, had = null;
  airs(k, place(0), 498);
  for (let n = 0; n < seconds * 30; n++) {
    const t = 500 + n / 30, now = airs(k, place(n / 30), t), have = cells(now);
    seen += now.length;
    if (was) {
      const odd = [...alone(now, had), ...alone(was, have)], high = odd.length ? land(k, odd.map((p) => unit(p.slice(0, 3)))) : [];
      // (one whose middle is in the ground shows at most half of itself)
      odd.forEach((p, i) => { const over = Math.hypot(...p.slice(0, 3)) - R - high[i]; if (over > 0.5 * p[4] + 0.2 && p[3] > worst) { worst = p[3]; where = `${['steam', 'dust', 'a spark', 'a line'][p[5]]} ${over.toFixed(1)} km up, ${p[4].toFixed(1)} wide, at ${t.toFixed(1)} s`; } });
    }
    was = now; had = have;
  }
  say(seen > 0 && !worst, `${what}: ${seen} puffs followed from one frame to the next, ${worst ? `one of ${worst.toFixed(2)} comes or goes in the air: ${where}` : 'none comes or goes in the air'}`);
  e.eph_baker_free(k);
}
for (const sort of met ? [] : sorts) {
  follow(`sort ${sort}, ${NAMES[sort]}`, 7 + 16 * sort, 84);
  follow(`the same where it meets another land (form ${PAIRS[sort]})`, 7 + 16 * PAIRS[sort], 40);
  const k = open(sort, 0);
  // who comes late sees the same
  const other = open(sort, 0), at = ball().map((c) => c * (R + 6));
  airs(k, at, 880); airs(other, at, 895);
  const [x, y] = [airs(k, at, 900), airs(other, at, 900)];
  say(x.length === y.length && x.every((p, i) => p.every((v, j) => v === y[i][j])), `sort ${sort}: at the same time it is the same for who comes later (${x.length} puffs)`);
  e.eph_baker_free(k); e.eph_baker_free(other);
}

// ---- how often one meets it ----
const EVERY = 2, MINUTES = 5, FLIES = 4; // seconds between looks, how long, km a second (local)
for (const sort of sorts) {
  const rows = { flying: [], stopped: [] };
  for (let n = 0; n < 6; n++) {
    const k = open(sort, n + 1), up = ball(), ahead = unit(cross(up, ball()));
    for (const how of ['flying', 'stopped']) {
      let first = null, times = 0, with_ = 0, was = false, looks = 0;
      for (let t = 0; t < MINUTES * 60; t += EVERY) {
        const a = how === 'flying' ? (FLIES * t) / R : 0, d = up.map((c, i) => c * Math.cos(a) + ahead[i] * Math.sin(a)), nose = up.map((c, i) => ahead[i] * Math.cos(a) - c * Math.sin(a)), h = land(k, [d])[0], at = d.map((c) => c * (R + h + 5));
        // in the picture, over the horizon, and as large as thirty pixels of 1080 together
        const seen = airs(k, at, 3000 + n * 517 + t).filter((p) => { const v = p.slice(0, 3).map((c, i) => c - at[i]), far = Math.hypot(...v), f = dot(v, nose) / far; return f > 0.72 && p[3] > 0.08 && dot(v, d) / far > -Math.sqrt((2 * 5) / R); });
        const angle = seen.length ? Math.max(...seen.map((p) => dot(p.slice(0, 3).map((c, i) => c - at[i]), d) / Math.hypot(...p.slice(0, 3).map((c, i) => c - at[i])))) - Math.min(...seen.map((p) => dot(p.slice(0, 3).map((c, i) => c - at[i]), d) / Math.hypot(...p.slice(0, 3).map((c, i) => c - at[i])))) : 0;
        const now = angle * 841 > 30; looks++; with_ += now; if (now && !was) times++; if (now && first === null) first = t; was = now;
      }
      rows[how].push({ first, share: with_ / looks, times });
    }
    e.eph_baker_free(k);
  }
  const tell = (l) => { const f = l.map((r) => r.first ?? Infinity).sort((a, b) => a - b); return `the first after ${f.map((v) => (v === Infinity ? 'none' : v)).join(', ')} s, in sight ${(100 * l.reduce((a, r) => a + r.share, 0) / l.length).toFixed(0)}% of the time`; };
  console.log(`     sort ${sort}, ${NAMES[sort]}: flying low, ${tell(rows.flying)}; stopped, ${tell(rows.stopped)}`);
}
finish();
