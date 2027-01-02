// The page in a real browser: controls, pause, a flight that is left and gone on with,
// a phone, a picture lost and found, a window dragged, what the GPU is left holding,
// and the way down to every world. Each check has a page of its own.
//   node checks/page.mjs [URL] [OUT_DIR]   (starts a server of its own without a URL)
//   ONLY=desk,twoPages node checks/page.mjs      only these parts: the names at the end of this file
import { mkdirSync } from 'node:fs';
import { drawn, launch, openGame, serve, settled } from '../tools/browser.mjs';
import { WORLDS, args, finish, say } from '../tools/common.mjs';
import { JUMP, SWITCH, descend } from '../tools/handover.mjs';
import { turn } from '../tools/turn.mjs';
import { createPace } from '../web/pace.js';
const [given, out = '/tmp/ephemeris-look'] = args;
mkdirSync(out, { recursive: true });
const only = process.env.ONLY?.split(',');
await turn(!only || only.includes('landing') ? 2 : 1); // that one times frames
const url = given || await serve(), browser = await launch();
// (said at once: a check that hangs is found by what it said last)
const check = (what, ok, note = '') => say(ok, `${what}${note ? `  (${note})` : ''}`);
/** A flight waits for every shader: here that is over before anything is timed. */
const shaded = async (page) => { await drawn(page); await page.waitForFunction(() => window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 60000, polling: 50 }); };
const open = (options) => openGame(browser, url, { ready: shaded, trouble: (text, where) => check(`no ${where} error: ${text}`, false), ...options });
/** A phone in the hand. */
const HAND = { size: [390, 844], density: 2, hasTouch: true, isMobile: true };
/** Where the ship is and how it does. */
const at = (page) => page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; return b.module.debug(b.game); });
const phase = (page) => page.getAttribute('#page', 'data-phase');
/** Puts the ship on the glide path to a world. */
const above = (page, world) => page.evaluate((world) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_start(b.game, world); b.step(0); }, world);
/** What the browser keeps of the game. */
const stored = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ephemeris.')).sort());
/** Whether the flight stands still, for a hand to go on with it. */
const poised = (page) => page.evaluate(() => window.__EPHEMERIS_BLOOD.stats().poised);
const text = (page, id) => page.textContent(`#${id}`);

/** Radians between two noses. */
const apart = (a, b) => Math.acos(Math.min(1, a.nose.reduce((sum, v, i) => sum + v * b.nose[i], 0)));

