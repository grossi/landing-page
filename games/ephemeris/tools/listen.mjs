// Ears for the game: renders web/sound.js faster than it plays, in a headless
// browser, and measures it. Nobody has to listen to know that a voice is too
// loud, clicks, or is the same as another.
//
//   node tools/listen.mjs OUT_DIR [name ...]     default: every scene below;
//                                                sea@5-12 pictures those seconds
//   node tools/listen.mjs --check                fails when a scene is out of bounds
//
// Each scene is flown by a function of time that returns what air() is told,
// or a part of it. OUT_DIR gets a WAV of each, and sheet.png: their spectrograms
// two in a row, in the order printed (30 Hz to 12 kHz, lines at 100, 1000 and
// 10000 Hz and every 10 s, or every second of a close look; needs ffmpeg).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const check = process.argv[2] === '--check', out = check ? null : process.argv[2], only = process.argv.slice(3).map((a) => a.split('@')[0]);
const close = Object.fromEntries(process.argv.slice(3).filter((a) => a.includes('@')).map((a) => [a.split('@')[0], a.split('@')[1].split('-').map(Number)]));
if (!out && !check) throw new Error('usage: node tools/listen.mjs OUT_DIR [name ...]');
const RATE = 48000;
const WORLDS = ['cinder', 'dial', 'library', 'choir', 'storm', 'redwater', 'sea'];
const near = (kind, more = {}) => ({ kind, low: 4, speed: 3, ...more });
/** The way through the hole, some seconds after the edge, as src/hole.blood has it. */
const WAY = (t) => (t < 0 ? 0 : t < 2.7 ? t / 2.7 : t < 4.4 ? 1 : t < 8.8 ? 1 + (t - 4.4) / 4.4 : 0);
/** name: [seconds, seconds to leave out of the measuring, flight, what happens when, options] */
const SCENES = {
  // the ship alone
  cruise: [14, 3, () => ({})],
  boost: [20, 2, (t) => ({ burn: +(t > 5 && t < 13), speed: t > 5 && t < 13 ? 3900 : 100 })],
  // over nothing that has a voice: the ship and the air
  skim: [14, 3, () => near(-1, { kind: 7, low: 0.6, speed: 2.5 })],
  skimfast: [14, 3, () => near(-1, { kind: 7, low: 0.6, speed: 10, burn: 1 })],
  descent: [30, 0, (t) => ({ kind: 7, low: 110 * Math.max(0, 1 - t / 24) ** 1.6 + 0.5, speed: 2.5 + 0.43 * 110 * Math.max(0, 1 - t / 24) ** 1.6 })],
  shaken: [16, 2, (t) => near(-1, { kind: 7, speed: 7, shake: t > 5 && t < 11 ? 1 : 0 })],
  // each world, hovering low, and at three times of its day
  ...Object.fromEntries(WORLDS.map((name, kind) => [name, [46, 4, (t) => near(kind, { speed: 0.3, age: t, tide: t + 20 })]])),
  ...Object.fromEntries(WORLDS.map((name, kind) => [`${name}-late`, [46, 4, (t) => near(kind, { speed: 0.3, age: t + 184, tide: t + 184, dark: 0.6 })]])),
  // skimming it, at a cruise and then at a burn: the bed of ship and world
  ...Object.fromEntries(WORLDS.map((name, kind) => [`${name}-skim`, [24, 2, (t) => near(kind, { low: 1, speed: t < 13 ? 2.4 : 9.5, burn: +(t >= 13), age: t + 70, tide: t + 70 })]])),
  'redwater-flood': [100, 4, (t) => near(5, { speed: 0.3, age: t + 45, tide: t + 45 })],
  'choir-speeds': [30, 2, (t) => near(3, { speed: 0.5 + 11 * Math.abs(Math.sin(t / 5)), age: 130 + t, tide: 130 + t })],
  // under
  ...Object.fromEntries(WORLDS.map((name, kind) => [`${name}-under`, [18, 9, (t) => near(kind, { speed: 2, deep: t > 5 && t < 15.5 ? 3 : 0, age: t + 3, tide: t + 60 }), { 5: ['splash', 1], 15.5: ['splash', -1] }]])),
  // all the way down the Listening Sea, and what goes round a ship there
  'sea-deep': [70, 8, (t) => near(6, { speed: 2.4, deep: Math.max(0, Math.min(76, (t - 4) * 1.6)), song: t > 56 ? 0.99 * Math.min(1, (t - 56) / 6) : 0, age: t + 3, tide: t + 60 }), { 4: ['splash', 1] }],
  hole: [34, 0, (t) => ({ hole: t < 24 ? Math.min(1, t / 14) : Math.max(0, 1 - (t - 24) / 6), transit: WAY(t - 15) })],
  // the song alone over the same way, at its full loudness (a flight is long under way)
  'hole-song': [34, 0, (t) => ({ dt: t < 0.01 ? 90 : 1 / 60, speed: 60, transit: WAY(t - 15) }), {}, { music: true }],
  events: [24, 0, () => ({}), { 1: ['thud', 0.4], 3.5: ['thud', 1], 6: ['whoosh', 1], 11: ['splash', 1], 14: ['splash', -1], 17: ['chime', 0], 20.5: ['chime', 3] }],
  hurt: [14, 0, (t) => ({ hurry: t > 8 && t < 12 ? 1 : 0 }), { 1: ['hurt', 12], 5: ['hurt', -8] }],
  // the menu, the mute and the journal, at full noise
  pause: [14, 0, () => near(-1, { kind: 7, low: 0.6, speed: 10, burn: 1 }), { 4: ['running', false], 5: ['running', true], 7: ['volume', 0], 8: ['volume', 1], 9.5: ['flight', false], 10.5: ['flight', true] }],
  // everything, with the music
  mix: [40, 3, (t) => near(6, { low: 2, speed: t % 14 > 7 ? 10 : 2.4, burn: +(t % 14 > 7), age: t, tide: t }), { 20: ['splash', 1], 24: ['whoosh', 1], 30: ['chime', 2] }, { music: true }],
  'mix-storm': [40, 3, (t) => near(4, { low: 1, speed: 10, burn: 1, shake: t % 10 > 7 ? 1 : 0, age: t + 170, tide: t + 170 }), { 22: ['thud', 1], 23: ['whoosh', 1] }, { music: true }],
  music: [40, 3, () => ({}), {}, { music: true, mute: true }],
};

