// What the seven worlds sound like, and the kit every sound of the game is
// made with. Nothing here is recorded: noise is rolled once, a few textures
// are painted into loops, and the rest is oscillators through filters.
//
// Whatever has a pitch keeps to the scale of the music (G A B D E, with C and
// F# passing), so that a bell or a horn may sound at any moment of it.

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const mix = (a, b, k) => a + (b - a) * k;
/** 0 at `a`, 1 at `b`, eased at both ends; `a` may be the larger. */
export const smooth = (x, a, b) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** The frequency of a MIDI note. */
export const hz = (note) => 440 * 2 ** ((note - 69) / 12);
const some = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Loops are made at half rate: nothing in them needs more, and they cost half. */
const RATE = 24000, SECONDS = 8;

const PAINTED = {
  // sparks: dry ticks, most of them tiny
  embers: [9, (dab) => { for (let i = 0; i < 46; i++) dab({ hz: some(1900, 6200), fall: some(0.002, 0.012), level: 0.45 * Math.random() ** 2 + 0.05, pan: some(-0.9, 0.9) }); }],
  // a stream is bubbles: each rings, and rises as it closes
  brook: [8, (dab) => { for (let i = 0; i < 210; i++) { const size = Math.random(); dab({ hz: mix(1500, 380, size), fall: mix(0.012, 0.06, size), rise: 0.004, bend: some(1.1, 1.7), level: mix(0.12, 0.34, size) * some(0.3, 1), pan: some(-0.8, 0.8) }); } }],
  // sand on a hull
  grains: [5, (dab) => { for (let i = 0; i < 900; i++) dab({ hz: some(500, 2600), fall: some(0.002, 0.007), level: 0.32 * Math.random() ** 2 + 0.03, pan: some(-1, 1) }); }],
  // four crickets that never quite agree
  crickets: [11, (dab) => {
    [[4150, 0.62, -0.7], [4480, 0.71, 0.5], [3890, 0.93, 0.85], [4320, 1.18, -0.2]].forEach(([tone, gap, pan], n) => {
      for (let t = some(0, gap); t < 10.8; t += gap * some(0.97, 1.06)) {
        if (Math.sin(t * 0.9 + n * 2) < -0.35) continue;
        for (let p = 0; p < 4; p++) dab({ at: t + p * 0.023, hz: tone, fall: 0.012, rise: 0.004, level: 0.16 + 0.05 * p, pan });
      }
    });
  }],
  // a croak is a run of knocks in a throat, and every throat has its size
  frogs: [13, (dab) => {
    [[430, 25, 9, 1.9, -0.6], [560, 31, 7, 1.37, 0.35], [690, 36, 5, 1.13, 0.8], [505, 28, 8, 2.3, -0.15], [980, 52, 3, 0.83, -0.9]].forEach(([tone, rate, knocks, gap, pan], n) => {
      for (let t = some(0, gap); t < 12.4; t += gap * some(0.94, 1.1)) {
        if (Math.sin(t * 0.62 + n * 1.7) < -0.3) continue;
        for (let k = 0; k < knocks; k++) {
          const level = 0.26 * Math.sin(((k + 0.7) / knocks) * Math.PI) ** 0.6, bend = 1 + 0.02 * k;
          dab({ at: t + k / rate, hz: tone * bend, fall: 0.02, rise: 0.003, level, pan });
          dab({ at: t + k / rate, hz: tone * 2.4 * bend, fall: 0.011, rise: 0.002, level: level * 0.45, pan });
        }
      }
    });
  }],
};

