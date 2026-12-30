// The page round the Blood game: loads the module, feeds it input, draws and
// writes what it returns, and keeps its log. No rule of the game is here.
import { createRenderer } from './gl.js';
import { createInput } from './input.js';
import { createKits } from './kits.js';
import { counted, createLoading } from './loading.js';
import { createPace } from './pace.js';
import { createShelf } from './shelf.js';
import { createSkins } from './skins.js';
import { createSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const page = $('page');
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* kept for the visit only */ } },
};
const tellTrouble = (text) => { $('trouble').textContent = text; $('trouble').hidden = false; };
const fail = (error) => {
  console.error(error);
  tellTrouble(/WebGL/.test(error) ? 'This game needs WebGL 2. Enable hardware acceleration and reload.' : `The game stopped: ${error.message ?? error}`);
};
/** Says why there is no game, and goes no further: nothing below this can do without. */
const give = (error) => { fail(error); return new Promise(() => {}); };
const loading = createLoading();
/** Of the first wait, what the module is and what the shaders are. */
const MODULE = 0.15;

// ---- the module ----
const { instance, module } = await WebAssembly.instantiateStreaming(fetch(new URL('./ephemeris.wasm', import.meta.url)).then((r) => (r.ok ? counted(r, (share) => loading.tell(share * MODULE, null, 'Fetching the ship')) : r)), {}).catch(give);
const e = instance.exports;
e.__wasm_call_ctors?.();
const take = (n) => e.blood_alloc(n, 16) >>> 0;
const room = { hands: take(64), state: take(768), text: take(1 << 16), draws: take(900 * 448), planets: take(8192), verts: take(8 << 20), index: take(4 << 20), head: take(32), kept: take(1 << 18) };
const encoder = new TextEncoder(), decoder = new TextDecoder();
// the module's memory can move when it grows, so views are made per use
const f64 = (p, n) => new Float64Array(e.memory.buffer, p, n);
const f32 = (p, n) => new Float32Array(e.memory.buffer, p, n);
const u32 = (p, n) => new Uint32Array(e.memory.buffer, p, n);
const send = (text, fn) => {
  const b = encoder.encode(text);
  new Uint8Array(e.memory.buffer, room.text, b.length).set(b);
  return fn(room.text, b.length);
};
const text = (what) => {
  const n = e.eph_text(game, what, room.text, 1 << 16);
  return decoder.decode(new Uint8Array(e.memory.buffer, room.text, n));
};

// ---- the day ----
const now = new Date();
const today = String(now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate());
const params = new URLSearchParams(location.search), asked = params.get('seed') ?? '';
const day = asked.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24) || today;
const LOG = `ephemeris.log.${day}`, ATLAS = 'ephemeris.places', CHARTED = 'ephemeris.charted';
const seed = send(day, (p, n) => e.eph_seed(p, n) >>> 0);
/** Calls `fn` with the day's log and the atlas as they are stored, one after the other in the same room. */
const withStored = (fn) => {
  const log = encoder.encode(store.get(LOG) ?? ''), known = encoder.encode(store.get(ATLAS) ?? '');
  const bytes = new Uint8Array(e.memory.buffer, room.text, log.length + known.length);
  bytes.set(log);
  bytes.set(known, log.length);
  return fn(room.text, log.length, room.text + log.length, known.length);
};
const game = withStored((...stored) => e.eph_new(seed, ...stored));
const system = day === today ? `Daily system  /  ${day.slice(0, 4)}.${day.slice(4, 6)}.${day.slice(6)} UTC` : `System  /  ${day}`;
/** Which system a flight of that day is in, for whoever is in another. */
const systemOf = (of) => {
  const date = /^(\d{4})(\d\d)(\d\d)$/.exec(of), at = date && Date.UTC(date[1], date[2] - 1, date[3]);
  if (of === day) return '';
  if (date && of === new Date(Date.now() - 864e5).toISOString().slice(0, 10).replaceAll('-', '')) return ' in yesterday’s system';
  return of === today ? ' in today’s system' : at ? ` in the system of ${date.slice(1).join('.')}` : ` in the system ${of}`;
};
document.querySelectorAll('[data-system]').forEach((el) => { el.textContent = system; });

