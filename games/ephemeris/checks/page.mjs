// The page in a real browser: controls, pause, the end of a loop, the saved
// log, a phone, a picture lost and found, a window dragged, what the GPU is left
// holding, and the way down to every world. Each check has a page of its own.
//   node checks/page.mjs [URL] [OUT_DIR]   (starts a server of its own without a URL)
//   ONLY=desk,twoPages node checks/page.mjs      only these parts: the names at the end of this file
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from '../tools/browser.mjs';
import { JUMP, SWITCH, descend } from '../tools/handover.mjs';
import { turn } from '../tools/turn.mjs';
import { createPace } from '../web/pace.js';
import { Game } from './core.mjs';
import { fly } from './pilot.mjs';
const [given, out = '/tmp/ephemeris-look'] = process.argv.slice(2);
const server = given ? null : spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = given || (await new Promise((resolve) => server.stdout.once('data', (d) => resolve(String(d).trim()))));
mkdirSync(out, { recursive: true });
const only = process.env.ONLY?.split(',');
await turn(!only || only.includes('landing') ? 2 : 1); // that one times frames
const browser = await launch();
const results = [];
// (said at once: a check that hangs is found by what it said last)
const check = (what, ok, note = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${note ? `  (${note})` : ''}`); };
async function open(options = {}, seed = '20261127') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage();
  page.on('pageerror', (error) => check(`no page error: ${error}`, false));
  page.on('console', (m) => { if (m.type() === 'error') check(`no console error: ${m.text()}`, false); });
  await page.goto(`${url}?seed=${seed}`);
  await page.waitForSelector('.eph-page[data-drawn=true]');
  // a flight waits for every shader: here that is over before anything is timed
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 60000, polling: 50 });
  return page;
}
const text = (page, id) => page.textContent(`#${id}`);

async function controls() {
  const page = await open();
  await page.click('#begin');
  check('a loop starts with its radar on', (await page.getAttribute('#radar', 'aria-pressed')) === 'true');
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  check('radar answers a key pressed right after the start', (await page.getAttribute('#radar', 'aria-pressed')) === 'false');
  await page.keyboard.down('Space');
  await page.waitForTimeout(900);
  const fast = parseInt(await text(page, 'speed'), 10);
  await page.keyboard.press('KeyL');
  const before = await text(page, 'clock');
  await page.waitForTimeout(1300);
  check('the journal stops the clock', (await text(page, 'clock')) === before && (await page.isVisible('#book')), before);
  await page.keyboard.up('Space');
  await page.click('#resume');
  await page.waitForTimeout(2200);
  const slow = parseInt(await text(page, 'speed'), 10);
  // (a burn builds up: it takes ten seconds to be at its fastest)
  check('Space burns, and lets go', fast > 180 && slow < 130, `${fast} then ${slow} km/s`);
  await page.keyboard.press('KeyH');
  const seconds = async () => { const [m, s] = (await text(page, 'clock')).split(':'); return m * 60 + +s; };
  const from = await seconds();
  await page.waitForTimeout(1800);
  check('H holds still, and the clock runs on', from - (await seconds()) > 5 && (await text(page, 'speed')) === 'WAITING', `${from - (await seconds())} s went by`);
  await page.keyboard.press('Escape');
  const paused = await text(page, 'clock');
  await page.waitForTimeout(1200);
  check('Escape stops the clock, and again starts it', (await page.isVisible('#pause')) && (await text(page, 'clock')) === paused, paused);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1200);
  const phase = () => page.getAttribute('#page', 'data-phase');
  check('and the loop goes on', !(await page.isVisible('#pause')) && (await phase()) === 'survey' && (await text(page, 'clock')) !== paused);
  // full down with the mouse is where the speed is written: it still steers, and still burns
  await page.mouse.move(640, 655);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const [, down, burns] = await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD, v = b.input.read(); return [v[0], v[1], v[7]]; });
  await page.mouse.up();
  check('a mouse on the readout still flies the ship', down < -0.7 && burns === 1 && (await text(page, 'speed')) !== 'WAITING', `stick ${down.toFixed(2)}`);
  await page.keyboard.press('Escape');
  await page.click('#leave');
  await page.waitForTimeout(200);
  check('leaving a loop goes back to the title', (await phase()) === 'title');
  // the end of a loop stands until somebody means to go on
  await page.click('#begin');
  // (four minutes go by without a picture: to draw 14,000 of them takes the GPU another two)
  await page.evaluate(() => {
    const { exports: e, game, collect, step } = window.__EPHEMERIS_BLOOD, hands = e.blood_alloc(64, 16) >>> 0, state = e.blood_alloc(768, 16) >>> 0;
    for (let i = 0; i < 245 * 60; i++) {
      new Float64Array(e.memory.buffer, hands, 8).fill(0);
      e.eph_frame(game, 1 / 60, innerWidth, innerHeight, hands, 8, state, 96);
      if (i % 20 === 0) collect();
      if (new Float64Array(e.memory.buffer, state, 1)[0] !== 1) break;
    }
    step(0);
  });
  for (let i = 0; i < 12; i++) { await page.keyboard.press('KeyD'); await page.waitForTimeout(280); }
  const stands = await phase();
  await page.keyboard.press('Space');
  await page.waitForTimeout(200);
  check('a steering key does not skip the end of a loop; Space does', stands === 'closed' && (await phase()) === 'survey', stands);
}
async function wholeLoop() {
  // the pilot's own flight of the day, stick and burn, played back here
  const day = '20270101', game = new Game(day);
  game.frame(1 / 60, 0, 0, false);
  const flight = fly(game).inputs;
  const page = await open({}, day);
  await page.click('#begin');
  await page.evaluate((frames) => {
    // the recorded flight, without waiting for the clock
    const { exports: e, game, stop, collect, step } = window.__EPHEMERIS_BLOOD;
    stop();
    e.eph_start(game, 1, -1);
    e.eph_act(game, 0);
    e.eph_forget(game);
    e.eph_start(game, 0, -1);
    const hands = e.blood_alloc(64, 16) >>> 0, state = e.blood_alloc(512, 16) >>> 0;
    frames.forEach(([x, y, burn, act], i) => {
      if (act) e.eph_act(game, act);
      new Float64Array(e.memory.buffer, hands, 8).set([x, y, 0, 0, 0, 0, 0, burn]);
      e.eph_frame(game, 1 / 60, 1280, 720, hands, 8, state, 64);
      if (i % 20 === 0) collect();
    });
    step(1 / 60);
  }, flight);
  check('the pilot charts the system', (await text(page, 'title')) === 'System charted', await text(page, 'blurb'));
  await page.screenshot({ path: `${out}/page-charted.png` });
  const log = await page.evaluate((d) => localStorage.getItem(`ephemeris.log.${d}`), day);
  check('the log is saved', JSON.parse(log).logged.length === 5 && JSON.parse(log).best === 1, log);
  const run = await page.evaluate(() => { const { exports: e, game } = window.__EPHEMERIS_BLOOD; e.eph_start(game, 0, -1); return JSON.parse(window.__EPHEMERIS_BLOOD.text(3)).logged.length; });
  check('a charted day keeps its log when it is flown again', run === 5);
  await page.reload();
  await page.waitForSelector('.eph-page[data-drawn=true]');
  check('and read back after a reload', (await text(page, 'guide')).endsWith('5/5') && (await text(page, 'begin')) === 'One-loop run');
  await page.click('#guide');
  check('the journal lists what each find told', (await page.locator('#bookbody article').count()) === 5);
}
async function phone() {
  const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.screenshot({ path: `${out}/page-phone-title.png` });
  await page.tap('#begin');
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
}
/** A flight that is left waits: paused, left and kept, the page closed on it, given up, of another day. */
async function leaving(name, options, touch) {
  const press = (page, id) => (touch ? page.tap(`#${id}`) : page.click(`#${id}`)), phase = (page) => page.getAttribute('#page', 'data-phase');
  const page = await open(options), at = () => page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD, e = b.exports, p = e.blood_alloc(768, 16) >>> 0; e.eph_debug(b.game, p, 96); const d = [...new Float64Array(e.memory.buffer, p, 96)]; e.blood_free(p, 768); return { p: d.slice(0, 3), left: d[12], speed: d[11] }; });
  const kept = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('.flight.')).sort().join());
  check(`${name}: nothing to go on with at first`, !(await page.isVisible('#again')) && (await kept()) === '');
  await press(page, 'begin');
  // some way into the loop, over a world
  await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; for (let i = 0; i < 1500; i++) { b.step(1 / 60); if (i === 900) { const w = JSON.parse(b.text(4)).find((p) => p.name.startsWith('TAUALK')); b.exports.eph_warp(b.game, w.x + w.radius * 1.02, w.y, w.z + 40, w.x + w.radius, w.y + 200, w.z + 200); } } });
  await page.waitForTimeout(400);
  await press(page, 'menuback');
  await page.waitForTimeout(150);
  const before = await at(), said = await text(page, 'pausetext');
  await page.screenshot({ path: `${out}/page-${name}-pause.png` });
  check(`${name}: the pause says that the flight is kept, and offers to leave it and to give it up`, /kept/.test(said) && /^Save/.test(await text(page, 'leave')) && (await page.isVisible('#giveup')), said);
  await press(page, 'leave');
  await page.waitForTimeout(250);
  const blurb = await text(page, 'blurb'), first = await page.evaluate(() => [...document.querySelectorAll('.eph-launch .eph-actions button')].find((b) => b.offsetWidth).id);
  await page.screenshot({ path: `${out}/page-${name}-again.png` });
  check(`${name}: the title offers it first, and says where it is and how much is left`, (await phase(page)) === 'title' && first === 'again' && /Loop 1 waits \w+ Storm Anchorage/.test(blurb) && /3:3\d until dark/.test(blurb), blurb);
  // the page is closed, and opened again
  await page.reload();
  await page.waitForSelector('.eph-page[data-drawn=true]');
  await press(page, 'again');
  // a hand that comes too soon, while it is still being made ready, does not start it
  const hasty = await page.evaluate(() => document.getElementById('loading').dataset.open === 'true');
  if (hasty && !touch) await page.keyboard.press('KeyD', { delay: 60 });
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false', null, { timeout: 90000, polling: 50 });
  await page.waitForTimeout(900);
  const back = await at();
  await page.screenshot({ path: `${out}/page-${name}-poised.png` });
  check(`${name}: it comes back where it was, and holds still until a hand is on it`, (await phase(page)) === 'survey' && (await page.isVisible('#poise')) && back.left === before.left && back.p.every((v, i) => v === before.p[i]) && back.speed === before.speed, `${back.left.toFixed(2)} s left, ${back.speed.toFixed(1)} km/s`);
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 500, id: 3 }] });
    await page.waitForTimeout(700);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(700, 300);
    await page.waitForTimeout(200);
    check(`${name}: a mouse may look round first`, (await at()).left === before.left);
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyD');
  }
  const on = await at();
  check(`${name}: and then it goes on`, !(await page.isVisible('#poise')) && on.left < before.left && on.left > before.left - 3, `${(before.left - on.left).toFixed(2)} s gone`);
  // gone without a word, in the middle of it: no more than some seconds are lost
  await page.waitForTimeout(300);
  await page.goto('about:blank');
  await page.goto(`${url}?seed=20261127`);
  await page.waitForSelector('.eph-page[data-drawn=true]');
  await press(page, 'again');
  await page.waitForTimeout(200);
  const lost = (await at()).left - on.left;
  check(`${name}: a page that is closed in flight keeps it as well`, Math.abs(lost) < 1.5, `${lost.toFixed(2)} s apart`);
  // given up on purpose
  await press(page, 'menuback');
  await press(page, 'giveup');
  await page.waitForTimeout(250);
  check(`${name}: a loop that is given up is gone`, (await phase(page)) === 'title' && !(await page.isVisible('#again')) && !(await kept()).includes('loop'));
  if (touch) return page.close();
  // a loop that ends leaves none, and a drift does not take the place of a loop
  await page.click('#begin');
  await page.keyboard.press('Escape');
  await page.click('#leave');
  await page.waitForTimeout(200);
  await page.click('#free');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.click('#leave');
  await page.waitForTimeout(200);
  check(`${name}: a drift does not take the place of a loop, nor the loop its`, (await kept()).split(',').length === 2 && /Loop 2 waits/.test(await text(page, 'blurb')) && (await text(page, 'free')) === 'Back to drift', await kept());
  await page.click('#again');
  await page.keyboard.press('KeyD');
  // (four minutes go by without a picture: to draw 14,000 of them takes the GPU another two)
  await page.evaluate(() => {
    const { exports: e, game, collect, step } = window.__EPHEMERIS_BLOOD, hands = e.blood_alloc(64, 16) >>> 0, state = e.blood_alloc(768, 16) >>> 0;
    for (let i = 0; i < 245 * 60; i++) {
      new Float64Array(e.memory.buffer, hands, 8).fill(0);
      e.eph_frame(game, 1 / 60, innerWidth, innerHeight, hands, 8, state, 96);
      if (i % 20 === 0) collect();
      if (new Float64Array(e.memory.buffer, state, 1)[0] !== 1) break;
    }
    step(0);
  });
  check(`${name}: a loop that has ended leaves none`, (await phase(page)) === 'closed' && !(await kept()).includes('loop'), await kept());
  // another day's; and one that is damaged, or from another version
  const other = await page.context().newPage();
  await other.goto(`${url}?seed=20261126`);
  await other.waitForSelector('.eph-page[data-drawn=true]');
  await other.evaluate(() => localStorage.removeItem('ephemeris.flight.20261127.drift'));
  await other.click('#begin');
  await other.waitForTimeout(500);
  await other.goto(`${url}?seed=20261127`);
  await other.waitForSelector('.eph-page[data-drawn=true]');
  const where = await text(other, 'blurb');
  await other.click('#again');
  await other.waitForFunction(() => location.search.includes('20261126') && document.querySelector('#poise') && !document.querySelector('#poise').hidden, null, { timeout: 15000 });
  check(`${name}: a flight of another day is gone on with in its own system`, /in the system of 2026.11.26/.test(where) && !(await other.evaluate(() => location.search)).includes('go='), where);
  await other.evaluate(() => { window.__EPHEMERIS_BLOOD.stop(); });
  const hurt = await other.evaluate(() => { const k = 'ephemeris.flight.20261126.loop', it = JSON.parse(localStorage.getItem(k)); it.state = `${it.state.slice(0, 400)}AAAA${it.state.slice(404)}`; return JSON.stringify(it); });
  const last = await page.context().newPage();
  await last.addInitScript((it) => { localStorage.setItem('ephemeris.flight.20261126.loop', it); localStorage.setItem('ephemeris.flight.20261126.drift', '{"junk":'); }, hurt);
  last.on('pageerror', (error) => check(`no page error: ${error}`, false));
  await last.goto(`${url}?seed=20261126`);
  await last.waitForSelector('.eph-page[data-drawn=true]');
  check(`${name}: a damaged one is let go of, and nothing breaks`, !(await last.isVisible('#again')) && (await phase(last)) === 'title');
  await Promise.all([page.close(), other.close(), last.close()]);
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
  await page.click('#explore');
  await page.click('section[data-world="1"] button');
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
  await page.keyboard.press('KeyL');
  await page.setViewportSize({ width: 1100, height: 640 });
  await page.waitForTimeout(400);
  const [behind, wide, sharp] = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const b = window.__EPHEMERIS_BLOOD; b.step(0); done([window.__bright(), document.getElementById('view').width, b.pace.level.ratio]); })));
  check('nor does the world behind an open book', behind > 20 && wide === Math.round(1100 * sharp), `${behind.toFixed(0)} of 255, ${wide} pixels for 1100`);
  await page.keyboard.press('KeyL');
  const at = () => page.evaluate(() => ({ frames: window.__EPHEMERIS_BLOOD.stats().frames, says: document.getElementById('trouble').hidden ? '' : document.getElementById('trouble').textContent }));
  await page.evaluate(() => { window.__gone = window.__EPHEMERIS_BLOOD.renderer.gl.getExtension('WEBGL_lose_context'); window.__gone.loseContext(); });
  await page.waitForTimeout(300);
  const [first, later] = [await at(), (await page.waitForTimeout(600), await at())];
  check('a lost picture stops the clock, and says so', first.frames === later.frames && later.says.length > 0, later.says);
  await page.evaluate(() => window.__gone.restoreContext());
  await page.waitForTimeout(150);
  const says = await page.evaluate(() => document.getElementById('loading').dataset.open === 'true' || window.__EPHEMERIS_BLOOD.renderer.has());
  // every shader is made again, and how long that takes is the machine's affair
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false' && window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 40000, polling: 50 });
  await page.waitForTimeout(100);
  const back = { ...(await at()), bright: await page.evaluate(() => { window.__EPHEMERIS_BLOOD.step(0); return window.__bright(); }) };
  check('and comes back where it was', says && back.frames > later.frames && !back.says && back.bright > 20, `${back.bright.toFixed(0)} of 255`);
  await page.close();
}
/** The screen before the game says how far it is, gives way to the title, and comes
 *  back for whoever is quicker than the shaders: not a second of the loop is lost to it. */
