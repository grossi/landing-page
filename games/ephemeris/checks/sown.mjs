// What a ship sows on a Seed Library is never seen to come. A tree is as tall as it is from the first
// picture on that it is in, and it was not in the picture, or the place it stands on, a moment before.
// Trees do stand there for one who turns round.
//   node checks/sown.mjs
import { finish, say } from '../tools/common.mjs';
import { HEAD, KIT, PROGRAM, STRIDE } from '../web/layout.js';
import { read } from '../web/state.js';
import { near } from '../tools/planets.mjs';
import { DT, dot, len, sub, toward } from './gates.mjs';
import { Game, e } from './core.mjs';

const W = 1280, H = 720;
/** The three models of a sown pair, and the pod, among the Library's movers. */
const PAIRS = [3, 6], PODS = [2, 3];
/** Where the draws of the Library's movers `from` up to `to` are, in all their likenesses. */
function* movers(d, [from, to]) {
  const first = KIT.FIRST + 2 * KIT.ROOM + 512;
  for (let at = 0; at < d.length; at += STRIDE) if (d[at + HEAD.program] === PROGRAM.SCENERY && !d[at + HEAD.list] && d[at + HEAD.mesh] >= first + from * 4 && d[at + HEAD.mesh] < first + to * 4) yield at;
}

/** The pairs of trees in the last frame: the middle of each in the frame of `whole`, how large it is, and how much of it is there. */
function pairs(g, whole, eye) {
  const d = g.list();
  return [...movers(d, PAIRS)].map((at) => {
    const side = (k) => Array.from(d.subarray(at + HEAD.model + k, at + HEAD.model + k + 3)), foot = [0, 1, 2].map((i) => eye[i] + d[at + HEAD.place + i]);
    const wide = len(side(0)) / whole.scale, tall = len(side(4)) / whole.scale, up = side(4).map((v) => v / len(side(4)));
    return { middle: whole.local(foot.map((v, i) => v + 2.3 * tall * whole.scale * up[i])), wide, tall, there: d[at + HEAD.alpha] };
  });
}

/** Whether a point is in the picture, `over` times as wide and high as it is, and on this side of the horizon of `whole`. */
function shows(p, whole, { eye, view, fov }) {
  const to = sub(whole.world(p), eye), q = [0, 1, 2].map((i) => view[i] * to[0] + view[3 + i] * to[1] + view[6 + i] * to[2]), t = Math.tan((fov * Math.PI) / 360);
  if (q[2] >= 0 || Math.abs(q[1]) > -q[2] * t || Math.abs(q[0]) > (-q[2] * t * W) / H) return false;
  const from = whole.local(eye), r = whole.radius / whole.scale, dips = (v) => Math.acos(Math.min(1, r / len(v)));
  return Math.acos(Math.min(1, dot(from, p) / len(from) / len(p))) < dips(from) + dips(p);
}

/** Flies with `hands`, and watches. `whole` finds the planet as it is now. */
function watch(name, g, whole, hands, seconds) {
  const faults = [];
  let known = [], last = null, came = 0, most = 0, s = null;
  for (let i = 0; i < seconds / DT; i++) {
    const h = hands(g.debug(), i * DT, s), when = `at ${(i * DT).toFixed(1)} s`;
    s = read(g.frame(DT, h.x, h.y, h.burn, { w: W, h: H, look: h.look }));
    const w = whole(), eye = sub(g.debug().p, s.ship), now = { eye, view: s.view, fov: s.fov, w }, list = pairs(g, w, eye);
    let seen = 0;
    for (const p of list) {
      // (the planet turns, but in one picture no tree gets nearer to where the next one was)
      const off = (k) => len(sub(k.middle, p.middle)) + Math.abs(k.tall - p.tall), was = known.reduce((best, k) => (off(k) < Math.min(0.15, best ? off(best) : 1) ? k : best), null);
      if (was) known.splice(known.indexOf(was), 1);
      const near_ = len(sub(p.middle, w.local(eye))) < 100, shown = near_ && shows(p.middle, w, now);
      seen += shown;
      if (!was) came++;
      if (!was && last && near_ && shows(p.middle, last.w, last)) faults.push(`one stands ${when} where nothing stood in the picture before`);
      if (was && (Math.abs(p.tall / was.tall - 1) > 0.002 || Math.abs(p.wide / was.wide - 1) > 0.002)) faults.push(`one grows ${when}, from ${was.tall.toFixed(2)} to ${p.tall.toFixed(2)}`);
      if (shown && s.low > 0.99 && p.there < 0.99) faults.push(`one is half there ${when}`);
    }
    most = Math.max(most, seen);
    known = list;
    last = now;
  }
  say(!faults.length && came > 8 && most > 5, `${name}: ${came} pairs came to stand, ${most} of them in one picture${faults.length ? `; seen to come in ${faults.length}: ${faults[0]}` : ''}`);
}