// ---- drawing ----
const world = $('world'), canvas = $('view');
let renderer;
function openRenderer(kept) {
  renderer = createRenderer(canvas, kept, matchMedia('(pointer: coarse)').matches);
  const p = take(65536 * 8);
  e.eph_sample(0, 0x17ea, p, 0, p, 65536);
  renderer.noise(f64(p, 65536));
  e.blood_free(p, 65536 * 8);
}
try { openRenderer(); } catch (error) { await give(error); }

// A canvas is wiped when its size is set, so that is left to the next frame,
// which draws it again before anyone sees it.
const pace = createPace();
let ratio = 1, sized = false, waited = 0;
/** Whether a new size has to wait: a canvas is given one only when every picture on its
 *  way is done, and with several of them the page would stand still for that. */
const full = () => !sized && renderer.queued() > 1 && ++waited < 6;
function resize() {
  sized = true;
  waited = 0;
  pace.fit(devicePixelRatio || 1, world.clientWidth, world.clientHeight);
  ratio = pace.level.ratio;
  canvas.width = Math.max(1, Math.round(world.clientWidth * ratio));
  canvas.height = Math.max(1, Math.round(world.clientHeight * ratio));
}
new ResizeObserver(() => { sized = false; }).observe(world);
resize();

/** True while the GPU has taken the picture away, and once it had: see the end of this file. */
let lost = false, again = false;
/** True while the picture needs shaders that are not ready, or a flight is about to
 *  begin and some are still to come: made in flight, each would hold a picture up.
 *  The clock stops meanwhile, and the page itself never waits. */
let held = false, heldAt = 0, needed = 0, ready = false;
/** The longest a flight waits for what it does not need yet, ms. */
const PATIENCE = 25000;
const NAMES = ['Cinder Sound', 'the Sunken Dial', 'the Seed Library', 'the Blue Choir', 'Storm Anchorage', 'Redwater', 'the Listening Sea'];
/** Whether the picture can be drawn, `missing` being how many shaders it lacks; and shows what it waits for. */
function look(missing) {
  const now = performance.now(), rest = flying() && !ready && !warmed && !stopped;
  if (warmed || (flying() && !missing && held && now - heldAt > PATIENCE)) ready = true;
  // (the title, once it is there, does without what drifts into view before it is made)
  hold((missing > 0 && (flying() || !drawn || again)) || (rest && !ready));
  const behind = !held && !warmed && !flying();
  if ($('wait').hidden === behind) $('wait').hidden = !behind;
  if (behind) write('waited', `${Math.floor(renderer.made * 100)}%`);
  if (!held) { needed = 0; again = false; return loading.hide(); }
  // a moment of it is over before it is read; a flight that has to wait is not shown first
  if (!loading.open && now - heldAt < 250 && !(rest && renderer.made < 0.95)) return;
  loading.show();
  needed = Math.max(needed, missing);
  const parts = NAMES.map((_, i) => renderer.madeOf(i, rest)), share = rest ? renderer.made : 1 - missing / needed;
  // (the title's world is made first)
  const at = [6, 0, 1, 2, 3, 4, 5].find((i) => parts[i] < 1);
  loading.tell(drawn ? share : MODULE + (1 - MODULE) * share, parts, again ? 'Drawing it all again' : at === undefined ? 'Lighting the stars' : `Charting ${NAMES[at]}`);
}
function hold(on) {
  if (on !== held) {
    held = on;
    heldAt = performance.now();
    syncSound();
  }
}

function collect() {
  while (e.eph_mesh_next(game, room.head, 5)) {
    const [id, stride, floats, indexes, of] = u32(room.head, 5);
    e.eph_mesh_take(game, room.verts, floats, room.index, indexes);
    renderer.upload(id, stride, f32(room.verts, floats), u32(room.index, indexes), of);
  }
  for (;;) {
    const got = e.eph_terrain(game, room.verts, 1859, room.index, 864);
    if (got < 0) break;
    if (got & 1) renderer.stitch(got >> 1, u32(room.index, 864));
    else renderer.tile(got >> 1, f32(room.verts, 1859));
  }
}