/** What every sound on one context shares: noise, slow drifts, a hall, textures. */
export function createStock(ctx) {
  const mono = () => { const buffer = ctx.createBuffer(1, RATE * SECONDS, RATE); return [buffer, buffer.getChannelData(0)]; };
  /** Noise through a small filter, which has run a while before the loop begins, so that its end meets its start. */
  const noise = (filter) => {
    const [buffer, out] = mono();
    for (let i = 0; i < out.length; i++) out[i] = Math.random() * 2 - 1;
    for (let i = out.length - 9000; i < out.length; i++) filter(out[i]);
    let mean = 0, power = 0;
    for (let i = 0; i < out.length; i++) { const v = (out[i] = filter(out[i])); mean += v; power += v * v; }
    mean /= out.length;
    const level = 0.2 / Math.sqrt(power / out.length - mean * mean);
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - mean) * level;
    return buffer;
  };
  /** A slow wander between 0 and 1: 24 turns a second at full rate, so it is played slowly. */
  const wander = (sharp) => {
    const [buffer, out] = mono(), span = 1000, turns = out.length / span, at = Array.from({ length: turns }, () => Math.random() ** sharp);
    for (let i = 0; i < out.length; i++) {
      const k = Math.floor(i / span), f = (i % span) / span;
      out[i] = mix(at[k], at[(k + 1) % turns], f * f * (3 - 2 * f));
    }
    return buffer;
  };
  /** Paints a texture, a little at each step. */
  function* paint(name) {
    const [seconds, plan] = PAINTED[name], n = seconds * RATE, buffer = ctx.createBuffer(2, n, RATE), left = buffer.getChannelData(0), right = buffer.getChannelData(1), dabs = [];
    plan((dab) => dabs.push(dab));
    let done = 0;
    for (const { at = Math.random() * seconds, hz: tone, fall, rise = 0.0004, bend = 1, level, pan = 0 } of dabs) {
      const from = Math.floor(at * RATE), long = Math.floor((rise + fall * 6) * RATE), up = Math.max(1, rise * RATE), decay = Math.exp(-1 / (fall * RATE));
      const l = level * Math.sqrt((1 - pan) / 2), r = level * Math.sqrt((1 + pan) / 2), turn = (Math.PI * 2 * tone) / RATE, climb = (bend - 1) / (fall * 6 * RATE);
      for (let i = 0, phase = 0, body = 1; i < long; i++) {
        phase += turn * (1 + climb * i);
        if (i > up) body *= decay;
        const v = Math.sin(phase) * body * Math.min(1, i / up), k = (from + i) % n;
        left[k] += v * l;
        right[k] += v * r;
      }
      done += long;
      if (done > 50000) { done = 0; yield; }
    }
    painted[name] = buffer;
  }
  const painted = {}, painting = Object.fromEntries(Object.keys(PAINTED).map((name) => [name, paint(name)]));
  const stock = {
    white: null, pink: null, brown: null,
    /** Slow wanders between 0 and 1; `gust` is mostly calm. */
    drift: null, gust: null,
    /** A room with no walls. There is nothing to hear before it is made. */
    hall: null,
    /** Makes all of it, a few milliseconds a step, so that no frame waits. */
    *make() {
      stock.white = noise((w) => w);
      yield;
      let a = 0, b = 0, c = 0;
      stock.pink = noise((w) => { a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; c = 0.57 * c + w * 1.0527; return a + b + c + w * 0.1848; });
      yield;
      // nothing below 30 Hz: nobody hears it, and it eats the room there is
      let d = 0, e = 0;
      stock.brown = noise((w) => { d = 0.992 * d + w; e += 0.008 * (d - e); return d - e; });
      yield;
      stock.drift = wander(1);
      stock.gust = wander(2.6);
      yield;
      // slow to answer, long, and darker as it goes
      const n = Math.floor(ctx.sampleRate * 3.4), hall = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let side = 0; side < 2; side++) {
        const out = hall.getChannelData(side);
        for (let i = 0, low = 0; i < n; i++) {
          const t = i / n;
          low += (Math.random() * 2 - 1 - low) * mix(0.55, 0.05, Math.sqrt(t));
          out[i] = low * Math.min(1, t * 30) * Math.exp(-5.2 * t) * (1 - t);
        }
        yield;
      }
      stock.hall = hall;
      for (const work of Object.values(painting)) while (!work.next().done) yield;
    },
    /** A loop out of many small damped tones; finished on the spot if it is wanted early. */
    texture(name) {
      while (!painting[name].next().done);
      return painted[name];
    },
  };
  return stock;
}

/** Moves a parameter without a step, and only when that is worth an event. */
export function dial(ctx, param, ease = 0.12) {
  let at = param.value;
  return (value) => {
    if (!Number.isFinite(value) || Math.abs(value - at) <= Math.abs(at) * 0.002 + 1e-5) return;
    at = value;
    param.setTargetAtTime(value, ctx.currentTime, ease);
  };
}

/** Has a node read its parameters once a block, not once a sample: less work, and nobody can tell. */
export function calm(node) {
  for (const name of ['frequency', 'detune', 'Q', 'gain', 'pan']) if (node[name] instanceof AudioParam) node[name].automationRate = 'k-rate';
  return node;
}

