// The clouds of a world are a shell with no thickness, and the ship flies some km ahead of the eye: they close over it bit
// by bit, as it goes on behind them, and never at a stroke; flames and trails with it. Nobody sees that the ship is drawn
// by itself for that: the picture round it is the same to the last point, with no halo and no hole in the clouds.
//   node checks/clouds.mjs [2 | 5 | 6 | sort14 | like2 | like3/2, in that form | storm | halves ...] [--root FOLDER] [--day 20270105] [--out DIR]
//
// And from over them one looks down on them, on a planet of any shape: who goes down where its ground lies deep under the ball
// that it is counted from has them under the ship as before, until the ship is at them.
//
// In the page: where the clouds are thickest it goes up through them and down, on the burn and a little at a time, and
// stops inside. Each moment is drawn with the ship as it is, without it, and as if no cloud could be over it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';

const root = option('--root'), day = option('--day', '20270105'), out = option('--out'), W = 640, H = 360;
/** How much more of the ship may be hidden from one picture to the next, of all of it: on the burn, in steps of 80 m, and at a stop. */
const STROKE = 0.35, STEP = 0.35, STILL = 0.02;
/** And how much at least, somewhere on the way, where the clouds are thick (so much of 255 in the mean): or there would be no jump for want of clouds
 * over it. (Where the ship flies nearer to the eye than `AHEAD` km, as at home, they are thin there anyway.) So many points may be another by the rounding of a sample. */
const CLOSES = 0.3, THICK = 30, AHEAD = 3, ROUNDED = 3;
/** How much of the picture may be another when the eye goes 40 m down over a place whose ground lies deep, far over the clouds; and on
 * the way through them, 80 m each time, where they change sides, and the nearest shreds of thick ones go by. And how much of the picture
 * must have clouds on it from over them, and from under them, or nothing was looked at. */
const BALL = 0.005, LEAP = 0.15, SEEN = 0.02, UNDER = 0.01;
/** By how much clouds may make a picture brighter at most, of 255, where the sun is so far under the horizon (as a sine). */
const SHINE = 56, DARK = -0.3;
if (out) mkdirSync(out, { recursive: true });
const all = near(day, 4).filter((p) => p.radius > 90), cloudy = all.filter((p) => p.make % 16 === 7 && p.sky !== 'clear');
const found = (word) => (/^\d$/.test(word) ? { name: `home world ${word}`, home: Number(word) } : all.find((p) => (p.sort === word || `${p.sort}/${p.make >> 4}` === word) && (!/^sort|^more|^pair/.test(word) || p.sky !== 'clear')) ?? cloudy.find((p) => p.sky === word || p.body === word));
const wanted = (args.length ? args : ['2', '5', '6', 'like2', 'storm', 'puffs', 'halves', 'corners', 'egg']).map((word) => [word, found(word)]);