/** In the page: a sound whose context renders instead of playing. */
async function render([seconds, flight, events, { music = false, mute = false, volume = 1 } = {}, rate]) {
  let seed = 7;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ctx = new OfflineAudioContext(2, seconds * rate, rate), hold = ctx.suspend.bind(ctx), go = ctx.resume.bind(ctx);
  const song = music ? await ctx.decodeAudioData(await (await fetch('/arcade/ephemeris/music/hearth.mp3')).arrayBuffer()) : null;
  Object.defineProperty(ctx, 'state', { get: () => 'running' });
  ctx.suspend = ctx.resume = async () => {};
  ctx.createMediaElementSource = (player) => { const s = ctx.createBufferSource(); if (song && player.src.includes('hearth')) { s.buffer = song; s.start(); Object.defineProperty(player, 'playbackRate', { set: (v) => s.playbackRate.setValueAtTime(v, ctx.currentTime) }); } return s; };
  window.AudioContext = function AudioContext() { return ctx; };
  window.Audio = function Audio(src) { return { src, paused: false, ended: false, play: async () => {}, pause() {} }; };
  const { createSound } = await import('/sound.js');
  const sound = createSound(), at = new Function(`return (${flight})`)(), due = Object.entries(events).map(([t, call]) => [Number(t), call]).sort((a, b) => a[0] - b[0]);
  const s = { dt: 1 / 60, throttle: 0 };
  let opening = 0, costly = 0;
  const frame = (t) => {
    const began = performance.now();
    Object.assign(s, { speed: 100, low: Infinity, deep: 0, burn: 0, kind: -1, shake: 0, tide: t, age: t, dark: 0, hole: 0, transit: 0 }, at(t));
    if (!mute) sound.air(s);
    while (due.length && due[0][0] <= t) { const [, [name, value]] = due.shift(); sound[name](value); }
    const took = performance.now() - began;
    if (t < 1.5) opening = Math.max(opening, took); else costly = Math.max(costly, took);
  };
  sound.volume(volume);
  sound.flight(true);
  sound.running(true);
  frame(0);
  for (let n = 1; n < seconds * 60 - 1; n++) hold(n / 60).then(() => { frame(n / 60); go(); });
  const began = performance.now(), done = await ctx.startRendering(), took = performance.now() - began;
  const sides = [done.getChannelData(0), done.getChannelData(1)], both = new Float32Array(sides[0].length * 2);
  for (let i = 0; i < sides[0].length; i++) { both[2 * i] = sides[0][i]; both[2 * i + 1] = sides[1][i]; }
  const bytes = new Uint8Array(both.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { data: btoa(text), took, opening, costly };
}

// ---- measuring ----
const db = (x) => 10 * Math.log10(Math.max(1e-12, x));
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let l = 2; l <= n; l <<= 1) for (let k = 0; k < l / 2; k++) {
    const c = Math.cos((-2 * Math.PI * k) / l), s = Math.sin((-2 * Math.PI * k) / l);
    for (let p = k; p < n; p += l) {
      const q = p + l / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
      re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
    }
  }
}
/** The ear's weighting for loudness (ITU-R BS.1770), at 48 kHz. */
function weigh(x) {
  const y = new Float64Array(x.length);
  let a = 0, b = 0, c = 0, d = 0;
  for (let i = 0; i < x.length; i++) {
    const w = x[i] + 1.69065929318241 * a - 0.73248077421585 * b, v = 1.53512485958697 * w - 2.69169618940638 * a + 1.19839281085285 * b;
    b = a; a = w;
    const u = v + 1.99004745483398 * c - 0.99007225036621 * d;
    y[i] = u - 2 * c + d;
    d = c; c = u;
  }
  return y;
}
const BANDS = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000];
function measure(both, skip) {
  const from = Math.floor(skip * RATE), n = both.length / 2, left = new Float64Array(n), right = new Float64Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) { left[i] = both[2 * i]; right[i] = both[2 * i + 1]; peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i])); }
  const power = (x) => { let sum = 0; for (let i = from; i < n; i++) sum += x[i] * x[i]; return sum / (n - from); };
  const mean = (x) => { let sum = 0; for (let i = from; i < n; i++) sum += x[i]; return sum / (n - from); };
  const N = 4096, window = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)), spectrum = new Float64Array(N / 2);
  for (let at = from; at + N <= n; at += N) {
    const re = Float64Array.from(window, (w, i) => w * (left[at + i] + right[at + i]) * 0.5), im = new Float64Array(N);
    fft(re, im);
    for (let i = 1; i < N / 2; i++) spectrum[i] += re[i] * re[i] + im[i] * im[i];
  }
  let sum = 0, moment = 0;
  const bands = new Float64Array(BANDS.length);
  spectrum.forEach((p, i) => { const f = (i * RATE) / N; sum += p; moment += p * f; if (i) bands[Math.min(8, Math.max(0, Math.round(Math.log2(f / 31.25))))] += p; });
  // a click is one sharp bend with nothing like it on either side
  const clicks = [];
  for (const x of [left, right]) {
    const W = 480;
    for (let at = 2; at + W < n; at += W / 2) {
      let most = 0, all = 0, where = 0;
      for (let i = at; i < at + W; i++) { const bend = Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]); all += bend * bend; if (bend > most) { most = bend; where = i; } }
      if (most > 0.004 && most > 11 * Math.sqrt(all / W)) clicks.push([where / RATE, most]);
    }
  }
  let bent = 0;
  for (const x of both) if (Math.abs(x) > 0.55) bent++;
  return {
    // what a laptop or a phone can play of it, and how much of it leans on the limit
    small: db((power(left) + power(right)) / 2) + db(bands.slice(3).reduce((a, b) => a + b, 0) / sum), bent: bent / both.length,
    peak: 2 * db(peak), rms: db((power(left) + power(right)) / 2), lufs: -0.691 + db(power(weigh(left)) + power(weigh(right))),
    centroid: moment / sum, dc: Math.max(Math.abs(mean(left)), Math.abs(mean(right))), bands: [...bands].map((b) => db(b / sum)), clicks,
  };
}
/** A spectrogram, 690 by 230, high notes lifted 3 dB an octave as the ear does. */
const WIDE = 690, TALL = 230;
function picture(both) {
  const n = both.length / 2, brief = n < 12 * RATE, N = brief ? 4096 : 8192, every = (brief ? 1 : 10) * RATE, rgb = Buffer.alloc(WIDE * TALL * 3), window = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const tone = (y) => 30 * 400 ** (1 - y / TALL), marks = [100, 1000, 10000].map((f) => Math.round(TALL * (1 - Math.log(f / 30) / Math.log(400))));
  for (let x = 0; x < WIDE; x++) {
    const at = Math.floor((x / WIDE) * n) - N / 2, re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) if (at + i >= 0 && at + i < n) re[i] = window[i] * (both[2 * (at + i)] + both[2 * (at + i) + 1]) * 0.5;
    fft(re, im);
    const mark = Math.floor((((x + 1) / WIDE) * n) / every) > Math.floor(((x / WIDE) * n) / every);
    for (let y = 0; y < TALL; y++) {
      const a = Math.max(1, Math.floor((tone(y + 1) * N) / RATE)), b = Math.max(a + 1, Math.ceil((tone(y) * N) / RATE));
      let most = 0;
      for (let i = a; i < b; i++) most = Math.max(most, re[i] * re[i] + im[i] * im[i]);
      // 0 at -90 dBFS, 1 at -25
      const v = Math.min(1, Math.max(0, (db(most * (4 / N) ** 2) + 3 * Math.log2(tone(y) / 100) + 90) / 65)), line = mark || marks.includes(y) ? 26 : 0;
      const k = (y * WIDE + x) * 3;
      rgb[k] = Math.min(255, 255 * Math.min(1, v * 1.7 - 0.25 > 0 ? v * 1.7 - 0.25 : 0) + line);
      rgb[k + 1] = Math.min(255, 255 * Math.max(0, v * 1.9 - 0.9) + line);
      rgb[k + 2] = Math.min(255, 255 * (v < 0.4 ? v * 1.6 : Math.max(0, 0.64 - (v - 0.4) * 1.6) + Math.max(0, v - 0.85) * 5) + line);
    }
  }
  return rgb;
}
function sheet(pictures) {
  const rows = Math.ceil(pictures.length / 2), w = WIDE * 2 + 6, h = rows * (TALL + 6), all = Buffer.alloc(w * h * 3, 70);
  pictures.forEach((p, n) => { for (let y = 0; y < TALL; y++) p.copy(all, ((Math.floor(n / 2) * (TALL + 6) + y) * w + (n % 2) * (WIDE + 6)) * 3, y * WIDE * 3, (y + 1) * WIDE * 3); });
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'fatal', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', `${out}/sheet.png`], { input: all });
}
const wav = (both) => {
  const data = Buffer.from(both.buffer), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 8, 28); head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
};