/** Tools that build into `out`; `hall` is the reverb, `clear` is heard as it is under water too. */
export function createKit(ctx, stock, out, hall, clear = out) {
  const going = [];
  const wire = (node, to) => { node.connect(to); return node; };
  const run = (buffer, rate) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start(0, Math.random() * buffer.duration);
    going.push(s);
    return s;
  };
  const kit = {
    ctx, stock, out, hall, clear,
    dial: (param, ease) => dial(ctx, param, ease),
    gain(level, to = out) { const g = ctx.createGain(); g.gain.value = level; return wire(g, to); },
    filter(type, tone, q, to = out) { const f = calm(ctx.createBiquadFilter()); f.type = type; f.frequency.value = tone; f.Q.value = q; return wire(f, to); },
    /** Where a sound stands: left to right, and how much of the hall it has. */
    spot(x, wet = 0, dry = 1, to = out) {
      const p = calm(ctx.createStereoPanner());
      p.pan.value = x;
      if (dry === 1) p.connect(to); else p.connect(kit.gain(dry, to));
      if (wet) p.connect(kit.gain(wet, hall));
      return p;
    },
    loop: (buffer, rate, to = out) => wire(run(buffer, rate), to),
    tone(shape, freq, to = out) {
      const o = calm(ctx.createOscillator());
      if (typeof shape === 'string') o.type = shape; else o.setPeriodicWave(shape);
      o.frequency.value = freq;
      o.start();
      going.push(o);
      return wire(o, to);
    },
    /** One slow wander, to lean on any number of parameters. */
    sway(rate, buffer = stock.drift) {
      const source = run(buffer, rate);
      return (param, depth) => { const g = kit.gain(depth, param); source.connect(g); return g.gain; };
    },
    wave: (...partials) => ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials])),

    // ---- one-shots: they rise, ring away, and are gone ----
    /** A gain that opens over `rise`, stays for `hold` and falls to nothing; the source to go through it. */
    once(source, { at = 0, rise = 0.004, hold = 0, fall = 1, level = 0.1, to = out }) {
      const from = ctx.currentTime + at, g = ctx.createGain();
      g.gain.setValueAtTime(0, from);
      g.gain.linearRampToValueAtTime(level, from + rise);
      g.gain.setTargetAtTime(0, from + rise + hold, fall / 5);
      g.connect(to);
      source.connect(g);
      if (source.buffer) source.start(from, Math.random() * source.buffer.duration * 0.9); else source.start(from);
      source.stop(from + rise + hold + fall * 1.7);
    },
    ring(freq, shape) {
      const o = ctx.createOscillator(), from = ctx.currentTime + (shape.at ?? 0);
      if (typeof shape.type === 'object') o.setPeriodicWave(shape.type); else o.type = shape.type ?? 'sine';
      o.frequency.setValueAtTime(freq, from);
      if (shape.bend) o.frequency.exponentialRampToValueAtTime(freq * shape.bend, from + (shape.over ?? shape.fall));
      kit.once(o, shape);
    },
    /** A breath of noise through a filter that moves. */
    puff(shape) {
      const { buffer = stock.pink, type = 'bandpass', from: a, till = a, q = 0.7, over = shape.fall, to = out } = shape;
      const s = ctx.createBufferSource(), f = calm(ctx.createBiquadFilter()), from = ctx.currentTime + (shape.at ?? 0);
      s.buffer = buffer;
      s.loop = true;
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(a, from);
      f.frequency.exponentialRampToValueAtTime(till, from + over);
      f.connect(to);
      kit.once(s, { ...shape, to: f });
    },
    /** Partials as [ratio, level, seconds, beats a second]. */
    bell(freq, partials, { at = 0, level = 0.1, to = out, rise = 0.003 }) {
      for (const [ratio, loud, fall, beat] of partials) {
        kit.ring(freq * ratio + (beat ?? 0) / 2, { at, rise, fall, level: level * loud * (beat ? 0.6 : 1), to });
        if (beat) kit.ring(freq * ratio - beat / 2, { at, rise, fall: fall * 0.9, level: level * loud * 0.5, to });
      }
    },
    /** Something dry under load: a slow buzz that slips, through the body it rubs on. */
    creak({ at = 0, from: a, till, seconds, body, level, to = out }) {
      const o = ctx.createOscillator(), start = ctx.currentTime + at, sum = kit.gain(5, kit.filter('lowpass', 1900, 0.4, to));
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(a, start);
      for (let t = 0.12; t < seconds; t += some(0.1, 0.24)) o.frequency.linearRampToValueAtTime(mix(a, till, t / seconds) * some(0.86, 1.16), start + t);
      const wood = body.map((tone, i) => kit.filter('bandpass', tone, 9, kit.gain(1 / (i + 1), sum)));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(level, start + seconds * 0.3);
      g.gain.linearRampToValueAtTime(level * 0.35, start + seconds * 0.55);
      g.gain.linearRampToValueAtTime(level * 0.8, start + seconds * 0.75);
      g.gain.linearRampToValueAtTime(0, start + seconds);
      for (const w of wood) g.connect(w);
      o.connect(g);
      o.start(start);
      o.stop(start + seconds + 0.02);
    },
    /** Stops what loops, `after` some seconds. What was struck rings out. */
    end(after = 0) { for (const s of going) s.stop(ctx.currentTime + after); going.length = 0; },
  };
  return kit;
}

/** True once each time `age` passes a multiple of `seconds` (and `from` more), but not for one long past. */
function every(seconds, from = 0) {
  let last = null;
  return (age) => {
    const n = Math.floor((age - from) / seconds), due = n !== last && age - from - n * seconds < 0.8;
    last = n;
    return due;
  };
}
/** True now and then: `a` to `b` seconds apart. */
function sometimes(a, b) {
  let left = some(0, b);
  return (dt, pace = 1) => {
    left -= dt * pace;
    if (left > 0) return false;
    left = some(a, b);
    return true;
  };
}

// ---- the worlds ----
// Each builds what always sounds, and returns what to do some 25 times a
// second: `s` as air() has it, `pace` how fast the ship is for where it is.