async function look([p, W, H, keep, DARK]) {
  const b = window.__EPHEMERIS_BLOOD, r = b.renderer, gl = r.gl, whole = r.render, { EXTRA, HEAD, PLANET, PROGRAM, MESH, STRIDE } = await import('/arcade/ephemeris/layout.js'), { exports: e, game } = b, last = {};
  const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); }, cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const list = () => { r.render = (d, n, s) => Object.assign(last, { d: d.slice(0, n * STRIDE), n, s: { ...s } }); b.step(0); r.render = whole; };
  const only = (keeps, more = []) => { const rows = []; for (let at = 0; at < last.d.length; at += STRIDE) { const row = last.d.subarray(at, at + STRIDE); if (keeps(row)) rows.push(row); } rows.push(...more); const d = new Float32Array(rows.length * STRIDE); rows.forEach((row, i) => d.set(row, i * STRIDE)); return d; };
  const rowsOf = (rows) => { const d = new Float32Array(rows.length * STRIDE); rows.forEach((row, i) => d.set(row, i * STRIDE)); return d; };
  const picture = (d) => { whole(d, d.length / STRIDE, { ...last.s }); const c = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, c); return c; };
  const shot = (d) => { whole(d, d.length / STRIDE, { ...last.s }); return document.getElementById('view').toDataURL('image/png'); };
  const its = (row) => row[0] === PROGRAM.SHIP || row[0] === PROGRAM.PLUME || (row[0] === PROGRAM.STREAM && (row[HEAD.mesh] === MESH.FIRE || row[HEAD.mesh] === MESH.MIST)), hull = (row) => row[0] === PROGRAM.SHIP;
  const light_ = (a, i) => 0.3 * a[i] + 0.6 * a[i + 1] + 0.1 * a[i + 2];
  const apart = (a, c, i) => Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2]));
  // (the sun is the first of the list, and the seven of home come after it)
  const where = () => { const all = JSON.parse(b.text(2)), off = (q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); return p.home !== undefined ? all[p.home + 1] : all.filter((q) => q.name === p.name).sort((a, c) => off(a) - off(c))[0]; };
  let state = null;
  const fly = (n, hands) => { state = b.fly(n, hands); return state; };
  /** Puts the ship about `high` over the ground, local km, where `d` is up, with its nose `tilt` over the level. (A planet with a body has its ground tens of km off the ball) */
  let ground = 0;
  const put = (d, high, tilt) => place(d, ground + high, tilt);
  const sound = (d) => { for (const from of [150, 90, 45]) { place(d, from, 0); fly(2, [0, 0, 0, 1]); if (state.scale > 0) { ground = from - state.altitude / state.scale; return true; } } return false; };
  const place = (d, high, tilt) => {
    const { x, y, z, radius: R } = where(), at = [x, y, z], u = Math.min(1, R / 620);
    const from = at.map((v, i) => v + d[i] * (R + high * u)), side = unit(cross(d, [0.31, 0.83, 0.46])), to = from.map((v, i) => v + 1e4 * (side[i] * Math.cos(tilt) + d[i] * Math.sin(tilt)));
    e.eph_warp(game, ...from, ...to);
  };
  e.eph_start(game, -1);
  // (planets turn behind the title for as long as that is up, and a start does not turn them back: the check would be over other ground, in
  // other light, each time. One that is left far behind is made anew)
  e.eph_warp(game, 4e6, 0, 0, 0, 0, 0);
  b.fly(20);
  e.eph_start(game, -1);
  b.fly(2);
  if (p.home === undefined) { e.eph_warp(game, p.x + p.radius * 3, p.y, p.z, p.x, p.y, p.z); b.fly(2); }
  const measure = () => {
    list();
    // (without what stands on the ground, and the specks in the air: they are no cloud, and by night a few of them before a dark ship are 6% of it)
    const world = (row) => !its(row) && row[0] !== PROGRAM.SCENERY && row[0] !== PROGRAM.MOTES, bare = only(world), ship = [...Array(last.n).keys()].map((i) => last.d.subarray(i * STRIDE, (i + 1) * STRIDE)).filter(hull);
    // (how much they hide goes by two ships, a black one and a bright one: what is left of the difference between those comes through, whatever color the
    // clouds have and whatever is behind. By how a ship stands out from the sky behind it, dark clouds would be thin ones)
    const lit = (light) => (row) => { if (!hull(row)) return row; const own = row.slice(); own[EXTRA + 3] = light; return own; }, two = [0, 3].map((light) => { const all = []; for (let at = 0; at < last.d.length; at += STRIDE) { const row = last.d.subarray(at, at + STRIDE); if (world(row) || hull(row)) all.push(lit(light)(row)); } return [picture(rowsOf(all)), picture(only(world, ship.map(lit(light))))]; }), [[dark, darkOver], [light, lightOver]] = two;
    const none = picture(bare), as = picture(only((row) => world(row) || hull(row))), over = picture(only(world, ship));
    let sum = 0, clear = 0, points = 0, round = 0; const mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) { if (apart(over, none, i * 4) > 0) mask[i] = 1; const a = apart(lightOver, darkOver, i * 4); if (a > 24) { clear += a; sum += apart(light, dark, i * 4); points++; } }
    // (by 1 of 255 a point may differ for no more than the rounding of its color: nobody sees that)
    for (let i = 0; i < W * H; i++) if (!mask[i] && apart(as, none, i * 4) > 1) round++;
    const hidden = points > 40 ? 1 - sum / clear : null;
    // its flames, beside the hull: as they are, and as they are without a ship that would have the clouds close over them
    let fire = null;
    if (hidden > 0.2) {
      const flame = (row) => row[0] === PROGRAM.PLUME, with_ = picture(only((row) => world(row) || hull(row) || flame(row))), free = picture(only((row) => world(row) || flame(row)));
      let is = 0, was = 0; for (let i = 0; i < W * H; i++) if (!mask[i]) { const a = apart(free, none, i * 4); if (a > 24) { was += a; is += apart(with_, as, i * 4); } }
      if (was > 1000) fire = is / was;
    }
    return { hidden, fire, points, round, ahead: Math.hypot(...state.ship) / (state.scale || 1), high: state.altitude / (state.scale || 1) };
  };
  // where they are thickest, of a hundred places: there where the ship is in the picture, on the same way as it will fly
  const MANY = 96, [x0, x1, y0, y1] = [0.42, 0.58, 0.22, 0.48].map((v, i) => Math.round(v * (i < 2 ? W : H)));
  let best = { mean: -1 }, night = -1;
  const sunAt = () => { const d = last.d, at = [...Array(last.n).keys()].map((k) => k * STRIDE).find((k) => d[k] === PROGRAM.CLOUDS); return at === undefined ? 0 : [0, 1, 2].reduce((sum, k) => sum + d[at + PLANET.sunDirection + k] * d[at + PLANET.skyUp + k], 0); };
  for (let i = 0; i < MANY; i++) {
    const z = 1 - (2 * i + 1) / MANY, a = i * 2.399963, s = Math.sqrt(1 - z * z), d = [s * Math.cos(a), z, s * Math.sin(a)];
    if (!sound(d)) continue;
    put(d, 13.5, 0.7); fly(2, [0, 0, 0, 1]); list();
    const c = picture(only((row) => !its(row))), n = picture(only((row) => !its(row) && row[0] !== PROGRAM.CLOUDS));
    let much = 0, more = 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const o = (y * W + x) * 4; much += apart(c, n, o); more += light_(c, o) - light_(n, o); }
    const mean = much / (((x1 - x0) * (y1 - y0)) / 4), high = sunAt();
    // (by day, for there the brightest are the thickest. And where it is night, by how much they make the picture brighter, in whatever color: clouds do not shine)
    if (high > 0.1 && mean > best.mean) best = { d, ground, mean };
    if (high < DARK) night = Math.max(night, more / (((x1 - x0) * (y1 - y0)) / 4));
  }
  ground = best.ground;
  const got = { cloud: best.mean, night, runs: {}, shots: [] };
  const run = (name, moments) => { const rows = []; for (const _ of moments) { const m = measure(); rows.push(m); if (keep && rows.length > 1 && Math.abs((m.hidden ?? 0) - (rows.at(-2).hidden ?? 0)) > 0.02 && got.shots.length < 60) got.shots.push([`${name}-${rows.length}`, shot(last.d)]); } got.runs[name] = rows; };
  run('up on the burn', (function* () { put(best.d, 6, 0.9); fly(25, [0, 0, 1]); for (let i = 0; i < 90 && !(state.altitude / state.scale > 45); i++) { fly(1, [0, 0, 1]); yield i; } })());
  run('down on the burn', (function* () { put(best.d, 60, -0.9); fly(40, [0, 0, 1]); for (let i = 0; i < 110 && state.altitude / state.scale > 6; i++) { fly(1, [0, -0.1, 1]); yield i; } })());
  // (`heights`: where the slow way goes, over the ground. The clouds lie 16 km over the datum, and the ground a little to both sides of that)
  const heights = (k) => 11.5 + k * 0.08, SLOW = 100;
  for (const [name, tilt] of [['up by and by', 0.7], ['down by and by', -0.7]]) run(name, (function* () { for (let k = 0; k <= SLOW; k++) { put(best.d, heights(tilt > 0 ? k : SLOW - k), tilt); fly(2, [0, 0, 0, 1]); yield k; } })());
  // and a stop where most of it is hidden
  const slow = got.runs['up by and by'], most = slow.reduce((m, row, i) => ((row.hidden ?? 0) > (slow[m].hidden ?? 0) ? i : m), 0);
  run('at a stop inside', (function* () { put(best.d, heights(most), 0.7); fly(30, [0, 0, 0, 1]); for (let i = 0; i < 24; i++) { fly(1, [0, 0, 0, 1]); yield i; } })());
  // and level under them, in many places: there are none between the eye and the ship there, however they slope farther off
  run('level under them', (function* () { for (let i = 0; i < 40; i++) { const z = 1 - (2 * i + 1) / 40, a = i * 2.399963, t = Math.sqrt(1 - z * z), d = [t * Math.cos(a), z, t * Math.sin(a)]; if (!sound(d)) continue; put(d, 9, -0.06); fly(2, [0, 0, 0, 1]); yield i; } })());
  // Over ground that lies deep, one moment, and only the clouds a little nearer from picture to picture, 40 m each time: round the
  // height that they have over a ball, where they are still far under the eye, and then all the way through them.
  if (p.body && p.body !== 'round') {
    const R = where().radius, u = Math.min(1, R / 620), rest = (r) => !its(r) && r[0] !== PROGRAM.CLOUDS;
    got.deep = [];
    for (let i = 0; i < 60 && got.deep.length < 6; i++) {
      const z = 1 - (2 * i + 1) / 60, a = i * 2.399963, t = Math.sqrt(1 - z * z), d = [t * Math.cos(a), z, t * Math.sin(a)], at = {};
      if (!sound(d) || ground > -14) continue;
      // (the way through in two of the places: it is long)
      for (const [name, from, to] of [['ball', 16.1, 15.9], ...(got.deep.length < 2 ? [['through', ground + 22, ground - 6]] : [])]) {
        let high = from, row = null, off = 9;
        for (let k = 0; k < 14 && Math.abs(off) > 0.2; k++) {
          place(d, high, -0.5); fly(1, [0, 0, 0, 1]); list();
          for (let n = 0; n < last.n; n++) if (last.d[n * STRIDE] === PROGRAM.CLOUDS) row = last.d.slice(n * STRIDE, (n + 1) * STRIDE);
          if (!row) break;
          off = (Math.hypot(...row.subarray(HEAD.place, HEAD.place + 3)) - R) / u - (from + to) / 2; high -= off;
        }
        if (!row || Math.abs(off) > 0.2) break;
        const eye = Math.hypot(...row.subarray(HEAD.place, HEAD.place + 3)), none = picture(only(rest)), all = [];
        for (let h = from, then = null; h >= to - 0.001; h -= name === 'ball' ? 0.04 : 0.08) {
          const moved = row.slice(); for (let k = 0; k < 3; k++) moved[HEAD.place + k] *= (R + h * u) / eye;
          const now = picture(only(rest, [moved])); let other = 0, seen = 0;
          // (every third point will do)
          for (let i = 0; i < W * H; i += 3) { if (then && apart(now, then, i * 4) > 8) other += 3; if (apart(now, none, i * 4) > 8) seen += 3; }
          all.push([other / W / H, seen / W / H]); then = now;
        }
        at[name] = all;
      }
      if (at.ball) got.deep.push(at);
    }
  }
  return { ...got, error: gl.getError() };
}

