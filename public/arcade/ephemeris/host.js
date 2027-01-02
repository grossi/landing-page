// The page round the Blood game: loads the module, feeds it input, draws and writes
// what it returns, and keeps the places found. No rule of the game is here. hud.js has
// the speed, menu.js the screens, flights.js what was left.
import { createFlights } from './flights.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createKits } from './kits.js';
import { counted, createLoading } from './loading.js';
import { createMenu } from './menu.js';
import { openModule } from './module.js';
import { createPace } from './pace.js';
import { createRenderer } from './gl.js';
import { createShelf } from './shelf.js';
import { createSkins } from './skins.js';
import { createSound } from './sound.js';
import { read, sceneOf } from './state.js';
import { store } from './store.js';

const $ = (id) => document.getElementById(id);
const page = $('page');
const tellTrouble = (text) => { $('trouble').textContent = text; $('trouble').hidden = false; };
const fail = (error) => {
  console.error(error);
  tellTrouble(/WebGL/.test(error) ? 'This game needs WebGL 2. Enable hardware acceleration and reload.' : `The game stopped: ${error.message ?? error}`);
};
/** Says why there is no game, and goes no further: nothing below this can do without. */
const give = (error) => { fail(error); return new Promise(() => {}); };
const loading = createLoading();
/** Of the first wait, what the module is and what the shaders are; and about how many bytes it has. */
const MODULE = 0.15, BYTES = 3.6e6; // (a test holds it to the module: tests/arcade/ephemeris.test.ts)

// ---- the module ----
const fetched = await WebAssembly.instantiateStreaming(fetch(new URL('./ephemeris.wasm', import.meta.url)).then((r) => (r.ok ? counted(r, BYTES, (share) => loading.tell(share * MODULE, null)) : r)), {}).catch(give);
const module = openModule(fetched.instance.exports), { e } = module;

// ---- the day ----
const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
const params = new URLSearchParams(location.search), asked = params.get('seed') ?? '';
const day = asked.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24) || today;
/** What this page was opened for by the game itself; and whether that is a flight in the system of another day. */
const sent = params.get('go'), visiting = sent === 'on' && day !== today;
const PLACES = 'ephemeris.places', stored = () => store.get(PLACES) ?? '';
const game = module.open(module.seedOf(day), stored());

// ---- drawing ----
const world = $('world'), canvas = $('view');
let renderer;
function openRenderer(kept) {
  renderer = createRenderer(canvas, kept, matchMedia('(pointer: coarse)').matches);
  const p = module.take(65536 * 8);
  e.eph_noise(0x17ea, p, 65536);
  renderer.noise(module.f64(p, 65536));
  e.blood_free(p, 65536 * 8);
}
try { openRenderer(); } catch (error) { await give(error); }

// A canvas is wiped when its size is set, so that is left to the next frame,
// which draws it again before anyone sees it.
const pace = createPace();
let ratio = 1, density = 0, sized = false, waited = 0;
/** Whether a new size has to wait: a canvas is given one only when every picture on its
 *  way is done, and with several of them the page would stand still for that. */
const full = () => !sized && renderer.queued() > 1 && ++waited < 6;
function resize() {
  sized = true;
  waited = 0;
  density = devicePixelRatio;
  pace.fit(density || 1, world.clientWidth, world.clientHeight);
  ratio = pace.level.ratio;
  canvas.width = Math.max(1, Math.round(world.clientWidth * ratio));
  canvas.height = Math.max(1, Math.round(world.clientHeight * ratio));
}
new ResizeObserver(() => { sized = false; }).observe(world);
resize();

/** True while the GPU has taken the picture away, and once it had: see the end of this file. */
let lost = false, again = false;
/** True while the picture needs shaders that are not ready, or a flight is about to
 *  begin and some are still to come that would hold a picture up if they were made in
 *  flight. Time stands still meanwhile, and the page itself never waits. */