/** To the nearest pod; then along the ground, low enough to sow, and round every so often, back over what was sown. */
function sower(g, whole) {
  let ahead = null, since = 0, eye = null, pod = null, taken = false;
  return (d, t, s) => {
    if (s) eye = sub(d.p, s.ship);
    if (!taken) {
      const l = g.list(), scale = whole().scale, all = eye ? [...movers(l, PODS)].map((at) => [0, 1, 2].map((i) => l[at + HEAD.place + i] + eye[i])).sort((a, b) => len(sub(a, d.p)) - len(sub(b, d.p))) : [];
      // it was right before the ship, and is gone
      taken = !!pod && len(sub(pod, d.p)) < 3 * scale && !(all.length && len(sub(all[0], pod)) < scale);
      pod = all[0];
      const h = pod ? toward(d, pod) : { x: 0, y: 0, off: 1 };
      if (!taken) return { ...h, burn: h.off < 0.2 && len(sub(pod, d.p)) > 12 * scale };
    }
    const w = whole(), q = w.local(d.p), up = q.map((v) => v / len(q)), flat = (v) => sub(v, up.map((c) => c * dot(v, up)));
    if (!ahead) { ahead = flat(sub(w.local(d.p.map((v, i) => v + d.nose[i] * w.scale)), q)); since = t; }
    const back = Math.floor((t - since) / 9) % 2 ? -1 : 1, on = flat(ahead), high = d.altitude / w.scale;
    const aim = q.map((v, i) => v + ((on[i] * back) / len(on)) * 9), r = len(q) + 1.2 - high;
    return { ...toward(d, w.world(aim.map((v) => (v / len(aim)) * r))), burn: false };
  };
}

/** The middle of a planet, and its measure, as `Game.place` gives them for one of home; but this does not turn with it. */
function around(g, name, radius) {
  const p = g.text(2).find((q) => q.name === name), scale = Math.min(1, radius / 620), mid = [p.x, p.y, p.z];
  return { scale, radius, local: (q) => q.map((v, i) => (v - mid[i]) / scale), world: (q) => q.map((v, i) => mid[i] + v * scale) };
}

const day = '20261231', home = new Game(day), seedLibrary = () => home.place(2, 99);
home.start(2);
watch('the Seed Library', home, seedLibrary, sower(home, seedLibrary), 75);
// and on the nearest of its likes in each form that has land to sow
for (const p of [0, 1, 2, 3].map((form) => near(day, 4).find((q) => q.make === 2 + 16 * form)).filter(Boolean)) {
  const g = new Game(day);
  g.start();
  // (one of a star has gone on round it since: twice, and the second time from near by)
  for (const far of [3, 1.04]) {
    const now = g.text(2).find((q) => q.name === p.name) ?? p;
    e.eph_warp(g.h, now.x + p.radius * far, now.y, now.z, now.x, now.y, now.z);
    g.frame(DT, 0, 0, false);
  }
  const whole = () => around(g, p.name, p.radius);
  watch(`${p.name}, a like of it (${p.make >> 4})`, g, whole, sower(g, whole), 75);
}
finish();
