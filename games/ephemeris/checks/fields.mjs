// Fields of rock out in space come and go a grain at a time (src/space.blood, src/deep.blood), without a browser:
//   node checks/fields.mjs [--day D]
// The ship goes slowly over the borders of cells where a field is let go, and over the distance from a field at which its fine rocks give way to the
// plain ones, both ways. From one frame to the next no more than a little of any rock that one can see may be gone, or have come.
import { finish, option, say } from '../tools/common.mjs';
import { HEAD, PROGRAM, STRIDE } from '../web/layout.js';
import { Game, e } from './core.mjs';

const DAY = option('--day', '20270102'), SECTOR = 12000, STEP = 25, len = (v) => Math.hypot(...v), LIST = 16;
const TALL = 720 / (2 * Math.tan(0.5)); // (pixels to a radian, about: what is counted is what is over two)

/** All rocks of fields that are drawn now: how much of each is there, by its list and its place in that. */
function rocks(g, lists) {
  const d = g.list(), out = new Map();
  for (let at = 0; at < g.draws * STRIDE; at += STRIDE) {
    if (d[at] !== PROGRAM.ROCK || !(d[at + HEAD.list] > 0)) continue;
    const id = d[at + HEAD.list], l = lists.get(id); if (!l) continue;
    const m = d.slice(at + HEAD.model, at + HEAD.model + 16), a = Math.min(1, Math.max(0, d[at + HEAD.alpha]));
    for (let i = 0; i + LIST <= l.length; i += LIST) {
      const p = [0, 1, 2].map((k) => m[k] * l[i + 9] + m[4 + k] * l[i + 10] + m[8 + k] * l[i + 11] + m[12 + k]), r = Math.max(len(l.slice(i, i + 3)), len(l.slice(i + 3, i + 6)), len(l.slice(i + 6, i + 9))) * len(m.slice(0, 3));
      // (the same rock from near and from afar is one: by where it is)
      const name = [9, 10, 11].map((k) => l[i + k].toFixed(1)).join(), was = out.get(name);
      out.set(name, { px: (2 * r * TALL) / len(p), there: Math.max(a, was?.there ?? 0) });
    }
  }
  return out;
}

/** Goes from one place to another in steps, and counts what comes or goes by more than a fifth at a stroke. */
function go(g, lists, from, way, n, look) {
  let last = null, worst = 0, seen = 0, jumps = 0;
  for (let i = 0; i <= n; i++) {
    const p = from.map((c, k) => c + way[k] * STEP * i); e.eph_warp(g.h, ...p, ...look); g.frame(i ? 1 / 60 : 2, 0, 0, false, { slow: true });
    const now = rocks(g, lists); seen = Math.max(seen, [...now.values()].filter((v) => v.px > 2 && v.there > 0.2).length);
    if (last && i > 1) { let gone = 0; for (const [k, v] of new Map([...last, ...now])) if (v.px > 2 && Math.abs((now.get(k)?.there ?? 0) - (last.get(k)?.there ?? 0)) > 0.2) gone++; if (gone) jumps++; worst = Math.max(worst, gone); }
    last = now;
  }
  return { worst, seen, jumps };
}

const g = new Game(DAY), lists = new Map(); g.start(-1);
g.on = { mesh: (id, stride, points) => { if (stride === LIST) lists.set(id, Float32Array.from(points)); } };
// every field round home: a cell's whole field is known by where its rocks are
const cells = []; for (let x = 3; x < 7; x++) for (let y = -2; y < 2; y++) for (let z = -2; z < 2; z++) cells.push([x, y, z]);
let borders = { n: 0, worst: 0 }, plain = { n: 0, worst: 0 };
for (const c of cells) {
  if (borders.n >= 5 && plain.n >= 5) break;
  const mid = c.map((v) => (v + 0.5) * SECTOR); e.eph_warp(g.h, ...mid, ...mid.map((v) => v + 1)); g.frame(2, 0, 0, false, { slow: true });
  const here = g.text(2).filter((q) => q.x >= c[0] * SECTOR && q.x < (c[0] + 1) * SECTOR && q.y >= c[1] * SECTOR && q.y < (c[1] + 1) * SECTOR && q.z >= c[2] * SECTOR && q.z < (c[2] + 1) * SECTOR), field = here.find((q) => q.kind === 0 || /CLUSTER/.test(q.name)); if (!field) continue;
  const at = [field.x, field.y, field.z];
  if (borders.n < 5) { const r = go(g, lists, [(c[0] + 2) * SECTOR - 20 * STEP - 3400, at[1], at[2]], [1, 0, 0], 180, at); borders = { n: borders.n + 1, worst: Math.max(borders.worst, r.worst), seen: Math.max(borders.seen ?? 0, r.seen) }; }
  if (plain.n < 5) { const r = go(g, lists, [at[0] + 3200, at[1], at[2]], [1, 0, 0], 170, at); plain = { n: plain.n + 1, worst: Math.max(plain.worst, r.worst), seen: Math.max(plain.seen ?? 0, r.seen) }; }
}
say(borders.n === 5 && borders.seen > 5 && !borders.worst, `${borders.n} fields at the border where they are let go: of up to ${borders.seen} rocks that one can see ${borders.worst || 'none'} at most go at a stroke`);
say(plain.n === 5 && plain.seen > 5 && !plain.worst, `${plain.n} fields from ${3200} km off to ${3200 + 170 * STEP}: of up to ${plain.seen} rocks ${plain.worst || 'none'} at most come or go at a stroke`);
finish();