let held = false, heldAt = 0, needed = 0, ready = false;
/** How black it is at the end of a flight and the beginning of the next, 0 to 1. */
let dark = 0;
/** The world a flight that was left goes on at, or -1: that one is to be there whole. */
let from = -1;
/** The longest a flight waits for what it does not need yet, ms. */
const PATIENCE = 25000;
/** Whether the picture can be drawn, `missing` being how many shaders it lacks; and shows what it waits for. */
function look(missing) {
  const now = performance.now(), rest = flying() && !ready && !warmed && !stopped;
  if (!ready) ready = warmed || renderer.fit(from) || (flying() && !missing && held && now - heldAt > PATIENCE);
  // (the title, once it is there, does without what drifts into view before it is made)
  hold((missing > 0 && (flying() || !drawn || again)) || (rest && !ready));
  if (!held) { needed = 0; again = false; return loading.hide(); }
  // a moment of it is over before it is seen; a flight that has to wait is not shown first
  if (!loading.open && now - heldAt < 250 && !(rest && renderer.fitness < 0.95)) return;
  // (behind the black nobody sees it wait, and it comes up when the picture is there)
  if (dark === 1 && now - heldAt < 4000) return;
  loading.show();
  needed = Math.max(needed, missing);
  const parts = [0, 1, 2, 3, 4, 5, 6].map((world) => renderer.madeOf(world, rest)), share = rest ? renderer.fitness : 1 - missing / needed;
  loading.tell(drawn ? share : MODULE + (1 - MODULE) * share, parts);
}
function hold(on) {
  if (on === held) return;
  held = on;
  heldAt = performance.now();
}

const collect = () => module.collect(game, { mesh: renderer.upload, tile: renderer.tile, seam: renderer.stitch });
/** The planets in range as of the last frame, the largest on screen first. */
let inRange = [];
const planets = () => inRange;

// ---- the page's own state ----
let phase = '', over = -1, poised = false, touch = matchMedia('(pointer: coarse)').matches;
const flying = () => phase === 'flight';
const skins = createSkins({ module: fetched.module, failed: () => tellTrouble('Some of what stands on the worlds could not be made. Reload the page to see it.'), planets, renderer: () => renderer, small: matchMedia('(pointer: coarse)').matches, flying });
const kits = createKits({ ask: skins.kit, renderer: () => renderer });
const sound = createSound();
// what the ear needs of a frame; made once, refilled
const air = { dt: 0, speed: 0, low: Infinity, deep: 0, burn: 0, throttle: 0, kind: -1, shake: 0, tide: 0, age: 0, hole: 0, transit: 0, night: 0, song: 0, wrong: 0, dark: 0 };
const input = createInput(world, {
  burnZone: $('burn'), slowZone: $('slow'), indicator: $('stick'),
  enabled: () => !menu.open,
  /** By a key, or, with none, by the mouse or a thumb. */
  press(code) {
    if (flying()) return false;
    if (!code || code === 'Space' || code.endsWith('Enter')) go();
    return true;
  },
  command(code) {
    if (!flying()) return false;
    if (code === 'Escape') return void menu.pause() ?? true;
    return false;
  },
});
const hud = createHud();
const flights = createFlights({ module, game, flying, world: () => over, shelf: createShelf((() => { try { return localStorage; } catch { return undefined; } })(), day) });
const menu = createMenu({ flights, on: {
  play: go, afresh,
  leave() { e.eph_menu(game); play(0); },
  reading: () => input.release(), back() { last = performance.now(); },
} });

/** Has the world at hand made before all others, or those of the title. */
function hurry(world) {
  skins.hurry(world < 0 ? null : [world]);
  kits.hurry(world < 0 ? null : world);
  if (world >= 0) renderer.hurry([world]);
  from = world;
  pace.rest();
}
/** Starts, and shows it at once: the next key may already be for the flight. */
function start() {
  poise(false);
  hurry(-1);
  e.eph_start(game, -1);
  play(0);
}
/** The game has begun a new flight by itself, behind the black. What is held was for the last one, and counts
 *  again once it is pressed afresh. */