async function loadingScreen() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  // shaders of its own, which no machine has kept from last time
  await page.addInitScript((salt) => {
    const gl = WebGL2RenderingContext.prototype, was = gl.shaderSource;
    let n = 0;
    gl.shaderSource = function (shader, text) {
      const out = /gl_Position/.test(text) ? 'gl_Position.x' : `${/\bout (?:highp |mediump )?vec4 (\w+)/.exec(text)?.[1]}.r`, end = text.lastIndexOf('}');
      return was.call(this, shader, out.startsWith('undefined') ? text : `${text.slice(0, end)}${out} += ${(salt + n++ * 1e-3).toExponential(6)} * 1e-20;}`);
    };
    window.__said = [];
    const look = () => { const l = document.getElementById('loading'); if (l) window.__said.push([l.dataset.open === 'true', Number(l.getAttribute('aria-valuenow'))]); setTimeout(look, 20); };
    look();
  }, 1 + (Date.now() % 1e6) / 1e3);
  await page.goto(`${url}?seed=20261127`);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/page-loading.png` });
  await page.waitForSelector('.eph-page[data-drawn=true]', { timeout: 60000 });
  // and it does not come back over the title, whatever drifts into view there
  await page.waitForTimeout(1500);
  const looks = await page.evaluate(() => window.__said.splice(0)), shut = looks.findIndex(([open]) => !open), first = looks.slice(0, shut).map(([, share]) => share);
  check('once the title is there it stays', shut > 0 && looks.slice(shut).every(([open]) => !open), `${looks.length - shut} looks after`);
  check('the loading screen fills and never goes back', first.length > 5 && first.every((v, i) => !i || v >= first[i - 1]) && first.at(-1) > 60, `${first.length} looks, last ${first.at(-1)}%`);
  await page.click('#begin');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/page-loading-flight.png` });
  const waits = await page.evaluate(() => ({ open: document.getElementById('loading').dataset.open === 'true', made: window.__EPHEMERIS_BLOOD.renderer.made }));
  await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false', null, { timeout: 60000, polling: 20 });
  const [clock, made] = await page.evaluate(() => [document.getElementById('clock').textContent, window.__EPHEMERIS_BLOOD.renderer.made]);
  check('and a loop begun early waits for the rest, with its clock', waits.open && waits.made < 1 && made === 1 && /^(4:00|3:59)$/.test(clock), `begun at ${(waits.made * 100).toFixed(0)}%, ${clock} on the clock`);
  await page.close();
}
/** The picture is taken away while the shaders are still being made: a lost context
 *  answers no to everything, and no shader is broken for that. */