/** Cinder Sound: a furnace nobody feeds, and the bell that cracked in it. */
function cinder(k) {
  const breath = k.sway(0.012), flicker = k.sway(0.42);
  const roar = k.gain(0.1), flame = k.gain(0.08), under = k.filter('lowpass', 130, 0.6, roar);
  k.loop(k.stock.brown, 0.9, under);
  k.loop(k.stock.pink, 0.8, k.filter('bandpass', 330, 0.7, flame));
  breath(roar.gain, 0.12);
  breath(under.frequency, 90);
  flicker(flame.gain, 0.16);
  const draught = k.dial(under.frequency, 0.6), fire = k.dial(roar.gain, 0.6);
  const embers = k.gain(0.2, k.spot(0, 0.12)), spark = k.dial(embers.gain, 0.5);
  k.loop(k.stock.texture('embers'), 1, embers);
  k.loop(k.stock.texture('embers'), 0.73, embers);
  const toll = every(30);
  let held = 0;
  const crack = [[0.5, 0.75, 15, 0.35], [1, 1, 11, 0.9], [1.19, 0.6, 7.5, 1.7], [1.5, 0.22, 5, 2.6], [2, 0.6, 5, 3.4], [2.53, 0.24, 3, 4.7], [3.01, 0.2, 2.1, 6.1], [4.17, 0.12, 1.2, 8.3]];
  return (s, dt) => {
    // it draws harder as the day goes, and holds its breath while the bell speaks
    held = Math.max(0, held - dt);
    const breathing = 1 - 0.6 * Math.min(1, held);
    spark(mix(0.12, 0.34, s.tide / 240));
    draught(mix(110, 250, s.tide / 240) * breathing);
    fire(mix(0.07, 0.14, s.tide / 240) * breathing);
    if (!toll(s.age)) return;
    held = 4;
    // a little flatter, and more broken, with every toll of the day
    const wear = s.tide / 240, to = k.spot(-0.25, 0.5), note = hz(52 - 0.7 * wear);
    k.bell(note, crack.map(([r, l, f, b]) => [r, l, f * (1 - 0.25 * wear), b * (1 + 0.8 * wear)]), { level: 0.19, to });
    k.puff({ buffer: k.stock.white, from: 2400, till: 700, q: 1.2, rise: 0.002, fall: 0.09, level: 0.5, to });
    // the two lips of the crack, buzzing on each other
    k.ring(note, { type: 'sawtooth', rise: 0.01, fall: 0.8 + wear, level: 0.12 + 0.14 * wear, to: k.filter('bandpass', 1500, 2.2, to) });
  };
}

/** The Sunken Dial: a clock the size of a country, running down under sand. */
function sunken(k) {
  const breath = k.sway(0.011, k.stock.gust), across = k.sway(0.008);
  const hiss = k.gain(0.03);
  const lane = k.spot(-0.6), pour = k.gain(0.04, lane);
  k.loop(k.stock.white, 0.93, k.filter('bandpass', 3600, 0.5, hiss));
  k.loop(k.stock.pink, 1, k.filter('bandpass', 900, 0.5, pour));
  breath(hiss.gain, 0.12);
  breath(pour.gain, 0.24);
  across(lane.pan, 1.2);
  const deep = k.gain(0.1);
  k.loop(k.stock.brown, 0.5, k.filter('lowpass', 85, 0.7, deep));
  const strike = every(60), groan = sometimes(9, 17);
  let left = 1, beat = 0;
  const works = k.filter('lowpass', 2600, 0.5, k.spot(0, 0.5, 0.8));
  return (s, dt) => {
    left -= dt;
    if (left <= 0) {
      // the escapement: it lets go a little later each time
      left += mix(1.5, 2.6, s.tide / 240);
      const tock = beat++ % 2, tone = tock ? 610 : 820;
      k.ring(tone, { fall: 0.14, level: 0.16, to: works });
      k.ring(tone * 2.76, { fall: 0.06, level: 0.08, to: works });
      k.ring(tock ? 122 : 146, { fall: 0.22, level: 0.16, to: works });
      k.puff({ buffer: k.stock.white, from: 2200, q: 1, rise: 0.001, fall: 0.03, level: 0.3, to: works });
      // and the wheels it frees
      if (beat % 4 === 0) for (let i = 1; i < 6; i++) k.ring(tone * 1.9, { at: 0.14 + i * 0.075, fall: 0.04, level: 0.045 * (1 - i * 0.13), to: works });
    }
    if (groan(dt)) k.creak({ from: some(17, 24), till: some(30, 44), seconds: some(1.8, 3.4), body: [196, 330, 587], level: 0.5, to: k.spot(some(-0.7, 0.7), 0.6, 0.7) });
    if (strike(s.age)) {
      const to = k.spot(0, 0.55);
      k.bell(hz(31), [[1, 1, 13, 0.3], [2, 0.8, 11, 0.5], [2.98, 0.5, 8, 0.8], [4.02, 0.28, 6, 1.1], [5.43, 0.2, 4], [6.8, 0.12, 2.6], [9.2, 0.07, 1.4]], { level: 0.2, to, rise: 0.012 });
      k.puff({ type: 'lowpass', buffer: k.stock.brown, from: 400, till: 90, rise: 0.004, fall: 0.5, level: 1, to });
      // the dunes answer
      k.puff({ buffer: k.stock.white, at: 0.4, from: 2600, till: 4200, q: 0.6, rise: 1.6, fall: 4, level: 0.16, to });
    }
  };
}