function anew() {
  input.release();
  hurry(-1);
  sound.flight(true);
}
/** Off on a new flight, in today's system for whoever only came to this one for a flight that was left here. */
function afresh() {
  flights.drop();
  if (!visiting) return start();
  params.set('go', 'new');
  location.search = params;
}
/** On with the flight that was left, or off on a new one. */
function go() { if (flights.left) goOn(flights.left); else start(); }
/** Goes on with a flight that was left, and holds it still until there is a hand on the stick. */
function goOn(it) {
  if (it.day !== day) {
    params.set('seed', it.day);
    params.set('go', 'on');
    location.search = params;
    return;
  }
  if (!flights.takeUp(it)) return menu.show();
  hurry(it.world);
  // (first the frame: a phone lets the music start only from the tap itself)
  play(0);
  poise(true);
}
function poise(on) { poised = on; }
function showPhase(next) {
  phase = next;
  page.dataset.phase = phase;
  input.release();
  sound.flight(flying());
  $('flight').hidden = !flying();
  $('menu').hidden = flying();
  if (flying()) return;
  flights.letGo();
  poise(false);
  menu.show();
}
const saved = store.get('ephemeris.volume');
let volume = saved === null || !(Number(saved) >= 0 && Number(saved) <= 1) ? 0.55 : Number(saved), loud = volume || 0.55;
const setVolume = (v) => {
  volume = v;
  if (v) loud = v;
  sound.volume(v);
  store.set('ephemeris.volume', String(v));
  document.querySelectorAll('[data-sound]').forEach((b) => { b.textContent = `Sound ${v ? 'on' : 'off'}`; });
};
document.querySelectorAll('[data-sound]').forEach((b) => b.addEventListener('click', () => { b.blur(); setVolume(volume ? 0 : loud); }));
setVolume(volume);
const showTouch = () => {
  $('burn').hidden = $('slow').hidden = !touch;
  $('menuback').hidden = !touch;
  $('hands').textContent = touch ? 'Drag to steer. One button burns, the other slows down.' : 'Steer with the mouse or A and D. W to burn, S to slow down.';
};
addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' && !touch) { touch = true; showTouch(); } });
showTouch();

/** What another page of the game has found meanwhile is found here too. */
const learn = () => module.learn(game, stored());
function keepPlaces() {
  learn();
  store.set(PLACES, module.text(game, 1));
}
/** Another page has stored something: the title is to offer what there is now. */
function catchUp() {
  learn();
  if (flying() && flights.moved) {
    // the flight was given up there, or goes on there: here it ends
    menu.close();
    e.eph_menu(game);
    play(0);
  } else if (phase === 'title') menu.show();
}
addEventListener('storage', ({ key }) => { if (key === null || /^ephemeris\.(places|flight)/.test(key)) catchUp(); });
addEventListener('pageshow', (ev) => { if (ev.persisted) catchUp(); });

// ---- the frame ----
/** How long the last frame took, how long they do as a rule, ms, and for how many no shader was made since they were late. */
let beat = 0, usual = 17, passed = 0;
let last = performance.now(), frames = 0, stopped = false, warmed = false, drawn = false;
// local km over a world from where what stands on it may still be missing
const FAR_OFF = 160;
/** Milliseconds the module took for its last frames, for anyone measuring. */
const cost = [];