/** The planets in range, the largest on screen first. */
const planets = () => {
  const n = e.eph_planets(game, room.planets, 1000), v = f64(room.planets, n * 10), out = [];
  for (let i = 0; i < n; i++) {
    const [tag, seed, kind, home, radius, pixels, x, y, z, high] = v.subarray(i * 10, i * 10 + 10);
    out.push({ tag, seed, kind, home, radius, pixels, way: [x, y, z], high });
  }
  return out.sort((p, q) => q.pixels - p.pixels);
};

// ---- the page's own state ----
const PHASES = ['title', 'survey', 'closed', 'drift'];
let phase = '', reading = false, poised = false, touch = matchMedia('(pointer: coarse)').matches;
const flying = () => phase === 'survey' || phase === 'drift';
const skins = createSkins({ module, failed: () => tellTrouble('Some of what stands on the worlds could not be made. Reload the page to see it.'), planets, renderer: () => renderer, small: matchMedia('(pointer: coarse)').matches, flying });
const kits = createKits({ ask: skins.kit, renderer: () => renderer });
const sound = createSound();
// what the ear needs of a frame; made once, refilled
const air = { dt: 0, speed: 0, low: Infinity, deep: 0, burn: 0, throttle: 0, kind: -1, shake: 0, tide: 0, age: 0, dark: 0, hole: 0, transit: 0, night: 0, song: 0, wrong: 0 };
const input = createInput(world, {
  burnZone: $('burn'), indicator: $('stick'),
  enabled: () => !reading,
  /** By a key, or, with none, by the mouse or a thumb. A loop starts on purpose: whoever still steers has not read how the last one ended. */
  press(code) {
    if (!flying() && code && code !== 'Space' && !code.endsWith('Enter')) return true;
    if (phase === 'title' && left) return goOn() ?? true;
    const spent = e.eph_act(game, 3) === 1;
    if (spent) play(0);
    return spent;
  },
  command(code) {
    if (code === 'Escape') return void (flying() ? pause() : e.eph_act(game, 0)) ?? true;
    if (!flying()) return false;
    if (code === 'KeyL') return openBook(phase === 'drift') ?? true;
    if (code === 'KeyR') return void e.eph_act(game, 1) ?? true;
    if (code === 'KeyH') return void e.eph_act(game, 2) ?? true;
    return false;
  },
});
// ---- a flight that was left ----
const shelf = createShelf((() => { try { return localStorage; } catch { return undefined; } })(), day);
const mode = () => (phase === 'survey' ? 'loop' : 'drift');
/** The flight the title offers first, and a drift that lies under a loop. */
let left = null, under = null, since = 0;
/** Lays the flight at hand on the shelf. False if it cannot be kept. */
function keepFlight() {
  since = 0;
  if (!flying()) return false;
  const n = e.eph_put_down(game, room.kept, 1 << 18);
  return n > 0 && n <= 1 << 18 && shelf.put(mode(), new Uint8Array(e.memory.buffer, room.kept, n), JSON.parse(text(6)));
}
const withBytes = (it, fn) => {
  const bytes = shelf.bytes(it), p = take(bytes.length || 1);
  new Uint8Array(e.memory.buffer, p, bytes.length).set(bytes);
  const out = fn(p, bytes.length);
  e.blood_free(p, bytes.length || 1);
  return out === 1;
};
/** What can be gone on with. A flight of another version is let go of, unseen. */
function lookOnShelf() {
  const known = (it) => {
    if (!it) return null;
    if (withBytes(it, (p, n) => e.eph_knows(game, p, n))) return it;
    shelf.drop(it.mode, it.day);
    return null;
  };
  const loop = known(shelf.get('loop')), drift = known(shelf.get('drift'));
  left = loop ?? drift ?? known(shelf.elsewhere());
  under = loop && drift;
}
/** Takes it up, and holds it still until there is a hand on the stick. */
function goOn(it = left) {
  if (it.day !== day) {
    params.set('seed', it.day);
    params.set('go', it.mode);
    location.search = params;
    return;
  }
  if (!withBytes(it, (p, n) => e.eph_take_up(game, p, n, 1))) {
    shelf.drop(it.mode);
    return showMenu();
  }
  if (it.says.world >= 0) {
    skins.hurry([it.says.world]);
    kits.hurry(it.says.world);
    renderer.hurry([it.says.world]);
  }
  pace.rest();
  poise(true);
  play(0);
}
function poise(on) {
  poised = on;
  $('poise').hidden = !on;
  page.dataset.poised = String(on);
  syncSound();
}
/** Where it was, in a sentence, and how much there is left of it. */
const tellLeft = ({ says, mode, day: of }) => (mode === 'loop'
  ? [`${says.run ? 'A run' : `Loop ${says.loop_name.replace(/\D+/, '')}`}${systemOf(of)} waits ${says.place}.`, `${says.clock} until dark, ${says.logged} of 5 signals logged.`]
  : [`A free drift${systemOf(of)} waits ${says.place}.`, 'It has no clock.']);