/** The Seed Library: leaves, and what lives under them. */
function library(k) {
  for (const x of [-0.7, 0.7]) {
    const leaves = k.gain(0.02, k.spot(x)), rustle = k.sway(some(0.28, 0.4), k.stock.gust), air = k.sway(some(0.01, 0.014), k.stock.gust);
    k.loop(k.stock.pink, some(0.9, 1.1), k.filter('bandpass', 2300, 0.45, leaves));
    // a breeze comes through, and each tree shakes it off in its own time
    air(leaves.gain, 0.12);
    rustle(leaves.gain, 0.09);
  }
  const body = k.gain(0.03), sigh = k.sway(0.012);
  k.loop(k.stock.pink, 0.7, k.filter('bandpass', 420, 0.6, body));
  sigh(body.gain, 0.1);
  const crickets = k.gain(0), frogs = k.gain(0), far = k.gain(0, k.spot(0.3, 0.4, 0.6));
  k.loop(k.stock.texture('crickets'), 1, crickets);
  k.loop(k.stock.texture('frogs'), 1, k.filter('lowpass', 2600, 0.5, frogs));
  // the same pond again, further off and slower: it does not repeat in an hour
  k.loop(k.stock.texture('frogs'), 0.77, k.filter('lowpass', 1200, 0.5, far));
  const [insects, pond, beyond] = [crickets, frogs, far].map((g) => k.dial(g.gain, 0.8));
  const pod = sometimes(2.2, 6.5), notes = [67, 69, 71, 74, 76, 79, 81, 83];
  const glass = [[1, 1, 2.8, 0.7], [2.32, 0.34, 1.6], [4.25, 0.18, 0.8], [6.6, 0.08, 0.35]];
  return (s, dt, pace) => {
    // by the clock, unless the page knows where the sun is
    const night = s.night ?? Math.max(s.dark, smooth(s.tide, 130, 200));
    insects(mix(0.09, 0.3, night));
    pond(0.5 * night);
    beyond(0.42 * night);
    if (!pod(dt, 1 + pace)) return;
    // one ripe pod sets off its neighbours
    const to = k.spot(some(-0.8, 0.8), 0.6, 0.8), n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0, at = 0; i < n; i++, at += some(0.1, 0.32)) k.bell(hz(pick(notes)), glass, { at, level: 0.1 / (1 + 0.5 * i), rise: 0.006, to });
  };
}

/** The Blue Choir: ice that sings the ship's speed back, a voice more every forty seconds. */
function choir(k) {
  const glass = k.wave(1, 0.1, 0.05, 0.012, 0.016), scale = [];
  for (let octave = 43; octave < 96; octave += 12) for (const step of [0, 2, 4, 7, 9]) scale.push(octave + step);
  const singers = [0, 3, 5, 7, 11].map((above, i) => {
    const to = k.gain(0, k.spot([0, -0.6, 0.6, -0.3, 0.3][i], 0.55, 0.75)), bow = k.sway(0.009 + 0.0023 * i), wet = k.sway(0.21 + 0.03 * i);
    const breath = k.gain(0.12, to);
    bow(breath.gain, 1.1);
    wet(breath.gain, 0.16);
    const one = k.tone(glass, hz(scale[above]), breath), two = k.tone('sine', hz(scale[above]), k.gain(0.5, breath));
    two.detune.value = 5 - i;
    // the high ones find the note first
    const ease = 0.5 - 0.07 * i;
    return { above, level: k.dial(to.gain, 1.2), one: k.dial(one.frequency, ease), two: k.dial(two.frequency, ease * 1.3) };
  });
  const wind = k.gain(0.01), howl = k.sway(0.012, k.stock.gust);
  k.loop(k.stock.pink, 1, k.filter('bandpass', 1300, 0.8, wind));
  howl(wind.gain, 0.16);
  const crack = sometimes(6, 16);
  // beside a spire: its own note, and the ship's, a little under or over it. The
  // two beat against each other, slower the nearer they are, and lie still on it
  const beside = k.gain(0, k.spot(0, 0.45, 0.6)), near = k.dial(beside.gain, 0.3);
  const spire = k.dial(k.tone(glass, 392, k.gain(0.5, beside)).frequency, 0.05), ship = k.dial(k.tone(glass, 392, k.gain(0.5, beside)).frequency, 0.08);
  // by number: the seven forks, the pieces that hang on the high note, the organ
  const own = [67, 69, 86, 71, 74, 76, 86, 86, 0];
  let step = 0;
  return (s, dt, pace) => {
    const which = Math.floor(s.song || 0), by = (s.song || 0) - which;
    near(by > 0 ? 0.2 * by * by : 0);
    if (by > 0 && which < 8) {
      spire(hz(own[which]));
      ship(hz(own[which] + 0.62 * s.wrong));
    } else if (by > 0) {
      // the organ gives back whatever speed goes by
      const at = scale[Math.max(0, Math.min(scale.length - 1, Math.round((s.speed - 1.8) * 2)))];
      spire(hz(at));
      ship(hz(at + 12.04));
    }
    // the chord moves by steps of the scale, and holds on to the one it has
    const want = pace * 9;
    if (Math.abs(want - step) > 0.65) step = Math.min(9, Math.round(want));
    for (let i = 0; i < singers.length; i++) {
      const v = singers[i], freq = hz(scale[v.above + step]);
      v.one(freq);
      v.two(freq);
      v.level((0.13 / (1 + 0.24 * i)) * (i < 2 ? 1 : smooth(s.tide, (i - 2) * 40, (i - 2) * 40 + 30)));
    }
    if (!crack(dt, 1 + s.tide / 160)) return;
    // a crack runs through a lake of ice, the high notes ahead of the low
    const to = k.spot(some(-0.9, 0.9), 0.8, 0.55), size = some(0.4, 1);
    k.ring(some(2600, 4200), { bend: 0.09, over: 0.16 * size, rise: 0.001, fall: 0.3 * size, level: 0.12, to });
    k.ring(some(1500, 2200), { at: 0.07, bend: 0.11, over: 0.3 * size, rise: 0.001, fall: 0.5 * size, level: 0.09, to });
    k.puff({ buffer: k.stock.brown, type: 'lowpass', from: 300, till: 70, rise: 0.003, fall: 0.9 * size, level: 0.5 * size, to });
  };
}