function frame(at) {
  if (stopped) return;
  requestAnimationFrame(frame);
  syncSound();
  const late = at - last, dt = Math.max(0, Math.min(late / 1000, 0.05));
  last = at;
  beat = late;
  usual += (Math.min(late, 100) - usual) * 0.05;
  // (a GPU may be lost some frames before the page is told)
  if (lost || document.hidden || renderer.gl.isContextLost()) return;
  // (a window that goes to another screen has other pixels in the same size)
  if (density !== devicePixelRatio) sized = false;
  if (menu.open) {
    // the world behind the pause, at its new size
    if (!sized || !warmed) step(0);
    return;
  }
  if (frames > 120 && pace.frame(late, renderer.took, at / 1000)) sized = false;
  // a hand on the stick or the burn, and it goes on; the mouse may look round first
  // (not while it is being made ready: whoever presses then has not seen where they are)
  if (poised && !held && input.held()) poise(false);
  const still = held || poised;
  step(still ? 0 : dt, true);
  if (!still && flying()) flights.flown(dt);
}
/** `live`: the browser asked for this frame, and will be given time after it. */
function step(dt, live = false) {
  if (lost) return;
  const w = world.clientWidth || 1, h = world.clientHeight || 1, began = performance.now();
  // (poised it is told only where the mouse is, so that going on does not turn the ship toward it)
  const hands = input.read(), { count, numbers } = module.frame(game, dt, w, h, poised ? hands.slice(0, 2) : hands), s = read(numbers);
  cost[frames++ % 240] = performance.now() - began;
  inRange = module.planets(game);
  collect();
  makeReady();
  if (s.phase !== phase) showPhase(s.phase);
  if (s.anew) anew();
  dark = s.dark;
  hud.cover(s);
  draw(s, module.list(game, count), count, w, h, live);
  if (s.hudChanged) hud.tell(JSON.parse(module.text(game, 0)));
  if (s.placesChanged) keepPlaces();
  over = s.kind;
  if (!flying()) return;
  hud.show(s);
  hear(s, dt);
}
/** Has pictures, models and shaders made for where the ship is. */
function makeReady() {
  skins.turn();
  kits.turn(planets(), performance.now() / 1000);
  if (warmed) return;
  // the world at hand first; and in flight one at a time, for each may hold a picture up
  if (frames % 30 === 1) { const near = planets()[0]; if (near) renderer.hurry([near.kind]); }
  // in flight one, and none in a frame that is late already; but in the end it is its turn
  const late = beat > usual * 1.4 + 4 && ++passed < 40;
  if (!late) passed = 0;
  warmed = renderer.warm(!flying() || held ? 4 : late ? 0 : 1);
}
function draw(s, list, count, w, h, live) {
  look(renderer.lacks(list, count, !(s.scale > 0) || s.altitude > FAR_OFF * s.scale).length + (kits.waits ? 1 : 0));
  // (no more work for a GPU that is stuck: it would only pile up, and then the page waits)
  if (held || (live && (renderer.behind() || (drawn && full())))) return;
  if (!sized) resize();
  if (!drawn) page.dataset.drawn = String(drawn = true);
  renderer.render(list, count, sceneOf(s, w, h, { ratio, now: performance.now() / 1000, frame: frames }));
  if (live) renderer.owe();
}
function hear(s, dt) {
  const down = s.scale > 0, deep = down ? s.deep : 0;
  if (dt > 0 && deep > 0 !== air.deep > 0 && s.kind === air.kind) sound.splash((deep - air.deep) / dt / 8);
  Object.assign(air, { dt, speed: s.speed, low: down ? s.low : Infinity, deep, burn: s.effort, throttle: s.throttle, kind: down ? s.kind : -1, shake: s.shake, tide: s.tide, age: s.age, hole: s.hole, transit: s.transit, night: s.night, song: s.song, wrong: s.wrong, dark: s.dark });
  sound.air(air);
  if (s.hit > 0.15) sound.thud(s.hit);
  if (s.thrown > 0) sound.whoosh(s.thrown);
  if (s.hurt) sound.hurt();
  if (s.place >= 0) sound.chime(s.place);
}
const guard = (fn) => (...args) => {
  try { fn(...args); } catch (error) {
    stopped = true;
    const p = e.__blood_last_trap_ptr?.() >>> 0;
    fail(error);
    if (p && error instanceof WebAssembly.RuntimeError) console.error('trap record', module.u8(p, 64));
  }
};
const play = guard(step);
frame = guard(frame);
/** Told with every frame, and when there are none. */
function syncSound() { sound.running(!document.hidden && !menu.open && !lost && !held && !poised); }
// A phone lets music start only from a whole tap, and not from the finger coming down
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { syncSound(); sound.unlock(); });
document.addEventListener('visibilitychange', () => { syncSound(); if (document.hidden) flights.keepIfFlown(); });
addEventListener('pagehide', flights.keepIfFlown);