const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function showPhase(next) {
  phase = next;
  page.dataset.phase = phase;
  input.release();
  sound.flight(flying());
  $('flight').hidden = !flying();
  $('menu').hidden = flying();
  $('clockbox').hidden = phase !== 'survey';
  if (phase === 'closed') {
    shelf.drop('loop');
    if (JSON.parse(text(1)).first) store.set(CHARTED, String((Number(store.get(CHARTED)) || 0) + 1));
  }
  if (!flying()) showMenu();
}
function showMenu() {
  const { log, record, worlds, next } = JSON.parse(text(2));
  poise(false);
  const closed = phase === 'closed', end = closed ? JSON.parse(text(1)) : null, charted = log.logged.length === 5;
  $('title').textContent = !closed ? 'Ephemeris' : end.run && end.charted ? 'All five, in one' : end.charted ? 'System charted' : 'The dark came in';
  const days = `${count(Number(store.get(CHARTED)) || 0, 'day')} charted.`, once = end?.charted && end.now.length === 5;
  const best = record ? `Best run · ${record}` : 'Now that you know where they are: all five, in one loop.';
  const lines = !closed ? charted ? ['Today’s system is charted.', best] : log.loops ? [`${log.logged.length} of 5 signals logged.`, next] : ['Five signals. Four minutes until dark.', 'Each loop keeps what you discover.']
    : end.run ? end.charted ? [`${end.time}, start to finish.`, end.beaten ? 'Your best yet.' : best] : [`${end.logged} of 5 before the dark.`, best]
      : end.charted ? once ? [`All five signals in one loop, in ${end.time}. ${days}`, 'Can you beat it?'] : [`All five signals in ${count(log.loops, 'loop')}. ${days}`, best]
        : [`Loop ${end.loop_number} ended. ${end.logged} of 5 signals logged.`, end.next];
  // a flight that was left comes first, before all that is new
  if (closed) left = under = null; else lookOnShelf();
  const [first, second] = left ? tellLeft(left) : lines;
  $('blurb').replaceChildren(first, document.createElement('br'), second);
  $('again').hidden = !left;
  $('begin').className = left ? 'eph-free' : 'eph-primary';
  $('begin').textContent = left?.day === day && left.mode === 'loop' ? 'Start over' : charted ? 'One-loop run' : log.loops ? 'Next loop' : 'Begin loop';
  $('free').textContent = under ? 'Back to drift' : 'Free drift';
  $('home').hidden = day === today;
  $('guide').textContent = log.loops ? `Ship’s log · ${log.logged.length}/5` : 'Flight guide';
  $('forget').hidden = !log.loops && !worlds.some((w) => w.found.some(Boolean));
  $('outer').textContent = worlds[6].name;
  $('coordinate').hidden = $('legend').hidden = closed;
}
function openBook(planets) {
  reading = true;
  input.release();
  const { entries, log, worlds } = JSON.parse(text(2));
  $('booktitle').textContent = planets ? 'Planet atlas' : log.loops ? 'Ship’s log' : 'Flight guide';
  $('bookwhere').textContent = flying() ? 'Flight paused' : system;
  $('resume').textContent = flying() ? 'Resume flight' : 'Back';
  $('pagelog').setAttribute('aria-pressed', String(!planets));
  $('pageatlas').setAttribute('aria-pressed', String(planets));
  $('guidetext').hidden = planets;
  const made = (tag, content, props = {}) => Object.assign(document.createElement(tag), { textContent: content, ...props });
  if (planets) {
    const list = made('div', '', { className: 'eph-atlas' });
    worlds.map((w, i) => ({ ...w, i })).reverse().forEach((w) => {
      const section = made('section', '');
      section.dataset.world = w.i;
      const go = made('button', '', { disabled: phase === 'survey', onclick: () => { closeBook(); start(1, w.i); } });
      const label = made('span', '');
      label.append(made('small', `${w.name} · ${w.found.filter(Boolean).length}/${w.stops.length}`), made('strong', w.route), w.biome);
      go.append(made('i', ''), label);
      section.append(go);
      // what it does, and what knowing it is worth
      section.append(made('p', w.rule.toLowerCase().replace(/(^|· )(.)/g, (_, dot, c) => dot + c.toUpperCase()), { className: 'eph-rule-of' }));
      section.append(made('p', w.has_gift ? `Yours in every loop: ${w.gift[0].toLowerCase()}${w.gift.slice(1)}` : `Find ${Math.max(0, 5 - w.found.filter(Boolean).length)} more here, and in every loop: ${w.gift[0].toLowerCase()}${w.gift.slice(1)}`, { className: `eph-gift${w.has_gift ? ' eph-yours' : ''}` }));
      w.stops.forEach((s, k) => {
        if (!w.found[k]) return;
        const d = made('details', '');
        d.append(made('summary', s.name), made('p', s.note));
        section.append(d);
      });
      list.append(section);
    });
    $('bookbody').replaceChildren(made('p', 'Start above any world in Free drift, with no clock. The radar, R, points to its first place. What you read there says where the others are.'), list);
  } else {
    $('bookbody').replaceChildren(...entries.map((x) => {
      const article = made('article', '');
      article.append(made('h3', x.name), made('small', x.note));
      return article;
    }));
  }
  // what was found comes before how to fly
  if (entries.length) $('bookbody').after($('guidetext')); else $('guidetext').after($('bookbody'));
  if (!$('book').open) $('book').showModal();
  $('book').scrollTop = 0;
}
/** The clock stops until the pilot goes on; or the loop is given up. */
function pause() {
  reading = true;
  input.release();
  const loop = phase === 'survey';
  $('pausewhere').textContent = loop ? `${written.get('loop')}  /  ${written.get('clock')} left` : 'Free drift';
  const kept = keepFlight();
  $('pausetext').textContent = kept ? `${loop ? 'The clock has stopped, and this flight is kept.' : 'This flight is kept.'} Leave it, or close the page: it waits here as you see it.`
    : `${loop ? 'The clock has stopped.' : ''} This browser keeps nothing for the page, so a flight that you leave is lost. What you have found is not.`;
  $('leave').textContent = kept ? 'Save and leave' : 'Leave';
  $('giveup').hidden = !loop || !kept;
  $('pause').showModal();
  // not the button: a Space still held for the burn would press it
  $('pause').focus();
}
function closeBook() {
  reading = false;
  $('book').close();
}
const click = (id, fn) => $(id).addEventListener('click', (ev) => { ev.currentTarget.blur(); fn(); });
/** Starts, and shows it at once: the next key may already be for the flight. */
const start = (mode, world = -1) => {
  poise(false);
  skins.hurry(world < 0 ? null : [world]);
  kits.hurry(world < 0 ? null : world);
  if (world >= 0) renderer.hurry([world]);
  pace.rest();
  e.eph_start(game, mode, world);
  play(0);
};
click('again', () => goOn());
click('begin', () => { shelf.drop('loop'); start(0); });
click('free', () => (under ? goOn(under) : start(1)));
click('home', () => { params.delete('seed'); location.search = params; });
click('explore', () => openBook(true));
click('guide', () => openBook(false));
click('forget', () => { e.eph_forget(game); shelf.drop('loop'); storeLog(); showMenu(); });
// (on the burn the mouse is the stick, wherever it is: an instrument it happens to be on is not meant)
const instrument = (id, fn) => click(id, () => { if (touch || !input.burning()) fn(); });
instrument('menuback', pause);
instrument('radar', () => e.eph_act(game, 1));
instrument('throttle', () => e.eph_act(game, 2));
instrument('logbook', () => openBook(phase === 'drift'));
click('goon', () => $('pause').close());
click('leave', () => { $('pause').close(); e.eph_act(game, 0); play(0); });
click('giveup', () => { $('pause').close(); e.eph_act(game, 0); shelf.drop('loop'); play(0); });
click('pagelog', () => openBook(false));
click('pageatlas', () => openBook(true));
click('resume', closeBook);
click('close', closeBook);
$('book').addEventListener('cancel', () => { reading = false; });
$('book').addEventListener('keydown', (ev) => { if (ev.code === 'KeyL' && !ev.repeat) { ev.preventDefault(); closeBook(); } });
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
  page.dataset.touch = String(touch);
  $('burn').hidden = !touch;
  $('steer').textContent = touch ? 'Drag to steer' : 'WASD or mouse to steer';
  $('burnhint').textContent = touch ? 'Hold burn to accelerate' : 'Hold Space or click to burn';
  $('poisehint').textContent = touch ? 'Steer or burn, and it goes on' : 'Steer with the keys, or burn, and it goes on';
};
addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' && !touch) { touch = true; showTouch(); } });
showTouch();