/** Thunder, 0 far to 1 overhead. */
function thunder(k, near) {
  const to = k.spot(some(-0.7, 0.7), mix(0.5, 0.3, near)), n = 4 + Math.floor(some(0, 4));
  if (near > 0.55) for (let i = 0; i < 3; i++) k.puff({ buffer: k.stock.white, type: 'highpass', from: 1400, till: 500, at: i * some(0.05, 0.09), rise: 0.002, fall: 0.16, level: 0.32 * near, to });
  for (let i = 0, at = near > 0.55 ? 0.03 : 0; i < n; i++, at += some(0.18, 0.75)) {
    k.puff({ buffer: k.stock.brown, type: 'lowpass', at, from: mix(170, 900, near) * some(0.7, 1.2), till: 60, rise: mix(0.35, 0.02, near) * some(0.6, 1.4), fall: some(1.2, 2.8), level: mix(0.35, 0.95, near) * some(0.5, 1) / (1 + 0.35 * i), to });
  }
}

/** Storm Anchorage: gusts, and every rope of a harbor hung in them. */
function storm(k) {
  const gust = k.sway(0.019, k.stock.gust), calm = k.sway(0.011);
  for (const [x, tone, rate] of [[-0.7, 340, 0.85], [0.7, 460, 1.1]]) {
    const g = k.gain(0.06, k.spot(x)), f = k.filter('bandpass', tone, 0.6, g);
    k.loop(k.stock.pink, rate, f);
    gust(g.gain, 0.55);
    calm(g.gain, 0.14);
    gust(f.frequency, 520);
  }
  const low = k.gain(0.08);
  k.loop(k.stock.brown, 0.7, k.filter('lowpass', 120, 0.5, low));
  gust(low.gain, 0.32);
  // shrouds: each takes its own part of the gust, and slides up with it
  for (const [note, x, rate, much] of [[74, -0.5, 0.061, 3.4], [79, 0.4, 0.047, 2.6], [83, 0.85, 0.083, 1.7], [67, -0.9, 0.039, 3.6]]) {
    const g = k.gain(0, k.spot(x, 0.35)), f = k.filter('bandpass', hz(note), 38, g), own = k.sway(rate, k.stock.gust);
    k.loop(k.stock.pink, 1, f);
    own(g.gain, much);
    own(f.detune, 260);
    k.sway(0.3)(f.detune, 45);
  }
  const rope = sometimes(3, 8), roll = sometimes(9, 20);
  let shaken = false;
  return (s, dt) => {
    if (rope(dt)) k.creak({ from: some(26, 40), till: some(44, 78), seconds: some(0.7, 1.9), body: [some(380, 460), some(760, 900), some(1300, 1600)], level: 0.36, to: k.spot(some(-0.9, 0.9), 0.25) });
    const hit = s.shake > 0.5 && !shaken;
    shaken = s.shake > (shaken ? 0.3 : 0.5);
    if (roll(dt, 1 + s.tide / 140) || hit) thunder(k, hit ? 1 : Math.random() ** mix(2.4, 1.1, s.tide / 240));
  };
}