await turn(1);
const browser = await launch();
for (const [word, p] of wanted) {
  if (!p) { say(false, `${word}: none near home`); continue; }
  const page = await openGame(browser, await serve(root), { size: [W, H], seed: day });
  await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); b.step(0); });
  const got = await page.evaluate(look, [p, W, H, !!out, DARK]), faults = [], told = [];
  if (process.env.SAY) for (const [name, rows] of Object.entries(got.runs)) console.log(`  ${name}: ${rows.filter((_, i) => i % 6 === 0).map((m) => `${m.high.toFixed(1)}:${m.hidden === null ? '-' : (m.hidden * 100).toFixed(0)}/${m.points}`).join(' ')}`);
  for (const [name, rows] of Object.entries(got.runs)) {
    const limit = name.includes('burn') ? STROKE : name.includes('stop') ? STILL : name.includes('under') ? 1 : STEP, most = Math.max(0, ...rows.map((m) => m.hidden ?? 0));
    let worst = 0; rows.forEach((m, i) => { if (i && m.hidden !== null && rows[i - 1].hidden !== null) worst = Math.max(worst, Math.abs(m.hidden - rows[i - 1].hidden)); });
    const round = Math.max(0, ...rows.map((m) => m.round));
    told.push(`${name} ${(most * 100).toFixed(0)}% hidden, ${(worst * 100).toFixed(0)}% at once`);
    if (name.includes('under') && most > 0.03) faults.push(`${name}: ${(most * 100).toFixed(0)}% of the ship is hidden by clouds that are behind it`);
    const bright = rows.filter((m) => m.fire !== null && m.hidden > 0.3 && m.fire > 1 - 0.25 * m.hidden);
    if (bright.length) faults.push(`${name}: the flames stay ${(bright[0].fire * 100).toFixed(0)}% as bright where ${(bright[0].hidden * 100).toFixed(0)}% of the ship is hidden`);
    if (worst > limit) faults.push(`${name}: ${(worst * 100).toFixed(0)}% of the ship goes at once`);
    if (round > ROUNDED) faults.push(`${name}: ${round} points round the ship are not as they are without it`);
    if (!rows.some((m) => m.hidden !== null)) faults.push(`${name}: no ship was seen`);
  }
  if (got.deep) {
    if (process.env.SAY) for (const { through } of got.deep) if (through) console.log(`  through: ${through.map(([other, seen]) => `${(other * 100).toFixed(1)}/${(seen * 100).toFixed(0)}`).join(' ')}`);
    const ways = got.deep.flatMap((at) => (at.through ? [at.through] : []));
    const all = (name, k) => got.deep.map((at) => (at[name] ?? []).map((m) => m[k])), most = (rows) => Math.max(0, ...rows.flat()), ball = most(all('ball', 0)), seen = most(all('ball', 1));
    told.push(`deep ground in ${got.deep.length} places, clouds on ${(seen * 100).toFixed(0)}% of the picture, of which ${(ball * 100).toFixed(1)}% is another at once far over them, ${(most(all('through', 0)) * 100).toFixed(1)}% on the way through`);
    if (!got.deep.length) faults.push('no deep ground was found');
    else if (seen < SEEN) faults.push(`over deep ground there are clouds on no more than ${(seen * 100).toFixed(1)}% of the picture`);
    if (ball > BALL) faults.push(`over deep ground ${(ball * 100).toFixed(0)}% of the picture is another at a stroke, far over the clouds`);
    if (ways.length < 2) faults.push(`the way through was tried in ${ways.length} places only`);
    else if (!ways.some((way) => way.at(-1)[1] >= UNDER)) faults.push('from under them no clouds are seen');
    if (most(all('through', 0)) > LEAP) faults.push(`on the way through ${(most(all('through', 0)) * 100).toFixed(0)}% of the picture is another at a stroke`);
  }
  const ever = Math.max(0, ...Object.values(got.runs).flat().map((m) => m.hidden ?? 0));
  if (got.runs['up by and by'][50].ahead > AHEAD && got.cloud > THICK && ever < CLOSES) faults.push(`no more than ${(ever * 100).toFixed(0)}% of the ship is ever hidden`);
  if (got.night > SHINE) faults.push(`where it is night the clouds make it brighter by ${got.night.toFixed(0)} of 255`);
  if (got.error) faults.push(`an error of the GPU, ${got.error}`);
  say(!faults.length, `${word}, ${p.name}${p.sky ? `, ${p.sort}, ${p.sky}, ${p.body ?? ''}` : ''} (clouds ${got.cloud?.toFixed(0)} of 255, by night ${got.night < 0 ? 'not seen' : got.night.toFixed(0)}, the ship ${got.runs['up by and by'][50].ahead.toFixed(1)} km ahead): ${[...faults, ...told].join('; ')}`);
  if (out) got.shots.forEach(([name, url]) => writeFileSync(`${out}/${word}-${name.replaceAll(' ', '-')}.png`, Buffer.from(url.split(',')[1], 'base64')));
  await page.context().close();
}
await browser.close();
finish();