async function controls() {
  const page = await open(), held = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  await page.screenshot({ path: `${out}/page-title.png` });
  check('the title has one button', (await page.locator('#menu .eph-launch button:visible').allTextContents()).join() === 'Play');
  await page.click('#play');
  check('a flight starts', (await phase(page)) === 'flight');
  /** The speed once it is so, or as it is after ten seconds in which it never was. */
  const speeds = async (so) => { await page.waitForFunction((so) => { const b = window.__EPHEMERIS_BLOOD, v = b.module.debug(b.game).speed; return so[0] === '>' ? v > Number(so.slice(2)) : v < Number(so.slice(2)); }, so, { timeout: 10000, polling: 'raf' }).catch(() => {}); return (await at(page)).speed; };
  for (const key of ['Space', 'KeyW']) {
    // (by the speed and not by the clock: a busy computer flies less of the burn in the same time)
    await page.keyboard.down(key);
    const fast = await speeds('> 180');
    await page.keyboard.up(key);
    const slow = await speeds('< 110');
    // (a burn builds up: it takes ten seconds to be at its fastest)
    check(`${key} burns, and lets go`, fast > 180 && slow < 130, `${fast.toFixed(0)} then ${slow.toFixed(0)} km/s`);
  }
  check('the speed is all there is to read in flight', /^[\d.]+ km\/s$/.test((await page.innerText('#flight')).trim().toLowerCase()), await page.innerText('#flight'));
  await held('KeyS', 900);
  await page.waitForTimeout(400);
  const slowed = await at(page);
  await page.waitForTimeout(900);
  const still = await at(page);
  check('S slows the ship, and it keeps the pace it is left with', !still.stands && still.speed > 15 && still.speed < 80 && Math.abs(still.speed - slowed.speed) < 2, `${slowed.speed.toFixed(1)} then ${still.speed.toFixed(1)} km/s`);
  await held('KeyS', 1800);
  await page.waitForTimeout(500);
  const stopped = await at(page);
  await page.waitForTimeout(500);
  check('and stops it, for good', stopped.stands && (await at(page)).speed < 0.5);
  // there the mouse turns the ship as far as it goes, and no further
  await page.mouse.move(640, 360);
  await page.waitForTimeout(700);
  const ahead = await at(page);
  await page.mouse.move(820, 360, { steps: 6 });
  await page.waitForTimeout(800);
  const aside = await at(page);
  await page.waitForTimeout(800);
  const later = await at(page), turned = apart(ahead, aside);
  check('at a stop the mouse looks about, and the view stays where it is left', Math.abs(turned - 0.65) < 0.05 && apart(aside, later) < 0.005, `${(turned * 57.3).toFixed(0)} degrees, then ${(apart(aside, later) * 57.3).toFixed(1)} more`);
  await held('KeyW', 300);
  await page.waitForTimeout(1500);
  const off = await at(page);
  check('W goes on the way one looks', !off.stands && off.speed > 80 && apart(later, off) < 0.03, `${off.speed.toFixed(0)} km/s, ${(apart(later, off) * 57.3).toFixed(1)} degrees off`);
  await page.keyboard.press('Escape');
  const paused = (await at(page)).age;
  await page.waitForTimeout(600);
  check('Escape stops the time, and again starts it', (await page.isVisible('#pause')) && (await at(page)).age === paused);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  check('and the flight goes on', !(await page.isVisible('#pause')) && (await phase(page)) === 'flight' && (await at(page)).age > paused);
  // full down with the mouse is where the speed is written: it still steers, and still burns
  await page.mouse.move(640, 655);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const [, down, burns] = await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD, v = b.input.read(); return [v[0], v[1], v[7]]; });
  await page.mouse.up();
  check('a mouse on the speed still flies the ship', down < -0.7 && burns === 1, `stick ${down.toFixed(2)}`);
  await page.keyboard.press('Escape');
  await page.click('#controls');
  await page.screenshot({ path: `${out}/page-controls.png` });
  const how = await page.isVisible('#hands');
  await page.keyboard.press('Escape');
  check('the controls can be read from the pause, and Escape leads back to it', how && !(await page.isVisible('#how')) && (await page.isVisible('#pause')));
  await page.click('#pause [data-sound]');
  check('and the sound turned off there', /off/i.test(await page.textContent('#pause [data-sound]')));
  await page.click('#leave');
  await page.waitForTimeout(200);
  check('leaving goes back to the title', (await phase(page)) === 'title');
  for (const key of ['KeyD', 'KeyL', 'Escape']) await page.keyboard.press(key);
  await page.waitForTimeout(200);
  const stands = await phase(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  check('a steering key does not leave the title; Space does', stands === 'title' && (await phase(page)) === 'flight', stands);
  await page.context().close();
}
async function phone() {
  const page = await open(HAND);
  await page.screenshot({ path: `${out}/page-phone-title.png` });
  const play = await page.locator('#play').boundingBox();
  check('a phone has the one button in reach', play.width > 200 && play.y > 422 && play.y + play.height < 844, `${play.width.toFixed(0)} by ${play.height.toFixed(0)}`);
  await page.tap('#play');
  await page.waitForTimeout(300);
  const box = await page.locator('#burn').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  const burn = { x: box.x + 40, y: box.y + 40, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [burn] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [burn, { x: 120, y: 500, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [burn, { x: 150, y: 500, id: 2 }] });
  await page.waitForTimeout(900);
  const [speed, stick] = [parseInt(await text(page, 'speed'), 10), await page.isVisible('#stick')];
  await page.screenshot({ path: `${out}/page-phone-flight.png` });
  const blank = await page.evaluate(() => [...document.querySelectorAll('#flight button')].filter((b) => b.getClientRects().length && (b.offsetWidth < 20 || !b.innerText.trim())).map((b) => b.id));
  check('every button in flight can be seen', !blank.length, blank.join(', '));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(200);
  check('two thumbs: one burns, one steers', speed > 180 && stick && !(await page.isVisible('#stick')), `${speed} km/s`);
  // the other button slows the ship down, and at a stop a thumb looks about
  const slow = await page.locator('#slow').boundingBox(), brake = { x: slow.x + slow.width / 2, y: slow.y + slow.height / 2, id: 4 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [brake] });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/page-phone-slow.png` });
  const lit = await page.getAttribute('#slow', 'data-on');
  await page.waitForTimeout(2600);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(400);
  const from = await at(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 400, id: 5 }] });
  for (let x = 110; x <= 200; x += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 400, id: 5 }] });
  await page.waitForTimeout(700);
  const to = await at(page);
  await page.waitForTimeout(600);
  const rests = apart(to, await at(page));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(400);
  check('the button beside Burn stops it, and a thumb looks about', lit === 'true' && from.stands && Math.abs(apart(from, to) - 0.308) < 0.04 && rests < 0.005 && apart(to, await at(page)) < 0.005, `${from.speed.toFixed(1)} km/s, ${(apart(from, to) * 57.3).toFixed(0)} degrees`);
  const { x, y, width, height } = await page.locator('#speed').boundingBox();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await page.waitForTimeout(300);
  check('and a tap on the speed does nothing', (await at(page)).stands);
}
/** A flight that is left waits: paused, left and kept, the page closed on it, begun afresh, of another day. */
async function leaving(name, options, touch) {
  const press = (page, id) => (touch ? page.tap(`#${id}`) : page.click(`#${id}`)), page = await open(options);
  const rest = (page) => (touch ? press(page, 'menuback') : page.keyboard.press('Escape'));
  const kept = async () => (await stored(page)).filter((k) => k.includes('.flight.')).join();
  check(`${name}: nothing to go on with at first`, (await text(page, 'play')) === 'Play' && !(await page.isVisible('#afresh')) && (await kept()) === '');
  await press(page, 'play');
  // some way on, over a world
  await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; for (let i = 0; i < 1500; i++) { b.step(1 / 60); if (i === 900) { const w = JSON.parse(b.text(2)).find((p) => p.name.startsWith('TAUALK')); b.exports.eph_warp(b.game, w.x + w.radius * 1.02, w.y, w.z + 40, w.x + w.radius, w.y + 200, w.z + 200); } } });
  await page.waitForTimeout(400);
  await rest(page);
  await page.waitForTimeout(150);
  const before = await at(page);
  await page.screenshot({ path: `${out}/page-${name}-pause.png` });
  check(`${name}: the pause offers to save the flight and leave it`, /^Save/.test(await text(page, 'leave')) && (await kept()) === 'ephemeris.flight.20261127.6');
  await press(page, 'leave');
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/page-${name}-again.png` });
  check(`${name}: the title goes on with it, or starts over`, (await phase(page)) === 'title' && (await text(page, 'play')) === 'Continue' && (await page.isVisible('#afresh')));
  // the page is closed, and opened again
  await page.reload();
  await drawn(page);
  await press(page, 'play');
  // a hand that comes too soon, while it is still being made ready, does not start it
  const hasty = await page.evaluate(() => document.getElementById('loading').dataset.open === 'true');
  if (hasty && !touch) await page.keyboard.press('KeyD', { delay: 60 });
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false', null, { timeout: 90000, polling: 50 });
  await page.waitForTimeout(900);
  const back = await at(page);
  await page.screenshot({ path: `${out}/page-${name}-poised.png` });
  check(`${name}: it comes back where it was, and holds still until a hand is on it`, (await phase(page)) === 'flight' && (await poised(page)) && back.age === before.age && back.p.every((v, i) => v === before.p[i]) && back.speed === before.speed, `${back.age.toFixed(2)} s in, ${back.speed.toFixed(1)} km/s`);
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 500, id: 3 }] });
    await page.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(700, 300);
    await page.waitForTimeout(200);
    check(`${name}: a mouse may look round first`, (await at(page)).age === before.age);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyD');
  }
  const on = await at(page);
  check(`${name}: and then it goes on`, !(await poised(page)) && on.age > before.age && on.age < before.age + 3, `${(on.age - before.age).toFixed(2)} s gone`);
  // gone without a word, in the middle of it: no more than some seconds are lost
  await page.waitForTimeout(300);
  await page.goto('about:blank');
  await page.goto(`${url}?seed=20261127`);
  await drawn(page);
  await press(page, 'play');
  await page.waitForTimeout(200);
  const lost = (await at(page)).age - on.age;
  check(`${name}: a page that is closed in flight keeps it as well`, Math.abs(lost) < 1.5, `${lost.toFixed(2)} s apart`);
  // a new one takes its place
  await rest(page);
  await press(page, 'leave');
  await page.waitForTimeout(250);
  await press(page, 'afresh');
  await page.waitForTimeout(400);
  check(`${name}: whoever starts over is off at once, on a new flight`, (await phase(page)) === 'flight' && !(await poised(page)) && (await at(page)).age < 2);
  await rest(page);
  await press(page, 'leave');
  await page.waitForTimeout(200);
  check(`${name}: and there is that one only`, (await kept()) === 'ephemeris.flight.20261127.6' && (await text(page, 'play')) === 'Continue');
  await page.context().close();
}
/** A flight in the system of another day; one that is damaged; and what the game kept when it was a loop. */
async function otherFlights() {
  const other = await open({ seed: '20261126' });
  await other.click('#play');
  await other.waitForTimeout(500);
  await other.goto(`${url}?seed=20261127`);
  await drawn(other);
  const offered = await text(other, 'play');
  await other.click('#play');
  const there = await other.waitForFunction(() => window.__EPHEMERIS_BLOOD?.stats().poised, null, { timeout: 15000 }).then(() => true, () => false);
  const address = await other.evaluate(() => location.search);
  check('a flight of another day is gone on with in its own system', offered === 'Continue' && there && !address, address);
  // from there a new one is of today, and starts without another word
  await other.keyboard.press('Escape');
  await other.click('#leave');
  await other.waitForTimeout(200);
  await other.click('#afresh');
  const off = await other.waitForFunction(() => document.getElementById('page')?.dataset.phase === 'flight' && !location.search && window.__EPHEMERIS_BLOOD, null, { timeout: 15000 }).then(() => true, () => false);
  await other.waitForTimeout(500);
  await other.keyboard.press('Escape');
  await other.waitForSelector('#pause[open]');
  const today = `ephemeris.flight.${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.6`, kept = (await stored(other)).filter((k) => k.includes('.flight.')).join();
  check('and whoever starts over there is back in today’s', off && kept === today, kept);
  // one of another day is not lost to a new one of this
  await other.evaluate(() => { localStorage.setItem('ephemeris.flight.20261126', localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('.flight.')))); });
  await other.goto(`${url}?seed=20261125`);
  await drawn(other);
  await other.click('#afresh');
  await other.waitForTimeout(400);
  await other.keyboard.press('Escape');
  await other.waitForSelector('#pause[open]');
  check('a new flight leaves those of other days where they lie', (await stored(other)).filter((k) => k.includes('.flight.')).length === 3);
  const hurt = await other.evaluate(() => { const it = JSON.parse(localStorage.getItem('ephemeris.flight.20261126')); it.state = `${it.state.slice(0, 400)}AAAA${it.state.slice(404)}`; return JSON.stringify(it); });
  await other.context().close();
  const last = await open({ seed: '20261126', before: (page) => page.addInitScript((it) => { localStorage.setItem('ephemeris.flight.20261126', it); localStorage.setItem('ephemeris.flight.20261125', '{"junk":'); }, hurt) });
  check('a damaged one is let go of, and nothing breaks', (await text(last, 'play')) === 'Play' && (await phase(last)) === 'title');
  await last.context().close();
  const places = `1010000000000000000000000000000001${'0'.repeat(15)}`;
  const old = await open({ before: (page) => page.addInitScript((places) => {
    if (localStorage.getItem('ephemeris.places')) return;
    const flight = (loop_name, clock) => JSON.stringify({ v: 1, id: '1 0.5', at: Date.now() - 6e4, says: { place: 'on Cinder Sound', loop_name, clock, logged: 3, run: false, world: 0 }, state: btoa('a flight of the game that was') });
    for (const [key, value] of Object.entries({ 'log.20261127': '{"logged":["relay","wreck","bell"],"loops":2,"best":0,"time":0}', 'log.20261120': '{"logged":[],"loops":1,"best":0}', charted: '3', forgot: '{"20261120":1}', 'flight.20261127.loop': flight('LOOP 2', '1:23'), 'flight.20261127.drift': flight('', ''), 'flight.20261120.loop': flight('LOOP 1', '3:00'), places, volume: '0.3' })) localStorage.setItem(`ephemeris.${key}`, value);
  }, places) });
  const left = (await stored(old)).join();
  check('what an old loop has left does no harm, and is cleared away', (await text(old, 'play')) === 'Play' && !(await old.isVisible('#afresh')) && left === 'ephemeris.places,ephemeris.volume', left);
  await old.click('#play');
  await old.waitForTimeout(300);
  check('the places it found are still found', (await phase(old)) === 'flight' && (await old.evaluate(() => window.__EPHEMERIS_BLOOD.text(1))) === places);
  await old.context().close();
}
/** The mean brightness of what is on the canvas as the page is about to be shown. */
const watchCanvas = () => {
  const view = document.getElementById('view'), small = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
  const pen = small.getContext('2d', { willReadFrequently: true });
  window.__bright = () => {
    pen.clearRect(0, 0, 8, 8);
    pen.drawImage(view, 0, 0, 8, 8);
    return pen.getImageData(0, 0, 8, 8).data.reduce((a, v, i) => a + (i % 4 === 3 ? 0 : v), 0) / 192;
  };
};
async function lostAndDragged() {
  const page = await open();
  await page.evaluate(watchCanvas);
  await page.click('#play');
  await above(page, 1);
  await page.waitForTimeout(1500);
  // a ResizeObserver made after the game's own is the last to look before the page is shown
  const seen = await page.evaluate(async () => {
    const world = document.getElementById('world'), out = [];
    // a frame the game leaves out, while the GPU is behind, keeps the picture that is on the
    // screen, though the canvas reads as empty then: what counts is what it drew or resized
    const view = document.getElementById('view'), r = window.__EPHEMERIS_BLOOD.renderer, render = r.render;
    let drew = false, width = view.width;
    r.render = (...list) => { drew = true; return render(...list); };
    const last = new ResizeObserver(() => { if (drew || view.width !== width) out.push(window.__bright()); drew = false; width = view.width; });
    last.observe(world);
    for (let i = 0; i < 60 && out.length < 30; i++) { await new Promise(requestAnimationFrame); world.style.width = `${1280 - i * 3}px`; }
    last.disconnect();
    r.render = render;
    world.style.width = '';
    return out;
  });
  check('a window being dragged never shows black', seen.length > 20 && Math.min(...seen) > 20, `${seen.length} sizes, darkest ${Math.min(...seen).toFixed(0)} of 255`);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1100, height: 640 });
  await page.waitForTimeout(400);
  const [behind, wide, sharp] = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const b = window.__EPHEMERIS_BLOOD; b.step(0); done([window.__bright(), document.getElementById('view').width, b.pace.level.ratio]); })));
  check('nor does the world behind the pause', behind > 20 && wide === Math.round(1100 * sharp), `${behind.toFixed(0)} of 255, ${wide} pixels for 1100`);
  await page.keyboard.press('Escape');
  const now = () => page.evaluate(() => ({ frames: window.__EPHEMERIS_BLOOD.stats().frames, says: document.getElementById('trouble').hidden ? '' : document.getElementById('trouble').textContent }));
  await page.evaluate(() => { window.__gone = window.__EPHEMERIS_BLOOD.renderer.gl.getExtension('WEBGL_lose_context'); window.__gone.loseContext(); });
  await page.waitForTimeout(300);
  const [first, later] = [await now(), (await page.waitForTimeout(600), await now())];
  check('a lost picture stops the time, and says so', first.frames === later.frames && later.says.length > 0, later.says);
  await page.evaluate(() => window.__gone.restoreContext());
  await page.waitForTimeout(150);
  const says = await page.evaluate(() => document.getElementById('loading').dataset.open === 'true' || window.__EPHEMERIS_BLOOD.renderer.has());
  // every shader is made again, and how long that takes is the machine's affair
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false' && window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 40000, polling: 50 });
  await page.waitForTimeout(100);
  const back = { ...(await now()), bright: await page.evaluate(() => { window.__EPHEMERIS_BLOOD.step(0); return window.__bright(); }) };
  check('and comes back where it was', says && back.frames > later.frames && !back.says && back.bright > 20, `${back.bright.toFixed(0)} of 255`);
  await page.close();
}
/** Into the sun with the burn held: black in a second, and a new flight out of it, with nothing else on the screen. */
async function intoTheSun() {
  const page = await open();
  await page.evaluate(watchCanvas);
  await page.click('#play');
  await page.waitForTimeout(4600);
  const over = (r) => page.evaluate((r) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_warp(b.game, 0, 800 * r, 0, 0, 0, 0); }, r);
  /** Every frame until it is over: how black, what else is seen, how late. */
  const watch = () => page.evaluate(() => {
    const seen = (window.__seen = []), b = window.__EPHEMERIS_BLOOD, el = (id) => document.getElementById(id);
    let last = performance.now();
    const look = (now) => {
      const d = b.module.debug(b.game);
      seen.push({ now, late: now - last, dark: Number(getComputedStyle(el('dark')).opacity), age: d.age, speed: d.speed, y: d.p[1], z: d.p[2], burns: b.input.read()[7], loading: el('loading').dataset.open === 'true', dialog: !!document.querySelector('dialog[open]'), phase: el('page').dataset.phase, bright: window.__bright(), kept: localStorage.getItem('ephemeris.flight.20261127.6') });
      last = now;
      if (seen.length < 1500 && !window.__enough) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const until = (what) => page.waitForFunction(what, null, { timeout: 20000, polling: 'raf' });
  await over(3);
  await page.keyboard.down('KeyW');
  await watch();
  await until(() => window.__seen.some((s) => s.dark === 1));
  await page.screenshot({ path: `${out}/page-sun-black.png` });
  await until(() => window.__seen.some((s) => s.dark === 1) && window.__seen.at(-1).dark === 0);
  await page.waitForTimeout(500);
  const all = await page.evaluate(() => { window.__enough = true; return window.__seen; });
  await page.screenshot({ path: `${out}/page-sun-after.png` });
  const first = all.findIndex((s) => s.dark > 0), black = all.findIndex((s) => s.dark === 1), born = all.findIndex((s, i) => i > first && s.age < all[i - 1].age), up = all.findIndex((s, i) => i > black && s.dark < 1), clear = all.findIndex((s, i) => i > black && s.dark === 0);
  const secs = (a, b) => (all[b].now - all[a].now) / 1000;
  check('into the sun: all is black in about a second', first > 0 && secs(first, black) > 0.6 && secs(first, black) < 1.6 && all.slice(first, black).every((s, i, l) => !i || s.dark >= l[i - 1].dark), `${secs(first, black).toFixed(2)} s`);
  check('and a new flight begins behind that, at the usual place, and comes up out of it', born > black && born < up && Math.abs(all[clear].y - 680) < 300 && all[clear].z > 12000 && all[clear].bright > 0 && secs(black, clear) < 4, `begun after ${secs(first, born).toFixed(2)} s, seen again after ${secs(first, up).toFixed(2)}, all of it after ${secs(first, clear).toFixed(2)}`);
  check('with no words, no menu and no loading screen', all.every((s) => !s.loading && !s.dialog && s.phase === 'flight'));
  check('a burn that is held all through it does not burn in the new flight', all.slice(born + 1).every((s) => !s.burns && s.speed < 130));
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  check('and pressed afresh it does', (await at(page)).speed > 130);
  await page.keyboard.up('KeyW');
  console.log(`     the latest frame of it ${Math.max(...all.slice(first, clear).map((s) => s.late)).toFixed(0)} ms, that of the new flight ${Math.max(...all.slice(born - 1, born + 3).map((s) => s.late)).toFixed(0)}`);
  // paused in the middle of it, hidden, and left there
  const dying = async () => { await page.evaluate(() => { window.__flight = localStorage.getItem('ephemeris.flight.20261127.6'); }); await over(1.2); await until(() => Number(getComputedStyle(document.getElementById('dark')).opacity) > 0.3); };
  await dying();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const dark = () => page.evaluate(() => Number(getComputedStyle(document.getElementById('dark')).opacity)), stood = await dark();
  await page.waitForTimeout(700);
  const says = await text(page, 'leave');
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  check('paused in the middle of the black it stands still, and that flight is not kept', stood > 0.3 && (await dark()) === stood && says === 'Leave' && (await page.evaluate(() => window.__flight === localStorage.getItem('ephemeris.flight.20261127.6'))), `${stood} black, "${says}"`);
  await page.keyboard.press('Escape');
  await until(() => Number(getComputedStyle(document.getElementById('dark')).opacity) === 0);
  check('and goes on from there to the new flight', (await phase(page)) === 'flight' && (await at(page)).p[2] > 12000);
  await dying();
  await page.keyboard.press('Escape');
  await page.click('#leave');
  await page.waitForTimeout(300);
  check('left there, the title is not black, nor hot', (await phase(page)) === 'title' && (await dark()) === 0 && (await page.evaluate(() => Number(getComputedStyle(document.getElementById('heat')).opacity))) === 0);
  // what waits is from before, and can be flown
  await page.click('#play');
  await page.waitForTimeout(400);
  const again = await at(page);
  check('and what it goes on with is a sound flight', (await phase(page)) === 'flight' && !again.dark && !again.kept && again.spared);
  // the picture lost in the middle of it
  await page.keyboard.press('KeyD', { delay: 80 });
  await dying();
  await page.evaluate(() => { window.__gone = window.__EPHEMERIS_BLOOD.renderer.gl.getExtension('WEBGL_lose_context'); window.__gone.loseContext(); });
  await page.waitForTimeout(400);
  const [was, still] = [await dark(), (await page.waitForTimeout(400), await dark())];
  await page.evaluate(() => window.__gone.restoreContext());
  const back = await page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD, d = b.module.debug(b.game); return !d.dark && d.p[2] > 12000 && document.getElementById('trouble').hidden && document.getElementById('loading').dataset.open === 'false'; }, null, { timeout: 60000 }).then(() => true, () => false);
  check('a picture that is lost in the black comes back, and the new flight with it', was === still && was > 0.3 && back, `${was} black`);
  await page.context().close();
}
/** The screen before the game says how far it is, gives way to the title, and comes
 *  back for whoever is quicker than the shaders: not a second of the flight is lost to it. */
async function loadingScreen() {
  // shaders of its own, which no machine has kept from last time
  const page = await open({ ready: null, before: (page) => page.addInitScript((salt) => {
    const gl = WebGL2RenderingContext.prototype, was = gl.shaderSource;
    let n = 0;
    gl.shaderSource = function (shader, text) {
      const out = /gl_Position/.test(text) ? 'gl_Position.x' : `${/\bout (?:highp |mediump )?vec4 (\w+)/.exec(text)?.[1]}.r`, end = text.lastIndexOf('}');
      return was.call(this, shader, out.startsWith('undefined') ? text : `${text.slice(0, end)}${out} += ${(salt + n++ * 1e-3).toExponential(6)} * 1e-20;}`);
    };
    window.__said = [];
    const look = () => { const l = document.getElementById('loading'); if (l) window.__said.push([l.dataset.open === 'true', Number(l.getAttribute('aria-valuenow'))]); setTimeout(look, 20); };
    look();
  }, 1 + (Date.now() % 1e6) / 1e3) });
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/page-loading.png` });
  await drawn(page);
  // and it does not come back over the title, whatever drifts into view there
  await page.waitForTimeout(1500);
  const looks = await page.evaluate(() => window.__said.splice(0)), shut = looks.findIndex(([open]) => !open), first = looks.slice(0, shut).map(([, share]) => share);
  check('once the title is there it stays', shut > 0 && looks.slice(shut).every(([open]) => !open), `${looks.length - shut} looks after`);
  check('the loading screen fills and never goes back', first.length > 5 && first.every((v, i) => !i || v >= first[i - 1]) && first.at(-1) > 60, `${first.length} looks, last ${first.at(-1)}%`);
  // (all of it is noted in the page: on a machine that is busy the answer to a question comes late)
  await page.evaluate(() => {
    let began = 0, first = null;
    const screen = document.getElementById('loading'), look = () => {
      const b = window.__EPHEMERIS_BLOOD, open = screen.dataset.open === 'true', now = { waited: (performance.now() - began) / 1000, made: b.renderer.fitness, age: b.module.debug(b.game).age };
      if (open && !window.__waits) window.__waits = now;
      first ??= now.age;
      // (off is when its time runs, not when the screen is gone)
      if (!open && now.age > first) window.__begins = { ...now, age: now.age - first }; else setTimeout(look, 10);
    };
    document.getElementById('play').addEventListener('click', () => { began = performance.now(); look(); });
  });
  await page.click('#play');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/page-loading-flight.png` });
  const begins = await page.waitForFunction(() => window.__begins, null, { timeout: 60000, polling: 50 }).then((h) => h.jsonValue(), () => null), waits = await page.evaluate(() => window.__waits ?? null);
  // (the light shaders are made behind the flight. And whoever has waited 25 s, `PATIENCE` in web/host.js, begins without some of the
  // heavy ones, if all that the first view needs is there: that is meant, and on a machine under load it comes to that)
  const patient = begins?.made < 1 && begins.waited >= 25;
  check('and a flight begun early waits for all that would hold it up, and loses no time', waits?.made < 1 && (begins?.made === 1 || patient) && begins?.age < 1, begins ? `begun at ${((waits?.made ?? 1) * 100).toFixed(0)}% of the heavy shaders, off with ${(begins.made * 100).toFixed(0)}% after ${begins.waited.toFixed(1)} s${patient ? ', as long as it waits' : ''}, ${begins.age.toFixed(2)} s in` : `not off after 60 s, ${((waits?.made ?? 1) * 100).toFixed(0)}% when it began to wait`);
  await page.close();
}
/** The picture is taken away while the shaders are still being made: a lost context
 *  answers no to everything, and no shader is broken for that. */
async function lostEarly() {
  const said = [];
  for (const after of [0, 60, 250]) {
    const page = await open({ size: [640, 360], ready: null, trouble: (text) => said.push(text.slice(0, 90)) });
    await page.waitForFunction(() => window.__EPHEMERIS_BLOOD);
    await page.waitForTimeout(after);
    await page.evaluate(() => {
      const b = window.__EPHEMERIS_BLOOD;
      window.__gone = b.renderer.gl.getExtension('WEBGL_lose_context');
      window.__gone.loseContext();
      // the frames that are drawn before the page is told
      for (let i = 0; i < 3; i++) b.step(0);
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => window.__gone.restoreContext());
    const back = await page.waitForFunction(() => document.getElementById('trouble').hidden && document.querySelector('.eph-page[data-drawn=true]') && window.__EPHEMERIS_BLOOD.renderer.has([6]), null, { timeout: 15000 }).then(() => true, () => false);
    if (!back) said.push(`lost for good after ${after} ms`);
    await page.close();
  }
  check('a picture lost while the shaders are made comes back too', !said.length, said.join(' | '));
}
/** A game that cannot start says why, where it can be read: `hidden` alone says nothing of that. */
async function cannotStart() {
  const said = [];
  for (const before of [
    (page) => page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); }; }),
    (page) => page.route('**/ephemeris.wasm', (route) => route.abort()),
    (page) => page.addInitScript(() => { const gl = WebGL2RenderingContext.prototype, get = gl.getProgramParameter; gl.getProgramParameter = function (program, what) { return what === this.LINK_STATUS ? false : get.call(this, program, what); }; }),
  ]) {
    const page = await open({ size: [1000, 560], ready: null, before, trouble: null });
    said.push(await page.waitForFunction(() => {
      const box = document.getElementById('trouble'), { x, y, width, height } = box.getBoundingClientRect();
      let shown = box.contains(document.elementFromPoint(x + width / 2, y + height / 2)) ? 1 : 0;
      for (let at = box; at; at = at.parentElement) shown *= Number(getComputedStyle(at).opacity);
      return shown === 1 && box.textContent;
    }, null, { timeout: 8000 }).then((v) => v.jsonValue(), () => ''));
    await page.screenshot({ path: `${out}/page-trouble-${said.length}.png` });
    await page.close();
  }
  check('a game that cannot start says so where it can be read', said.every(Boolean) && /WebGL 2/.test(said[0]), said.join(' | ').slice(0, 160));
}
async function leftovers() {
  const page = await open({ size: [640, 360], ready: settled, before: (page) => page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype, held = (window.__held = {});
    for (const what of ['Buffer', 'VertexArray', 'Texture', 'Framebuffer', 'Query']) {
      held[what] = 0;
      const make = gl[`create${what}`], drop = gl[`delete${what}`];
      gl[`create${what}`] = function () { held[what]++; return make.call(this); };
      gl[`delete${what}`] = function (x) { if (x) held[what]--; return drop.call(this, x); };
    }
  }) });
  const [before, after] = await page.evaluate(() => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
    b.stop();
    const round = (n) => {
      for (let i = 0; i < 12; i++) { const x = (n * 12 + i + 4) * 36000; e.eph_warp(game, x, 3000, x * 0.6, 0, 0, 0); for (let k = 0; k < 6; k++) b.step(1 / 60); }
      for (let i = 0; i < 7; i++) { e.eph_start(game, i); for (let k = 0; k < 6; k++) b.step(1 / 60); }
      e.eph_start(game, -1);
      e.eph_warp(game, 14000, 9000, 9000, 0, 0, 0);
      for (let k = 0; k < 30; k++) b.step(1 / 60);
      return { ...window.__held };
    };
    const first = round(0);
    round(1);
    return [first, round(2)];
  });
  const more = Object.keys(before).filter((k) => after[k] > before[k] + 40);
  check('jumps and landings leave nothing on the GPU', !more.length, Object.keys(before).map((k) => `${k} ${before[k]} then ${after[k]}`).join(', '));
  await page.close();
}
async function waysDown() {
  const page = await open({ size: [1120, 630], ready: settled }), said = [];
  for (const kind of WORLDS.keys()) {
    const { worst, swap } = await descend(page, kind);
    said.push([!!swap && worst.jump > 0 && swap.jump <= SWITCH && worst.jump <= JUMP, `${(swap?.jump ?? -1).toFixed(1)} and ${worst.jump.toFixed(1)}`]);
  }
  check('no world jumps on the way down', said.every(([ok]) => ok), `at the switch and at worst: ${said.map((s) => s[1]).join(', ')}`);
  await page.close();
}
/** The sharpness of the picture on machines that are not here. */
function sharpness() {
  /** Every level it goes through in five minutes, and when. `full` is ms for all the pixels, `cap` ms the screen or the page holds a frame for;
   *  one frame in five is dropped at more pixels to a point than `judders`. */
  const run = ({ full, cap = 0, judders = 9, knows }) => {
    const p = createPace(), steps = [];
    let frames = 0, dropped = 0;
    p.fit(1, 1280, 720);
    for (let t = 0, i = 0; t < 300; i++) {
      const l = p.level, need = full * l.ratio ** 1.9 * (0.96 + 0.08 * ((i * 0.618) % 1)), beat = (Math.ceil(Math.max(need, cap) / 16.667 - 0.02) + (l.ratio > judders && i % 5 === 0)) * 16.667;
      t += beat / 1000;
      if (t > 60) (frames++, dropped += beat > cap * 1.2 + 20);
      // a full GPU has two frames in hand, and says so
      if (p.frame(beat, knows ? (need > beat * 0.8 ? beat * 2 : need) : null, t)) steps.push(t);
    }
    return { steps, level: p.level, dropped: dropped / frames };
  };
  const out = [true, false].map((knows) => ({ fast: run({ full: 6, knows }), held: run({ full: 6, cap: 33, knows }), slow: run({ full: 22, knows }), judders: run({ full: 14, judders: 0.8, knows }), hiccups: run({ full: 14, judders: 0, knows }) }));
  check('a fast machine keeps every pixel, and so does one held to 30 frames', out.every(({ fast, held }) => fast.level.ratio === 1 && held.level.ratio === 1));
  check('a slow one finds its sharpness and keeps it', out.every(({ slow }) => slow.level.ratio < 1 && slow.level.ratio > 0.7 && slow.steps.filter((t) => t > 60).length <= 6), out.map(({ slow }) => `${slow.steps.length} steps, then ${slow.level.ratio.toFixed(2)}`).join('; '));
  check('one that drops a frame in five gives up pixels until it does not', out.every(({ judders }) => judders.level.ratio <= 0.8 && judders.dropped < 0.03), out.map(({ judders }) => `${judders.steps.length} steps, then ${judders.level.ratio.toFixed(2)} with ${(judders.dropped * 100).toFixed(1)}% dropped`).join('; '));
  check('and one that drops them at any sharpness keeps its pixels', out.every(({ hiccups }) => hiccups.level.ratio > 0.8 && hiccups.steps.length <= 6), out.map(({ hiccups }) => `${hiccups.steps.length} steps, then ${hiccups.level.ratio.toFixed(2)}`).join('; '));
  /** Ten seconds on time, though the GPU says 21 ms, then what `beats` says, and half a minute on time. */
  const meets = (beats) => {
    const p = createPace(), all = [...Array(600).fill(16.7), ...beats, ...Array(1800).fill(16.7)], levels = [];
    p.fit(2, 1470, 830);
    const top = p.level.ratio;
    all.forEach((beat, i) => { p.frame(beat, 21 * (p.level.ratio / top) ** 1.8 + (i % 3) * 0.1, i / 60); levels.push(p.level.ratio / top); });
    return levels.slice(600);
  };
  const judder = meets(Array.from({ length: 60 }, (_, i) => (i % 3 ? 16.7 : 33.3))), acts = judder.findIndex((l) => l < 1), hitches = meets([33.3, 16.7, 16.7, 16.7, 33.3, 16.7, 16.7, 16.7, 33.3]);
  check('a dearer view is met within a few frames', acts > 0 && acts < 15, `after ${acts}`);
  check('and three hitches cost no more than a few seconds of sharpness', hitches.lastIndexOf(hitches.findLast((l) => l < 1)) < 300 && hitches.at(-1) === 1, `${hitches.filter((l) => l < 1).length} frames`);
}
/** Two pages of one browser: neither undoes what the other has found, kept or given up. */
async function twoPages() {
  const one = await open(), other = await one.context().newPage(), flights = async () => (await stored(one)).filter((k) => k.includes('.flight.')).length;
  other.on('pageerror', (error) => check(`no page error: ${error}`, false));
  await other.goto(`${url}?seed=20261127`);
  await drawn(other);
  // one starts and is paused; the other, open all the while, offers to go on with it
  await one.bringToFront();
  await one.click('#play');
  await one.waitForTimeout(700);
  await one.keyboard.press('Escape');
  await one.waitForSelector('#pause[open]');
  await other.bringToFront();
  const offered = await other.waitForSelector('#afresh:not([hidden])', { timeout: 5000 }).then(() => true, () => false);
  check('two pages: a flight that is left in one is offered in the other', offered && (await text(other, 'play')) === 'Continue');
  // begun anew there, the first has no flight any more, and does not take away the new one
  await other.click('#afresh');
  await other.waitForTimeout(500);
  await other.keyboard.press('Escape');
  const ended = await one.waitForFunction(() => document.getElementById('page').dataset.phase === 'title' && !document.querySelector('dialog[open]'), null, { timeout: 5000 }).then(() => true, () => false);
  await one.evaluate(() => { dispatchEvent(new Event('pagehide')); });
  check('two pages: one that starts over ends the flight in the other, and has its own', ended && (await flights()) === 1 && (await phase(other)) === 'flight');
  // what is found in one is not lost when the other writes its own
  await other.evaluate(() => localStorage.setItem('ephemeris.places', `01${'0'.repeat(47)}`));
  await one.waitForTimeout(200);
  await one.bringToFront();
  await one.click('#afresh');
  await above(one, 0);
  await one.evaluate(() => { const b = window.__EPHEMERIS_BLOOD, p = b.module.take(192); b.exports.eph_place(b.game, 0, 0, p, 24); const [x, y, z] = b.module.f64(p, 3); b.exports.eph_warp(b.game, x, y, z, 0, 0, 0); });
  await one.waitForFunction(() => localStorage.getItem('ephemeris.places').startsWith('11'), null, { timeout: 5000 }).catch(() => {});
  const places = await one.evaluate(() => localStorage.getItem('ephemeris.places'));
  check('two pages: what one has found the other knows and keeps', places.startsWith('11') && places.length === 49, places);
  await one.context().close();
}
async function landing() {
  const page = await open();
  await page.click('#play');
  await above(page, 6);
  await page.waitForTimeout(5000);
  const { frames, cost } = await page.evaluate(async () => {
    // (the pictures that were drawn: a step without one is a stutter)
    const b = window.__EPHEMERIS_BLOOD, r = b.renderer, render = r.render;
    let frames = 0;
    r.render = (...all) => { frames++; return render(...all); };
    await new Promise((r) => setTimeout(r, 3000));
    r.render = render;
    return { frames, cost: [...b.cost].sort((x, y) => x - y) };
  });
  check('a landing keeps up with the screen', frames >= 150, `${(frames / 3).toFixed(0)} fps, module ${cost[cost.length >> 1].toFixed(2)} ms a frame, worst ${cost.at(-1).toFixed(1)}`);
}
const PARTS = {
  sharpness, flying: () => Promise.all([controls(), phone()]),
  desk: () => leaving('desk', {}, false), hand: () => leaving('hand', HAND, true), otherFlights, twoPages,
  lostAndDragged, intoTheSun, lostEarly, loadingScreen, cannotStart, leftovers, waysDown,
  // alone, so nothing else shares the GPU
  landing,
};
for (const name of only ?? []) if (!PARTS[name]) throw new Error(`no part ${name}: ${Object.keys(PARTS)}`);
for (const name in PARTS) if (!only || only.includes(name)) await PARTS[name]();
await browser.close();
finish();