// Phones and laptops take the GPU away: when they sleep, or change to another.
// Time stands still, and the picture is built again from what the renderer kept.
canvas.addEventListener('webglcontextlost', (ev) => {
  ev.preventDefault();
  lost = true;
  const say = (text) => { if (lost) tellTrouble(text); };
  say('The picture was lost. The flight waits for it to come back.');
  setTimeout(() => say('The picture has not come back. Reload the page to go on.'), 8000);
});
canvas.addEventListener('webglcontextrestored', guard(() => {
  openRenderer(renderer.kept);
  input.read(); // (what the mouse did meanwhile is not to turn the ship)
  e.eph_terrain_again(game);
  lost = false;
  warmed = sized = ready = false;
  again = true;
  last = performance.now();
  $('trouble').hidden = true;
  skins.again();
  kits.again();
}));

play(0);
// sent here for a flight: the address is as it was before
if (sent) {
  for (const name of ['go', 'seed']) params.delete(name);
  history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}`);
  if (sent === 'new') start(); else if (flights.left?.day === day) goOn(flights.left);
}
requestAnimationFrame((at) => { last = at; requestAnimationFrame(frame); });

// for the browser checks, and the curious
window.__EPHEMERIS_BLOOD = { exports: e, module, game, cost, input, step: play, stop() { stopped = true; }, collect, planets, pace, keepFlight: flights.keep,
  text: (what) => module.text(game, what), stats: () => ({ frames, phase, poised }), get renderer() { return renderer; },
  /** Flies on by itself for some frames, unseen, and hands over what is new as it goes. Stops early where `until` says so of the frame. */
  fly(frames, [x = 0, y = 0, burn = 0, slow = 0] = [], { dt = 1 / 60, each = 20, until } = {}) {
    let s = null;
    for (let i = 0; i < frames && !(s && until?.(s)); i++) {
      s = read(module.frame(game, dt, innerWidth, innerHeight, [x, y, 0, 0, 0, 0, 0, burn ? 1 : 0, slow ? 1 : 0]).numbers);
      if (i % each === each - 1) collect();
    }
    return s;
  },
  /** True once the skins of these worlds (or all) are as fine as they get, and their shaders built. */
  settled(kinds) {
    skins.hurry(kinds ?? null);
    skins.turn();
    const all = kinds ?? [0, 1, 2, 3, 4, 5, 6, 7];
    kits.pin(all);
    kits.turn(planets(), performance.now() / 1000);
    if (kinds) renderer.hurry(kinds);
    renderer.warm(8);
    return renderer.has(kinds) && skins.fine(kinds) && kits.has(all);
  },
  /** True once the planet nearest on the screen has its shaders, its skin and its models, whichever it is. */
  whole() {
    const p = planets()[0];
    if (!p) return true;
    renderer.hurry([p.kind]);
    skins.turn();
    kits.turn(planets(), performance.now() / 1000);
    return renderer.has([p.kind]) && kits.hasAll(p) && skins.has(p.tag);
  },
  /** Lets the models come and go again as they do for a player: `settled` has them all stay. */
  release: () => kits.pin(null),
  /** True once the ground under the ship is as sharp as it gets. Step while waiting. */
  sharp: () => skins.sharp(),
  /** Holds the picture at so many pixels to a point, for measuring. */
  pin(density) { pace.pin(density); sized = false; } };