/** In the page, with a context that plays: sleep, blocked audio, no audio, and what is left lying about. */
async function live() {
  const said = [], check = (what, ok, note = '') => said.push([ok, `${what}${note === '' ? '' : ` (${note})`}`]);
  const { createSound } = await import('/sound.js'), Real = window.AudioContext, contexts = [], made = { nodes: 0, going: new Set() };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /** The context's state, given it a moment to get there on a busy machine. */
  const rests = async (want) => { for (let i = 0; i < 40 && contexts[0].state !== want; i++) await wait(50); return contexts[0].state === want; };
  const state = (more) => ({ dt: 1 / 60, speed: 3, low: 4, deep: 0, burn: 0, throttle: 0, kind: 6, shake: 0, tide: 10, age: 10, dark: 0, hole: 0, transit: 0, ...more });
  const songs = [];
  window.Audio = function Audio() { const a = document.createElement('audio'); songs.push(a); return a; };
  for (const name of Object.getOwnPropertyNames(BaseAudioContext.prototype).filter((n) => /^create(?!Buffer$|PeriodicWave)/.test(n))) {
    const plain = BaseAudioContext.prototype[name];
    BaseAudioContext.prototype[name] = function make(...args) { made.nodes++; return plain.apply(this, args); };
  }
  const { start } = AudioScheduledSourceNode.prototype, { start: play } = AudioBufferSourceNode.prototype;
  const follow = (plain) => function begin(...args) { made.going.add(this); this.addEventListener('ended', () => made.going.delete(this)); return plain.apply(this, args); };
  AudioScheduledSourceNode.prototype.start = follow(start);
  AudioBufferSourceNode.prototype.start = follow(play);
  window.AudioContext = class extends Real { constructor(...a) { super(...a); contexts.push(this); } };
  const every = (sound) => { sound.splash(1); sound.thud(1); sound.whoosh(1); sound.chime(2); sound.listen(0.016, 1, 1, 20, -1); };
  const fly = async (sound, seconds, more = {}) => { for (let t = 0; t < seconds; t += 0.016) { sound.air(state({ tide: 10 + t, age: 10 + t, ...more })); await wait(16); } };

  const sound = createSound();
  every(sound);
  sound.air(state());
  check('nothing is made before a flight', !contexts.length);
  sound.running(true);
  sound.flight(true);
  await fly(sound, 1.5);
  check('a flight plays', await rests('running'));
  every(sound);
  sound.running(false);
  check('a pause puts it to sleep', await rests('suspended'));
  sound.air(state());
  sound.running(true);
  check('and it wakes', await rests('running'));
  sound.volume(0);
  check('no volume, no work', await rests('suspended'));
  sound.volume(0.5);
  for (let i = 0; i < 9; i++) sound.running(i % 2 === 0);
  await wait(250);
  check('quick hands leave it as they left it', await rests('running'));
  await fly(sound, 0.5, { kind: -1, low: Infinity, speed: 100 });
  await wait(5000);
  await fly(sound, 4, { kind: -1, low: Infinity, speed: 100 });
  let before = made.nodes;
  await fly(sound, 2, { kind: -1, low: Infinity, speed: 100 });
  check('cruising makes nothing new', made.nodes === before, made.nodes - before);
  const alone = made.going.size;
  for (const kind of [0, 1, 2, 3, 4, 5, 6]) await fly(sound, 0.3, { kind });
  await fly(sound, 13, { kind: -1, low: Infinity, speed: 100 });
  check('the voices of worlds left behind are gone', made.going.size === alone, `${made.going.size} sources, ${alone} before`);
  before = made.nodes;
  await fly(sound, 4, { kind: 2 });
  check('a world makes few things', made.nodes - before < 400, `${made.nodes - before} nodes in its first 4 s`);
  for (let i = 0; i < 6; i++) { sound.flight(false); sound.flight(true); await fly(sound, 0.1, { kind: -1, low: Infinity }); }
  await wait(5000);
  await fly(sound, 1, { kind: -1, low: Infinity });
  check('one flight at a time', made.going.size <= alone, `${made.going.size} sources`);
  // whatever happens in the middle of the hole, the song is right after it
  const space = { kind: -1, low: Infinity }, pitch = () => songs.map((a) => a.playbackRate.toFixed(2)).join(' ');
  await fly(sound, 0.2, { ...space, transit: 0.8 });
  check('in the hole the song runs slow', songs.every((a) => a.playbackRate < 0.6 && !a.preservesPitch), pitch());
  sound.running(false);
  await wait(120);
  sound.running(true);
  sound.air(state({ ...space, transit: 0.8 }));
  check('and after a pause in there still does', songs.every((a) => a.playbackRate < 0.6), pitch());
  sound.volume(0);
  for (const transit of [0.9, 1, 1.5, 0]) sound.air(state({ ...space, transit }));
  sound.volume(0.5);
  check('who has no sound in there finds it at its pitch after', songs.every((a) => a.playbackRate === 1), pitch());
  await fly(sound, 0.1, { ...space, transit: 0.7 });
  sound.flight(false);
  check('nor does a flight left in there leave it slow', songs.every((a) => a.playbackRate === 1), pitch());
  sound.flight(true);
  await fly(sound, 0.1, space);
  sound.air(state({ speed: NaN, low: NaN, deep: undefined, hole: undefined, transit: undefined, shake: undefined }));
  await wait(60);
  check('odd numbers do not stop the game', true);
  sound.flight(false);
  check('the menu is silent', await rests('suspended'));

  window.AudioContext = undefined;
  const deaf = createSound();
  deaf.running(true); deaf.flight(true); deaf.air(state()); every(deaf); deaf.volume(0); deaf.flight(false);
  check('a browser without Web Audio still flies', true);
  window.AudioContext = class { constructor() { throw new Error('blocked'); } };
  const barred = createSound();
  barred.running(true); barred.flight(true); barred.air(state()); every(barred); barred.volume(0); barred.volume(1); barred.flight(false);
  check('and one that refuses', true);
  return said;
}