/** Redwater: wind over the bowls on the roofs, until the river comes back. */
function redwater(k) {
  const dry = k.gain(0.03), breath = k.sway(0.013, k.stock.gust);
  k.loop(k.stock.pink, 1, k.filter('bandpass', 720, 0.45, dry));
  breath(dry.gain, 0.2);
  const jars = k.gain(1);
  for (const [note, x, rate] of [[55, -0.65, 0.052], [59, 0.5, 0.043], [62, -0.2, 0.066], [67, 0.8, 0.037]]) {
    const g = k.gain(0, k.spot(x, 0.4, 1, jars)), blow = k.sway(rate, k.stock.gust);
    // the breath, and the note it finds in the neck
    k.loop(k.stock.pink, 1, k.filter('bandpass', hz(note), 60, k.gain(1.7, g)));
    k.loop(k.stock.pink, 0.9, k.filter('bandpass', hz(note), 60, k.gain(1.2, g)));
    k.loop(k.stock.pink, 1.1, k.filter('bandpass', hz(note) * 3.1, 12, k.gain(0.08, g)));
    blow(g.gain, 2.6);
  }
  const place = k.spot(-0.8, 0.12), flood = k.gain(0, place), lid = k.filter('lowpass', 90, 0.4, flood), churn = k.sway(0.35);
  const body = k.gain(0.75, lid);
  churn(body.gain, 0.5);
  k.loop(k.stock.brown, 1, body);
  k.loop(k.stock.pink, 1, k.gain(0.7, lid));
  const river = k.gain(0), running = k.gain(0.5, river);
  k.loop(k.stock.texture('brook'), 1, running);
  k.loop(k.stock.texture('brook'), 0.62, running);
  k.loop(k.stock.pink, 1, k.filter('bandpass', 820, 0.5, k.gain(0.35, river)));
  const roar = k.dial(flood.gain, 0.6), bright = k.dial(lid.frequency, 0.6), side = k.dial(place.pan, 0.8), water = k.dial(river.gain, 0.8), wind = k.dial(jars.gain, 0.8);
  return (s) => {
    // it is heard long before it comes, and is gone sooner
    const coming = smooth(s.tide, 50, 96), going = smooth(s.tide, 100, 138), here = coming * coming * (1 - going);
    roar(0.36 * here + 0.03 * coming * (1 - going));
    bright(90 + 1500 * here * here);
    side(mix(-0.8, 0.8, smooth(s.tide, 76, 124)));
    water(0.8 * smooth(s.tide, 92, 128));
    // half the bowls are full now: they no longer sing
    wind(mix(1, 0.4, smooth(s.tide, 80, 110)));
  };
}

/** A horn that is breath and brass, and lets its note drop as the air runs out. */
function horn(k, note, { at, level, x, wet, dry, dull }) {
  const { ctx } = k, from = ctx.currentTime + at, to = k.filter('lowpass', dull, 0.7, k.spot(x, wet, dry));
  for (const [type, ratio, loud] of [['sawtooth', 1, 0.6], ['sawtooth', 1.004, 0.5], ['triangle', 0.5, 0.7]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz(note) * ratio * 0.985, from);
    o.frequency.linearRampToValueAtTime(hz(note) * ratio, from + 0.5);
    o.frequency.setValueAtTime(hz(note) * ratio, from + 2.5);
    o.frequency.exponentialRampToValueAtTime(hz(note - 4) * ratio, from + 3);
    k.once(o, { at, rise: 0.35, hold: 2.2, fall: 0.9, level: level * loud, to });
  }
}

/** The Listening Sea: swell, two horns that keep each other company, and a ping. Under it,
 *  going down: the crackle of a reef, somebody singing far off, and then the dark, which
 *  is a note too low to be sure of, and at times something large. */