function storeLog() {
  store.set(LOG, text(3));
  store.set(ATLAS, text(5));
}
/** What another page of the game has found meanwhile is found here too. */
const learn = () => withStored((...stored) => e.eph_learn(game, ...stored));
function keepLog() {
  learn();
  storeLog();
}
/** Another page has stored something: the title is to offer what there is now. */
function catchUp() {
  learn();
  if (phase === 'title') showMenu();
}
addEventListener('storage', ({ key, newValue }) => {
  if (key !== null && !/^ephemeris\.(log|places|flight)/.test(key)) return;
  // (only a day that was forgotten there has a log without a loop)
  if (key === LOG && newValue && !flying() && /"loops":0\b/.test(newValue)) e.eph_forget(game);
  catchUp();
});
addEventListener('pageshow', (ev) => { if (ev.persisted) catchUp(); });

// ---- the frame ----
const written = new Map();
/** So that a line breaks between its parts, after the dot, and not inside a short one. */
const line = (text) => text.split(' · ').map((part) => (part.length < 27 ? part.replaceAll(' ', '\u00a0') : part)).join('\u00a0· ');
const write = (id, value) => { if (written.get(id) !== value) { written.set(id, value); $(id).textContent = value; } };
const styled = new Map();
const style = (id, property, value) => {
  const key = id + property;
  if (styled.get(key) !== value) { styled.set(key, value); $(id).style.setProperty(property, value); }
};
/** Marks on the clock's bar the hours that notes have told of. */
let hoursShown = '';
function showHours(hours) {
  const key = hours.join();
  if (key === hoursShown) return;
  hoursShown = key;
  const marks = [];
  for (let i = 0; i < hours.length; i += 2) {
    const mark = document.createElement('i');
    mark.style.left = `${hours[i] * 100}%`;
    mark.style.right = `${(1 - hours[i + 1]) * 100}%`;
    marks.push(mark);
  }
  $('hours').replaceChildren(...marks);
}
let last = performance.now(), frames = 0, stopped = false, warmed = false, drawn = false;
// local km over a world from where what stands on it may still be missing
const FAR_OFF = 160;
/** Milliseconds the module took for its last frames, for anyone measuring. */
const cost = [];

