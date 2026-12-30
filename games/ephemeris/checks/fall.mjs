// The way through the Eyelet is one movement: no frame in which the speed, the
// heading, the width of sight or the picture jumps.
//   node checks/fall.mjs            every way in, by numbers and by pictures
//   node checks/fall.mjs --numbers  without a browser
//   node checks/fall.mjs --proof    turns the far sky the wrong way, which must be seen
//   node checks/fall.mjs --pictures 'hands off'   only that way in, and only by pictures
// A jump is a change that the frames on both sides of it do not lead up to: a
// fast thing may change a lot from frame to frame, but then it does so for a while.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Game, e } from './core.mjs';

const DT = 1 / 60, len = (v) => Math.hypot(...v), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
/** Ways in: from which mouth, how many radii out, on which side, where the nose points from there, the stick and the burn. */
const WAYS = {
  'hands off': { from: [4, 0.5, 0.1, 0.85], look: [0, 0, 0] },
  'at a burn': { from: [6, 0.2, 0.5, 0.9], look: [0, 0, 0], burn: true },
  'nose aside, stick over': { from: [3.6, 0.9, -0.1, 0.2], look: [0.8, 0.9, -2.6], stick: [0.35, 0.2] },
  'and home again': { from: [4, 0.3, 0.6, 0.7], look: [0, 0, 0], far: true },
};
/** Of 255: the brightest spot of a picture that is dark. */
const DARK = 6;
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--')), chosen = Object.entries(WAYS).filter(([name]) => !asked.length || asked.includes(name));
let bad = 0, cuts = 0;
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };

/** Values that stand out from those around them: [frame, how many times what is usual there]. */
function jumps(v, least, times) {
  const out = [];
  for (let i = 3; i < v.length - 3; i++) {
    const near = [...v.slice(Math.max(0, i - 7), i - 1), ...v.slice(i + 2, i + 8)].sort((a, b) => a - b), usual = Math.max(least, near[Math.floor(near.length * 0.75)]);
    if (v[i] > usual * times) out.push([i, v[i] / usual]);
  }
  return out;
}

/** Where what goes on for a while is much less, or much more, from one frame to the
 *  next. (What takes several frames over it is no cut: the bright rim of the hole,
 *  say, that slides off the screen.) */
function steps(v, least) {
  const out = [], middle = (list) => list.sort((a, b) => a - b)[list.length >> 1], times = (a, b) => Math.max(a, b) / Math.max(least, Math.min(a, b));
  // (at first the eye still settles behind a ship just put there)
  for (let i = 24; i < v.length - 6; i++) {
    const k = times(middle(v.slice(i - 5, i + 1)), middle(v.slice(i + 1, i + 7)));
    if (times(v[i], v[i + 1]) > 1.45 && k > 1.4) out.push([i + 1, k]);
  }
  return out;
}

/** The mouth of that way in, once the ship is on its side of it. */
function begin(g, way) {
  g.start(1, -1);
  g.frame(DT, 0, 0, false);
  let m = g.debug().mouth;
  if (way.far) {
    e.eph_warp(g.h, m[0] + 5000, m[1], m[2], ...m);
    for (let i = 0; i < 1500 && g.debug().side !== 0; i++) g.frame(DT, 0, 0, false);
    m = g.debug().mouth;
  }
  return m;
}
const place = (way, m, R) => { const [r, ...s] = way.from, n = len(s), at = m.map((v, i) => v + (s[i] / n) * r * R); return [...at, ...m.map((v, i) => v + way.look[i] * R)]; };

const proof = process.argv.includes('--proof');
if (!process.argv.includes('--pictures') && !proof) for (const [name, way] of chosen) {
  const g = new Game('20261127'), m = begin(g, way), R = g.raw()[81];
  e.eph_warp(g.h, ...place(way, m, R));
  g.frame(DT, 0, 0, false);
  const speed = [], turn = [], wide = [], [x, y] = way.stick ?? [0, 0];
  let was = null, went = false, after = 0;
  for (let i = 0; i < 1500 && after < 90; i++) {
    g.frame(DT, x, y, !!way.burn && !went);
    const d = g.debug(), through = d.side === 2;
    went ||= through;
    if (went && !through) after++;
    // the way ahead: to the middle, then along the way through and out of it
    const to = sub(m, d.p), axis = went ? sub(d.p, d.mouth) : to, off = Math.acos(Math.max(-1, Math.min(1, dot(d.nose, axis) / len(axis)))) * 57.3;
    const now = { off, speed: d.speed, fov: d.fov };
    if (was) {
      speed.push((Math.abs(now.speed - was.speed) / Math.max(1500, now.speed)) * 100);
      turn.push(Math.abs(now.off - was.off));
      wide.push(Math.abs(now.fov - was.fov));
    }
    was = now;
  }
  say(went && after > 0, `${name}: goes in and comes out`);
  for (const [what, list, least, most] of [['speed', speed, 1.5, 25], ['heading', turn, 0.6, 9], ['width of sight', wide, 0.3, 3]]) {
    const j = jumps(list, least, 4), top = Math.max(...list);
    say(!j.length && top < most, `${name}: ${what} changes by ${top.toFixed(1)}${what === 'speed' ? '%' : '°'} a frame at most${j.length ? `, and jumps at frame ${j.map(([i, k]) => `${i} (x${k.toFixed(1)})`).slice(0, 4).join(', ')}` : ''}`);
  }
  e.eph_free(g.h);
}