function sea(k) {
  const waves = [[-0.6, 0.11, 0.9], [0.6, 0.083, 1.1]].map(([x, rate, tint]) => {
    const g = k.gain(0.17, k.spot(x)), f = k.filter('lowpass', 420, 0.3, g), foam = k.gain(0.03, k.spot(-x));
    k.loop(k.stock.pink, tint, f);
    k.loop(k.stock.white, tint, k.filter('bandpass', 2600, 0.4, foam));
    const lift = k.tone('sine', rate, k.gain(0.14, g.gain));
    lift.connect(k.gain(170, f.frequency));
    lift.connect(k.gain(0.025, foam.gain));
    k.sway(0.05)(g.gain, 0.12);
    return k.dial(f.frequency, 1);
  });
  const ping = every(11), call = every(44, 5.5), town = sometimes(2.6, 5.4);
  // what is heard under water is heard past the lid that is on the rest
  const reef = k.gain(0, k.clear), dark = k.gain(0, k.clear), beast = k.gain(0, k.clear);
  k.loop(k.stock.texture('embers'), 1.3, k.filter('bandpass', 3400, 0.5, k.gain(0.9, reef)));
  k.loop(k.stock.texture('embers'), 0.83, k.filter('bandpass', 2100, 0.6, k.gain(0.7, k.spot(-0.5, 0, 1, reef))));
  for (const [tone, level] of [[hz(31), 0.3], [hz(31) * 1.007, 0.2], [hz(38), 0.12]]) k.tone('sine', tone, k.gain(level, dark));
  k.loop(k.stock.brown, 0.4, k.filter('lowpass', 110, 0.6, k.gain(0.5, dark)));
  const throat = k.filter('lowpass', 150, 3, beast);
  for (const tone of [hz(28), hz(28) * 1.012]) k.tone('sawtooth', tone, k.gain(0.3, throat));
  k.sway(0.4)(throat.frequency, 120);
  const reefs = k.dial(reef.gain, 0.6), darks = k.dial(dark.gain, 1.5), beasts = k.dial(beast.gain, 1.2);
  const singer = sometimes(9, 21), groan = sometimes(7, 13);
  /** One phrase of a whale: long slides, each from where the last left off. */
  const sing = (deep) => {
    let at = 0, note = pick([55, 59, 62]);
    const x = some(-0.8, 0.8), to = k.spot(x, 0.95, 0.35, k.clear);
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
      const next = pick([50, 52, 55, 57, 59, 62, 64]), long = some(0.9, 2.3), from = k.ctx.currentTime + at, o = k.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz(note), from);
      o.frequency.exponentialRampToValueAtTime(hz(next) * some(0.99, 1.01), from + long * 0.8);
      k.once(o, { at, rise: long * 0.3, hold: long * 0.35, fall: long * 0.6, level: 0.07 * smooth(deep, 2, 9), to });
      at += long + some(0.1, 0.7);
      note = next;
    }
  };
  return (s, dt) => {
    // the tide goes out: the swell with it
    const out = smooth(s.tide, 60, 230), deep = s.deep || 0, near = s.song || 0;
    for (const w of waves) w(mix(460, 250, out) * mix(1, 0.4, smooth(deep, 3, 30)));
    reefs(0.2 * smooth(deep, 0.3, 2) * (1 - smooth(deep, 11, 26)));
    darks(0.3 * smooth(deep, 26, 66));
    beasts(0.3 * near * near);
    if (deep > 3 && deep < 60 && singer(dt)) sing(deep);
    if (near > 0.4 && groan(dt)) k.ring(hz(pick([31, 35, 38])), { type: 'sawtooth', rise: 0.8, hold: 1.2, fall: 2.6, bend: 0.72, over: 3, level: 0.11 * near, to: k.filter('lowpass', 240, 2, k.spot(some(-0.7, 0.7), 0.9, 0.6, k.clear)) });
    if (ping(s.age)) {
      // it comes back later and later, and lower and lower
      let level = 0.19, tone = hz(86);
      for (const at of [0, 0.9, 2.1, 3.6]) {
        const to = k.spot(at ? some(-0.8, 0.8) : 0, 0.8, at ? 0.5 : 1, k.clear);
        k.ring(tone, { at, rise: 0.006, hold: 0.05, fall: 1.1, level, to });
        k.ring(tone * 2.005, { at, rise: 0.006, fall: 0.3, level: level * 0.16, to });
        level *= 0.42;
        tone *= 0.945;
      }
    }
    if (call(s.age)) {
      horn(k, 47, { at: 0, level: 0.24, x: -0.7, wet: 0.5, dry: 0.7, dull: 420 });
      horn(k, 40, { at: 5.2, level: 0.22, x: 0.85, wet: 0.7, dry: 0.35, dull: 260 });
    }
    // the bell of the town, rocked by hand of the sea once its roof is out
    if (town(dt) && s.tide > 165) k.bell(hz(71), [[0.5, 0.5, 4], [1, 1, 3.4, 0.6], [1.2, 0.5, 2.2], [2.01, 0.4, 1.4], [2.9, 0.16, 0.7]], { level: 0.05 * smooth(s.tide, 160, 200) * some(0.5, 1), to: k.spot(0.45, 0.6, 0.6) });
  };
}

const VOICES = [cinder, sunken, library, choir, storm, redwater, sea];
/** Evens the worlds out, so that none is louder than its neighbours. */
const LOUD = [1.35, 1.2, 1.65, 0.95, 0.95, 1.35, 1.1];

/** Under each world's flood: how much of the world still gets through (Hz), and what rubs on the hull. */
export const UNDER = [
  { lid: 420, texture: 'brook', rate: 0.32, dull: 500, level: 0.9 },
  { lid: 380, texture: 'grains', rate: 0.8, dull: 1700, level: 0.8 },
  { lid: 620, texture: 'brook', rate: 0.8, dull: 1100, level: 0.6 },
  { lid: 700, texture: 'brook', rate: 1.2, dull: 1800, level: 0.35 },
  { lid: 2400, texture: 'grains', rate: 1.6, dull: 3200, level: 0.12 },
  { lid: 520, texture: 'brook', rate: 0.6, dull: 1000, level: 0.8 },
  { lid: 460, texture: 'brook', rate: 0.5, dull: 900, level: 0.7 },
];

/** The voice of world `kind`, silent until its first step. */
export function createVoice(ctx, stock, kind, out, hall, clear) {
  const level = ctx.createGain(), send = ctx.createGain(), hull = ctx.createGain(), own = ctx.createGain();
  level.gain.value = send.gain.value = hull.gain.value = 0;
  own.gain.value = LOUD[kind];
  own.connect(level).connect(out);
  send.connect(hall);
  hull.connect(clear);
  const k = createKit(ctx, stock, own, send, hull), step = VOICES[kind](k), below = UNDER[kind];
  const rub = k.gain(0, clear), dials = [level, send, hull].map((g) => dial(ctx, g.gain, 0.4)), rubbing = dial(ctx, rub.gain, 0.12);
  const grit = k.gain(0.5, rub);
  k.sway(0.12)(grit.gain, 1);
  k.loop(stock.texture(below.texture), below.rate, k.filter('lowpass', below.dull, 0.5, grit));
  return {
    kind,
    /** Seconds since it was last near. */
    quiet: 0,
    /** `near` is 0 to 1; the rest is as the worlds have it. */
    step(s, dt, pace, near) {
      this.quiet = near > 0 ? 0 : this.quiet + dt;
      for (const d of dials) d(near);
      rubbing(below.level * smooth(s.deep, 0, 0.5) * (0.5 + 0.5 * pace));
      if (near > 0.02) step(s, dt, pace);
    },
    end: k.end,
  };
}