function frame(at) {
  if (stopped) return;
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min((at - last) / 1000, 0.05));
  const late = at - last;
  last = at;
  if (lost || document.hidden) return;
  if (reading) {
    // the world behind the open book, at its new size
    if (!sized || !warmed) step(0);
    return;
  }
  if (frames > 120 && pace.frame(late, renderer.took, at / 1000)) sized = false;
  // a hand on the stick or the burn, and it goes on; the mouse may look round first
  // (not while it is being made ready: whoever presses then has not seen where they are)
  if (poised && !held && input.held()) poise(false);
  step(held || poised ? 0 : dt, true);
  if (!held && !poised && flying() && (since += dt) > KEEP_EACH) keepFlight();
}
/** Seconds of flight between one keeping and the next, for a page that is gone without a word. */
const KEEP_EACH = 4;
const STILL = [0, 0, 0, 0, 0, 0, 0, 0];
/** `live`: the browser asked for this frame, and will be given time after it. */
function step(dt, live = false) {
  if (lost) return;
  const w = world.clientWidth || 1, h = world.clientHeight || 1;
  const began = performance.now();
  f64(room.hands, 8).set(poised ? STILL : input.read());
  const draws = e.eph_frame(game, dt, w, h, room.hands, 8, room.state, 96);
  e.eph_draws(game, room.draws, 900 * 112);
  cost[frames++ % 240] = performance.now() - began;
  collect();
  const s = f64(room.state, 64).slice();
  skins.turn();
  kits.turn(planets(), performance.now() / 1000);
  if (!warmed) {
    // the world at hand first; and in flight one at a time, for each may hold a picture up
    if (frames % 30 === 1) { const near = planets()[0]; if (near) renderer.hurry([near.kind]); }
    warmed = renderer.warm(flying() && !held ? 1 : 4);
  }
  if (PHASES[s[0]] !== phase) showPhase(PHASES[s[0]]);
  const f = 1 / Math.tan((s[1] * Math.PI) / 360), at60 = s[13] * 60;
  const shaken = s[42] > 0.001 ? s[42] * 0.02 : 0;
  const list = f32(room.draws, draws * 112);
  look(renderer.lacks(list, draws, !(s[40] > 0) || s[41] > FAR_OFF * s[40]).length + (kits.waits ? 1 : 0));
  // (no more work for a GPU that is stuck: it would only pile up, and then the page waits)
  const shown = !held && !(live && (renderer.behind() || (drawn && full())));
  if (shown && !sized) resize();
  if (shown && !drawn) page.dataset.drawn = String(drawn = true);
  if (shown) renderer.render(list, draws, {
    lens: [f / (w / h), f, s[2] + shaken * Math.sin(at60 * 1.7), s[3] + shaken * Math.sin(at60 * 2.3)], view: new Float32Array(s.subarray(4, 13)),
    time: s[13], tide: s[51], density: s[14], dark: s[15], terrain: s[33], ratio, now: performance.now() / 1000, frame: frames,
    ground: s[40] > 0 ? { ship: [s[37], s[38], s[39]], scale: s[40], altitude: s[41], slide: [s[44], s[45]], sun: [s[48], s[49], s[50]] } : null,
  });
  if (shown && live) renderer.owe();
  if (s[34]) {
    const hud = JSON.parse(text(0));
    for (const id of ['body', 'dist', 'sector', 'contacts', 'clock', 'found', 'lost']) write(id, hud[id]);
    write('ping', line(touch ? hud.ping.replace('PRESS H', 'TAP THE SPEED') : hud.ping));
    showHours(hud.hours);
    if ($('ping').dataset.alarm !== String(hud.alarm)) $('ping').dataset.alarm = String(hud.alarm);
    // a phone has no H
    write('label', line(touch ? hud.label.replace('PRESS H', 'TAP THE SPEED') : hud.label));
    write('words', hud.note);
    write('speed', hud.speed);
    write('loop', hud.loop_name);
  }
  if (s[35]) {
    keepLog();
    // the flight goes with it, or one that is taken up again would not know of the find
    keepFlight();
  }
  // what a hurt cost, the heat, how black it is, how fast the clock runs, how hard the engines work
  const more = f64(room.state + 512, 5).slice();
  if (!flying()) {
    style('dark', 'opacity', more[2].toFixed(3));
    return;
  }
  const radar = !!s[28], docked = !!written.get('lost');
  // the sun and the stars go out by themselves; this is only the last breath
  style('dark', 'opacity', more[2].toFixed(3));
  style('heat', 'opacity', more[1].toFixed(2));
  air.hurry = more[3];
  style('ping', 'opacity', s[16].toFixed(2));
  style('scope', 'opacity', s[18] ? '1' : '0');
  style('arc', 'stroke-dashoffset', (100 - Math.abs(s[17]) * 100).toFixed(1));
  style('arc', 'stroke', s[17] < 0 ? '#ffc985' : '#92f5d4');
  style('tick', 'opacity', s[19] > 0 && !s[21] ? (0.25 + 0.75 * s[19]).toFixed(2) : '0');
  style('tick', 'transform', `rotate(${(-s[20]).toFixed(3)}rad)`);
  style('marker', 'opacity', s[21] ? '1' : '0');
  if (s[21]) style('marker', 'transform', `translate(${((s[22] * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - s[23] * 0.5) * h).toFixed(1)}px)`);
  style('throttle', '--throttle', s[24].toFixed(3));
  style('clock', '--remaining', (s[25] / 240).toFixed(3));
  $('clock').dataset.warn = s[25] <= 20 || docked ? 'on' : 'off';
  $('throttle').dataset.burn = String(!!s[26]);
  $('throttle').setAttribute('aria-pressed', String(!!s[27]));
  $('radar').setAttribute('aria-pressed', String(radar));
  style('note', 'opacity', s[58].toFixed(2));
  if (phase === 'survey') sound.listen(dt, radar ? s[29] : -1, s[30], 240 - s[25], s[31]);
  const down = s[40] > 0, deep = down ? s[47] : 0;
  if (dt > 0 && deep > 0 !== air.deep > 0 && s[46] === air.kind) sound.splash((deep - air.deep) / dt / 8);
  Object.assign(air, { dt, speed: s[55], low: down ? s[54] : Infinity, deep, burn: more[4], throttle: s[24], kind: down ? s[46] : -1, shake: s[42], tide: s[51], age: s[13], dark: s[15], hole: s[52], transit: s[53], night: s[61], song: s[62], wrong: s[63] });
  sound.air(air);
  if (s[57] > 0.15) sound.thud(s[57]);
  if (s[59] > 0) sound.whoosh(s[59]);
  if (more[0] > 0) sound.hurt(phase === 'survey' ? more[0] : -more[0]);
  if (s[60] >= 0) sound.chime(s[60]);
}
const guard = (fn) => (...args) => {
  try { fn(...args); } catch (error) {
    stopped = true;
    const p = e.__blood_last_trap_ptr?.() >>> 0;
    fail(error);
    if (p && error instanceof WebAssembly.RuntimeError) console.error('trap record', new Uint8Array(e.memory.buffer, p, 64));
  }
};
const play = guard(step);
frame = guard(frame);
function syncSound() { sound.running(!document.hidden && !reading && !lost && !held && !poised); }
/** (one that has not gone on since it was kept may have been given up in another page) */
const keepIfFlown = () => { if (since > 0) keepFlight(); };
document.addEventListener('visibilitychange', () => { syncSound(); if (document.hidden) keepIfFlown(); });
addEventListener('pagehide', keepIfFlown);
for (const id of ['book', 'pause']) {
  $(id).addEventListener('close', () => { reading = false; last = performance.now(); syncSound(); });
  new MutationObserver(syncSound).observe($(id), { attributes: true, attributeFilter: ['open'] });
}
syncSound();