if (out) mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((resolve) => server.stdout.once('data', (d) => resolve(String(d).trim())));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const names = Object.keys(SCENES).filter((name) =>  !only.length || only.some((o) => (o.endsWith('*') ? name.startsWith(o.slice(0, -1)) : name === o)));
const found = {}, wrong = [];
async function hear(name) {
  const [seconds, skip, flight, events = {}, options = {}] = SCENES[name], page = await browser.newPage();
  page.on('pageerror', (e) => wrong.push(`${name}: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) wrong.push(`${name}: ${m.text()}`); });
  await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));
  // any page of the site will do to load modules from
  await page.goto(`${url}ephemeris.css`);
  const near = `const near = (kind, more = {}) => ({ kind, low: 4, speed: 3, ...more }); const WAY = ${WAY};`;
  const src = `(() => { ${near} const kind = ${WORLDS.findIndex((w) => name.startsWith(w))}; return ${flight}; })()`;
  const { data, took, opening, costly } = await page.evaluate(render, [seconds, src, events, options, RATE]);
  await page.close();
  const bytes = Buffer.from(data, 'base64'), both = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const m = (found[name] = measure(both, skip));
  Object.assign(m, { load: took / (seconds * 1000), opening, costly });
  if (name.startsWith('hole')) m.over = (from, to) => { let sum = 0; for (let i = Math.round(from * RATE) * 2; i < Math.round(to * RATE) * 2; i++) sum += both[i] * both[i]; return db(sum / ((to - from) * RATE * 2)); };
  if (!out) return;
  writeFileSync(`${out}/${name}.wav`, wav(both));
const [from, to] = close[name] ?? [0, seconds];
  m.picture = picture(both.subarray(from * RATE * 2, to * RATE * 2));
}
const queue = [...names];
const behaves = !check ? null : (async () => {
  const page = await browser.newPage();
  await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));
  await page.goto(`${url}ephemeris.css`);
  const said = await page.evaluate(live).catch((e) => [[false, e.message]]);
  for (const [ok, what] of said) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) wrong.push(`FAIL ${what}`); }
})();
await Promise.all([0, 1, 2].map(async () => { for (let name = queue.shift(); name; name = queue.shift()) await hear(name).catch((e) => wrong.push(`${name}: ${e.message}`)); }));
await behaves;
await browser.close();
server.kill();

console.log(`${'scene'.padEnd(16)} peak   rms  LUFS small  centre     dc  bent | ${BANDS.map((b) => String(b).padStart(4)).join('')} | cpu%  open frame clicks`);
for (const name of names.filter((n) => found[n])) {
  const m = found[name];
  console.log(`${name.padEnd(16)}${m.peak.toFixed(1).padStart(5)} ${m.rms.toFixed(1).padStart(5)} ${m.lufs.toFixed(1).padStart(5)} ${m.small.toFixed(1).padStart(5)} ${m.centroid.toFixed(0).padStart(6)} ${m.dc.toFixed(5)} ${(m.bent * 100).toFixed(2)}% |${m.bands.map((b) => b.toFixed(0).padStart(4)).join('')}  | ${(m.load * 100).toFixed(1)} ${m.opening.toFixed(1)}ms ${m.costly.toFixed(1)}ms ${m.clicks.length ? (process.env.CLICKS ? m.clicks : m.clicks.slice(0, 5)).map(([t, v]) => `${t.toFixed(2)}s:${v.toFixed(3)}`).join(' ') + (m.clicks.length > 5 ? ` (${m.clicks.length})` : '') : '-'}`);
}
// ---- what must hold ----
const must = (what, ok) => { if (!ok) wrong.push(`FAIL ${what}`); };
for (const [name, m] of Object.entries(found)) {
  must(`${name} stays under -3 dBFS: ${m.peak.toFixed(1)}`, m.peak < -3);
  must(`${name} has no DC: ${m.dc.toFixed(5)}`, m.dc < 0.0005);
  // embers tick, ropes creak, thunder cracks and clocks strike; nothing else may
  if (/^(cruise|boost|skim|descent|shaken|choir-speeds|hole|pause|library$|redwater$|redwater-late|sea$)/.test(name)) must(`${name} is smooth: ${m.clicks.length} clicks`, !m.clicks.length);
  if (WORLDS.includes(name.replace('-late', ''))) must(`${name} is a bed, not a wall: ${m.rms.toFixed(1)}`, m.rms > -30 && m.rms < -20);
  if (name.endsWith('-skim')) must(`${name} sits with the music: ${m.rms.toFixed(1)}`, m.rms > -24 && m.rms < -18);
}
if (found['hole-song']) {
  // the song is drawn into the hole, and there is quiet; and it comes back as it was
  const { over } = found['hole-song'], { drained } = await import('../web/sound.js'), before = over(6, 15), dark = over(18.1, 19.3), first = over(20, 20.6), after = over(24.5, 33);
  console.log(`the song: ${before.toFixed(1)} dB before, ${over(15.8, 16.4).toFixed(1)} on the way in, ${dark.toFixed(1)} in the dark, ${first.toFixed(1)} from far off, ${after.toFixed(1)} after`);
  must(`the dark is still: ${(dark - before).toFixed(1)} dB under the song`, dark < before - 22);
  must('the song comes back from far off', first < after - 8 && first > dark + 1);
  must(`and is as it was: ${(after - before).toFixed(1)} dB`, Math.abs(after - before) < 4);
  must('it is all there outside', JSON.stringify(drained(0)) === '{"level":1,"bright":20000,"rate":1}' && drained(2).level > 0.99 && drained(2).bright > 19000);
  for (let t = 0; t < 2; t += 0.01) {
    const a = drained(t), b = drained(t + 0.01);
    must(`the song goes and comes evenly at ${t.toFixed(2)}`, t < 0.99 ? b.level <= a.level && b.rate <= a.rate && b.bright < a.bright && a.level - b.level < 0.05 : t > 1 ? b.level >= a.level && b.rate === 1 && b.level - a.level < 0.05 : true);
  }
  must('it sinks by more than an octave', drained(0.99).rate < 0.5 && drained(0.99).rate > 0.25);
}
{
  // the music comes in from far off, and never by a step
  const { swell } = await import('../web/sound.js'), dB = (t) => 20 * Math.log10(swell(t).level);
  must(`the music starts far off: ${dB(0).toFixed(0)} dB`, dB(0) < -24 && swell(0).bright < 800);
  must('and is all there within a minute and a half', dB(90) > -0.1);
  for (let t = 0; t < 90; t++) must(`the music grows evenly at ${t} s`, dB(t + 1) >= dB(t) && dB(t + 1) - dB(t) < 1);
}
/** How far two sounds are apart: dB, over the bands of the ear. */
const apart = (a, b) => Math.sqrt(a.bands.slice(2).reduce((sum, v, i) => sum + (Math.max(-40, v) - Math.max(-40, b.bands[i + 2])) ** 2, 0) / 7);
const both = WORLDS.flatMap((a, i) => WORLDS.slice(i + 1).map((b) => [a, b])).filter((pair) => pair.every((w) => found[w]));
if (both.length) {
  const gaps = both.map(([a, b]) => [apart(found[a], found[b]), `${a} and ${b}`]).sort((p, q) => p[0] - q[0]);
  console.log(`closest worlds: ${gaps.slice(0, 3).map(([d, pair]) => `${pair} ${d.toFixed(1)} dB`).join(', ')}`);
  must(`${gaps[0][1]} differ`, gaps[0][0] > 3);
}
if (out) sheet(names.filter((n) => found[n]).map((n) => found[n].picture));
for (const w of new Set(wrong)) console.log(w);
process.exit(wrong.length ? 1 : 0);