async function lostEarly() {
  const said = [];
  for (const after of [0, 60, 250]) {
    const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    page.on('pageerror', (e) => said.push(String(e).slice(0, 90)));
    page.on('console', (m) => { if (m.type() === 'error') said.push(m.text().slice(0, 90)); });
    await page.goto(`${url}?seed=20261127`);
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
  for (const break_ of [
    (page) => page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind === 'webgl2' ? null : get.call(this, kind, ...rest); }; }),
    (page) => page.route('**/ephemeris.wasm', (route) => route.abort()),
    (page) => page.addInitScript(() => { const gl = WebGL2RenderingContext.prototype, get = gl.getProgramParameter; gl.getProgramParameter = function (program, what) { return what === this.LINK_STATUS ? false : get.call(this, program, what); }; }),
  ]) {
    const page = await (await browser.newContext({ viewport: { width: 1000, height: 560 } })).newPage();
    await break_(page);
    await page.goto(`${url}?seed=20261127`);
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
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype, held = (window.__held = {});
    for (const what of ['Buffer', 'VertexArray', 'Texture', 'Framebuffer', 'Query']) {
      held[what] = 0;
      const make = gl[`create${what}`], drop = gl[`delete${what}`];
      gl[`create${what}`] = function () { held[what]++; return make.call(this); };
      gl[`delete${what}`] = function (x) { if (x) held[what]--; return drop.call(this, x); };
    }
  });
  await page.goto(`${url}?seed=20261127`);
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
  const [before, after] = await page.evaluate(() => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
    b.stop();
    const round = (n) => {
      for (let i = 0; i < 12; i++) { const x = (n * 12 + i + 4) * 36000; e.eph_warp(game, x, 3000, x * 0.6, 0, 0, 0); for (let k = 0; k < 6; k++) b.step(1 / 60); }
      for (let i = 0; i < 7; i++) { e.eph_start(game, 1, i); for (let k = 0; k < 6; k++) b.step(1 / 60); }
      e.eph_start(game, 1, -1);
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
  const page = await open({ viewport: { width: 1120, height: 630 } });
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
  const said = [];
  for (let kind = 0; kind < 7; kind++) {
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
  const one = await open(), other = await one.context().newPage();
  other.on('pageerror', (error) => check(`no page error: ${error}`, false));
  const stored = () => one.evaluate(() => ({ log: JSON.parse(localStorage.getItem('ephemeris.log.20261127') ?? 'null'), flights: Object.keys(localStorage).filter((k) => k.includes('.flight.')).length, places: localStorage.getItem('ephemeris.places') }));
  await other.goto(`${url}?seed=20261127`);
  await other.waitForSelector('.eph-page[data-drawn=true]');
  // one starts a loop and is paused; the other, open all the while, offers to go on with it
  await one.bringToFront();
  await one.click('#begin');
  await one.waitForTimeout(700);
  await one.keyboard.press('Escape');
  await one.waitForSelector('#pause[open]');
  await other.bringToFront();
  const offered = await other.waitForSelector('#again:not([hidden])', { timeout: 5000 }).then(() => true, () => false);
  check('two pages: a flight that is left in one is offered in the other', offered, await text(other, 'blurb'));
  // given up there, it does not come back when the first is closed
  await other.evaluate(() => { document.getElementById('begin').click(); });
  await other.waitForTimeout(500);
  await other.keyboard.press('Escape');
  await other.click('#giveup');
  await other.waitForTimeout(200);
  await one.evaluate(() => { dispatchEvent(new Event('pagehide')); });
  check('two pages: one that is given up stays gone when the other is closed', (await stored()).flights === 0);
  // what is found in one is not lost when the other writes its own
  await other.evaluate(() => { localStorage.setItem('ephemeris.log.20261127', '{"logged":["relay"],"loops":2,"best":0,"time":0}'); localStorage.setItem('ephemeris.places', `01${'0'.repeat(47)}`); });
  await one.evaluate(() => { document.getElementById('giveup').click(); });
  await one.waitForTimeout(300);
  await one.click('#begin');
  await one.waitForTimeout(600);
  const { log, places } = await stored();
  check('two pages: what one has found the other knows and keeps', log.logged.join() === 'relay' && log.loops === 3 && places[1] === '1', JSON.stringify(log));
  await one.context().close();
}
async function landing() {
  const page = await open();
  await page.click('#explore');
  await page.click('section[data-world="6"] button');
  await page.waitForTimeout(5000);
  const { frames, cost } = await page.evaluate(async () => {
    const b = window.__EPHEMERIS_BLOOD, from = b.stats().frames;
    await new Promise((r) => setTimeout(r, 3000));
    return { frames: b.stats().frames - from, cost: [...b.cost].sort((x, y) => x - y) };
  });
  check('a landing keeps up with the screen', frames >= 150, `${(frames / 3).toFixed(0)} fps, module ${cost[cost.length >> 1].toFixed(2)} ms a frame, worst ${cost.at(-1).toFixed(1)}`);
}
const HAND = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const PARTS = {
  sharpness, flying: () => Promise.all([controls(), wholeLoop(), phone()]),
  desk: () => leaving('desk', {}, false), hand: () => leaving('hand', HAND, true), twoPages,
  lostAndDragged, lostEarly, loadingScreen, cannotStart, leftovers, waysDown,
  // alone, so nothing else shares the GPU
  landing,
};
for (const name of only ?? []) if (!PARTS[name]) throw new Error(`no part ${name}: ${Object.keys(PARTS)}`);
for (const name in PARTS) if (!only || only.includes(name)) await PARTS[name]();
await browser.close();
server?.kill();
process.exit(results.every(Boolean) ? 0 : 1);