// Phones and laptops take the GPU away: when they sleep, or change to another.
// The clock stops, and the picture is built again from what the renderer kept.
canvas.addEventListener('webglcontextlost', (ev) => {
  ev.preventDefault();
  lost = true;
  syncSound();
  const say = (text) => { if (lost) tellTrouble(text); };
  say('The picture was lost. The clock waits for it to come back.');
  setTimeout(() => say('The picture has not come back. Reload the page to go on; your log is kept.'), 8000);
});
canvas.addEventListener('webglcontextrestored', guard(() => {
  openRenderer(renderer.kept);
  e.eph_terrain_again(game);
  lost = false;
  warmed = sized = ready = false;
  again = true;
  last = performance.now();
  $('trouble').hidden = true;
  syncSound();
  skins.again();
  kits.again();
}));

play(0);
// sent here to go on with a flight of this day
if (params.has('go')) {
  const it = shelf.get(params.get('go') === 'loop' ? 'loop' : 'drift');
  params.delete('go');
  history.replaceState(null, '', `?${params}`);
  if (it) goOn(it);
}
requestAnimationFrame((at) => { last = at; requestAnimationFrame(frame); });

// for the browser checks, and the curious
window.__EPHEMERIS_BLOOD = { exports: e, game, cost, input, step: play, stop() { stopped = true; }, collect, text, get renderer() { return renderer; }, pace, planets, stats: () => ({ frames, phase, poised }), keepFlight,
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
  /** Lets the models come and go again as they do for a player: `settled` has them all stay. */
  release: () => kits.pin(null),
  /** True once the ground under the ship is as sharp as it gets. Step while waiting. */
  sharp: () => skins.sharp(),
  /** Holds the picture at so many pixels to a point, for measuring. */
  pin(density) { pace.pin(density); sized = false; } };