if (!process.argv.includes('--numbers')) {
  const { launch } = await import('../tools/browser.mjs'), { turn } = await import('../tools/turn.mjs');
  await turn(1);
  const server = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  process.on('exit', () => server.kill());
  const url = await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (error) => { console.log(String(error).slice(0, 900)); process.exit(1); });
  page.on('console', (m) => { if (m.type() === 'error') { console.log(m.text().slice(0, 1200)); process.exit(1); } });
  if (proof) await page.route('**/shaders/hole.js', async (route) => {
    const res = await route.fetch(), text = await res.text(), wrong = text.replace('textureLod(otherAt, across(d)', 'textureLod(otherAt, d');
    if (wrong === text) throw new Error('there is nothing to turn the wrong way');
    await route.fulfill({ response: res, body: wrong });
  });
  await page.goto(`${url}?seed=20261127`);
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled([]), null, { timeout: 60000, polling: 100 });
  for (const [name, way] of chosen) {
    const got = await page.evaluate(async (way) => {
      const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl;
      b.stop();
      b.pin(1, 4);
      const hands = (b.hands ??= e.blood_alloc(64, 16) >>> 0), state = (b.state ??= e.blood_alloc(768, 16) >>> 0);
      const fly = (x, y, burn, dt = 1 / 60) => { new Float64Array(e.memory.buffer, hands, 8).set([x, y, 0, 0, 0, 0, 0, burn ? 1 : 0]); e.eph_frame(game, dt, innerWidth, innerHeight, hands, 8, state, 64); b.collect(); };
      const told = () => { e.eph_debug(game, state, 96); return new Float64Array(e.memory.buffer, state, 96).slice(); };
      e.eph_start(game, 1, -1);
      fly(0, 0, 0);
      let d = told();
      if (way.far) {
        e.eph_warp(game, d[52] + 5000, d[53], d[54], d[52], d[53], d[54]);
        for (let i = 0; i < 1500 && told()[55] !== 0; i++) fly(0, 0, 0);
        d = told();
      }
      const m = [...d.slice(52, 55)], R = d[81] || 700, [r, ...s] = way.from, n = Math.hypot(...s);
      e.eph_warp(game, ...m.map((v, i) => v + (s[i] / n) * r * R), ...m.map((v, i) => v + way.look[i] * R));
      // both skies are painted by then, as on any real way in
      for (let i = 0; i < 12; i++) { fly(0, 0, 0); b.step(0); }
      const W = 80, H = 45, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, all = new Uint8Array(w * h * 4), diffs = [], dark = [], at = [];
      const take = () => { b.step(0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, all); };
      const seams = [], bright = [];
      let last = null, went = false, after = 0, near = 0;
      for (let f = 0; f < 1500 && after < 90; f++) {
        const hold = [...(way.stick ?? [0, 0]), way.burn && !went], d0 = told(), gap = Math.hypot(d0[0] - d0[52], d0[1] - d0[53], d0[2] - d0[54]) / d0[81];
        // one frame before a seam time all but stops: then only a cut can change the picture
        if ((seams.length === 0 && d0[55] !== 2 && !went && gap - (d0[11] / d0[81]) / 50 < 1.5) || (seams.length === 1 && d0[55] === 2 && d0[82] > d0[88] - 1.4 / 60)) {
          let was = null, side = d0[55], usual = 0;
          for (let i = 0; i < 260; i++) {
            const old = was;
            take();
            was = all.slice();
            if (old && side === told()[55]) { let sum = 0; for (let k = 0; k < was.length; k += 4) sum += Math.abs(was[k] - old[k]) + Math.abs(was[k + 1] - old[k + 1]) + Math.abs(was[k + 2] - old[k + 2]); usual = Math.max(usual, sum / (was.length * 0.75)); }
            fly(...hold, 1 / 6000);
            if (told()[55] !== side) {
              take();
              let sum = 0;
              for (let k = 0; k < was.length; k += 4) sum += Math.abs(was[k] - all[k]) + Math.abs(was[k + 1] - all[k + 1]) + Math.abs(was[k + 2] - all[k + 2]);
              seams.push([sum / (was.length * 0.75), usual]);
              break;
            }
          }
          last = null;
        } else fly(...hold);
        take();
        const now = new Float32Array(W * H * 3);
        for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
          const k = (Math.floor((y * H) / h) * W + Math.floor((x * W) / w)) * 3, p = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) now[k + c] += all[p + c];
        }
        const per = (w * h) / 4 / (W * H);
        let sum = 0, light = 0;
        for (let i = 0; i < now.length; i++) { now[i] /= per; light += now[i]; if (last) sum += Math.abs(now[i] - last[i]); }
        const side = told()[55];
        went ||= side === 2;
        if (went && side !== 2) after++;
        if (last) { diffs.push(sum / now.length); at.push(side); }
        dark.push(light / now.length);
        // the brightest there is but for the ship, which hangs below the middle (a point of light is one)
        let most = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(x - W / 2) > 9 || y < 7 || y > 20) { const k = (y * W + x) * 3; most = Math.max(most, now[k], now[k + 1], now[k + 2]); }
        bright.push(most);
        last = now;
        if (f % 20 === 19) await new Promise((r) => setTimeout(r));
      }
      return { diffs, dark, bright, at, went, seams };
    }, way);
    const j = jumps(got.diffs, 1.2, 2.6), edge = got.at.indexOf(2);
    say(got.went && !j.length, `${name}: the picture changes by ${Math.max(...got.diffs).toFixed(1)} of 255 a frame at most${j.length ? `, and jumps at frame ${j.map(([i, k]) => `${i} (x${k.toFixed(1)}, ${i - edge} from the edge)`).slice(0, 5).join(', ')}` : ', and never jumps'}`);
    const st = steps(got.diffs, 2.6);
    say(!st.length, `${name}: nor does its motion stop or start at once${st.length ? `: at frame ${st.map(([i, k]) => `${i} (x${k.toFixed(1)}, ${i - edge} from the edge)`).slice(0, 5).join(', ')}` : ''}`);
    // (over a seam the picture may change as it does between any two such moments, and a hair more)
    // nor is a shift seen that is less than half of what any frame there brings
    const last_ = got.at.lastIndexOf(2), ordinary = [edge, last_].map((k) => [...got.diffs.slice(Math.max(0, k - 8), k + 8)].sort((a, b) => a - b)[8] ?? 0);
    const whole = got.seams.length === 2 && got.seams.every(([at, usual], k) => at < Math.max(1.2, usual * 2.5, ordinary[k] * 0.4));
    if (got.seams.length === 2 && !whole) cuts++;
    say(whole, `${name}: over the edge and out, the picture is the same on both sides (${got.seams.map(([at, usual], k) => `${at.toFixed(2)} where ${usual.toFixed(2)} is usual, and ${ordinary[k].toFixed(1)} in a whole frame`).join(', ')})`);
    // the dark: none before the edge, then a while of it, and never by a step
    let from = -1, till = -1;
    for (let i = 0; i < got.bright.length; i++) if (got.bright[i] < DARK && got.at[i] === 2) { if (from < 0) from = i; till = i; }
    const long = (till - from + 1) / 60, whole_ = from >= 0 && got.bright.slice(from, till + 1).every((v) => v < DARK);
    say(whole_ && long > 1 && long < 3, `${name}: it is dark for ${long.toFixed(1)} s, from ${((from - edge) / 60).toFixed(1)} s after the edge`);
    say(Math.min(...got.bright.slice(0, edge)) > 20, `${name}: there is light until the edge`);
    if (process.env.V) console.log(got.bright.map((v, i) => `${i - edge}=${v.toFixed(0)}`).filter((_, i) => i % 10 === 0).join(' '), got.diffs.map((v, i) => `${i - edge}:${v.toFixed(1)}`).join(' '));
  }
  await browser.close();
  server.kill();
}
// the proof is that the seam is seen, and not that something else is wrong
if (proof) console.log(cuts ? 'ok   a sky turned the wrong way is seen' : 'FAIL a sky turned the wrong way is not seen');
process.exit((proof ? !cuts : bad) ? 1 : 0);
