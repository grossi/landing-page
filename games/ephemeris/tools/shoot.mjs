// A camera for the game: puts the ship anywhere, flies it by script, and takes
// pictures. The sim is stepped by hand, so a shot takes no real time to reach
// and comes out the same every run.
//
//   node tools/shoot.mjs OUT_DIR SHOTS.json
//   node tools/shoot.mjs OUT_DIR '[{"name":"sea","park":[6,20,40,3,90,-10]}]'
//
// Each shot has a page of its own (three at a time) and may hold:
//   name     file name (required)
//   seed     the day, default 20261127
//   mode     "title", "survey" or "drift" (default)
//   route    0..6: start drift on that world's glide path
//   park     [world 0..6, latitude, longitude, height km, heading, pitch], degrees
//   near     ["ORACAL-7", radii, dx, dy, dz]: that many radii from the centre of a
//            named place, on the side dx,dy,dz, looking at it
//   warp     [x, y, z, lookX, lookY, lookZ], absolute km
//   at       seconds into the flight to be at first (floods, weather, moving parts)
//   fly      [[frames, steerX, steerY, burn], ...] at 60 a second; steer is the
//            mouse, -1..1, y up
//   every    also take a picture each N frames while flying (name-000.png ...)
//   size     [width, height], default [1280, 720]
//   hud      false hides the page's text
//   radar    true turns the radar on
//   hold     true presses H once the ship is there: near the Eyelet it holds an orbit
//   settle   frames to let pass before the first picture, default 60
//   wait     false shoots without waiting for skins, shaders and the ground at hand
//   eval     JavaScript run in the page first; `b` is window.__EPHEMERIS_BLOOD
import { mkdirSync, readFileSync } from 'node:fs';
import { drawn, launch, openGame, serve, settled } from './browser.mjs';
import { args } from './common.mjs';
import { turn } from './turn.mjs';

const [out, given] = args;
if (!given) throw new Error('usage: node tools/shoot.mjs OUT_DIR SHOTS');
const shots = JSON.parse(given.trim().startsWith('[') ? given : readFileSync(given, 'utf8'));
mkdirSync(out, { recursive: true });
await turn(1);
const url = await serve(), browser = await launch();
let bad = 0;

async function take(shot) {
  let page;
  // a broken page is not worth waiting for
  let broke;
  const broken = new Promise((_, reject) => { broke = reject; });
  broken.catch(() => {});
  const soon = (work) => Promise.race([work, broken]);
  // the world in the shot, or all of them for a wide one
  const kind = shot.park?.[0] ?? shot.route, kinds = kind === undefined ? null : [kind];
  try {
    // the finest skins, unless the shot is about how they load
    await soon(openGame(browser, url, { size: shot.size, seed: shot.seed, query: shot.query, before(opened) { page = opened; }, trouble: (text) => broke(new Error(text)), ready: shot.wait === false ? drawn : (page) => settled(page, kinds) }));
    if (shot.hud === false) await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade { display: none !important; }' });
    const snap = async (name) => {
      // the ground under the ship is sampled off the page's own thread, and fades in
      if (shot.wait !== false) await soon(page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD; b.step(0); return b.sharp(); }, null, { timeout: 40000, polling: 50 }));
      await page.screenshot({ path: `${out}/${name}.png` });
    };
    await page.evaluate((s) => {
      const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
      b.stop();
      if (s.mode === 'survey') e.eph_start(game, 0, -1);
      else if (s.mode !== 'title') e.eph_start(game, 1, s.route ?? s.park?.[0] ?? 6); // a route sets the clocks back to the start
      if (s.mode !== 'title' && s.mode !== 'survey' && s.route === undefined && !s.park) e.eph_start(game, 1, -1);
      if (s.eval) new Function('b', s.eval)(b);
      if (s.radar) e.eph_act(game, 1);
      if (s.at) b.fly(s.at * 60, [0, 0.3], { each: 30 });
      if (s.park) e.eph_park(game, ...s.park);
      if (s.near) {
        const [name, radii, ...side] = s.near, p = JSON.parse(b.text(4)).find((q) => q.name === name);
        if (!p) throw new Error(`no ${name}; there are: ${JSON.parse(b.text(4)).map((q) => q.name).join(', ')}`);
        const n = Math.hypot(...side), at = side.map((v, i) => [p.x, p.y, p.z][i] + (v / n) * radii * p.radius);
        e.eph_warp(game, ...at, p.x, p.y, p.z);
      }
      if (s.warp) e.eph_warp(game, ...s.warp);
      if (s.hold) { b.fly(2); e.eph_act(game, 2); }
      // a second with the hands off lets the finest detail and the camera settle
      b.fly(s.settle ?? 60, [], { each: 30 });
      b.step(0);
    }, shot);
    let n = 0;
    for (const [frames, ...hands] of shot.fly ?? []) {
      for (let left = frames; left > 0;) {
        const some = Math.min(left, shot.every ?? left);
        await page.evaluate(([some, hands]) => { const b = window.__EPHEMERIS_BLOOD; b.fly(some, hands, { each: 30 }); b.step(0); }, [some, hands]);
        left -= some;
        if (shot.every) await snap(`${shot.name}-${String(n++).padStart(3, '0')}`);
      }
    }
    if (!shot.every) await soon(snap(shot.name));
    const hud = await page.evaluate(() => { const h = JSON.parse(window.__EPHEMERIS_BLOOD.text(0)); return `${h.body} | ${h.dist} | ${h.speed} | ${h.sector} | ${h.ping}`; });
    console.log(`${shot.name}: ${hud}`);
  } catch (error) {
    bad++;
    console.log(`${shot.name}: ${error.message.slice(0, 1200)}`);
  }
  await page?.context().close();
}
const queue = [...shots];
await Promise.all([0, 1, 2].map(async () => { for (let s = queue.shift(); s; s = queue.shift()) await take(s); }));
await browser.close();
process.exit(bad ? 1 : 0);
