// The Signal Between Us: a flight theme that gives way to nightfall for the
// last 70 seconds, and a two-note call for each find. Round it, what the ship
// hears: its engine, the air, what it dives into, a black hole, and the voice
// of the world below (voices.js).
import { UNDER, calm, clamp01, createKit, createStock, createVoice, dial, hz, mix, smooth } from './voices.js';

const NIGHTFALL_AT = 170, FADE = 6;
/** Seconds of flight until the music is all there. It comes in from far off: hardly
 *  heard and without its brightness, and both grow together. */
const BUILD = 75;
/** How loud it is after `t` seconds, 0 to 1, and up to which note it is heard. */
export const swell = (t) => { const u = clamp01(t / BUILD); return { level: 10 ** ((-30 * (1 - u) ** 1.6) / 20), bright: 420 * (18000 / 420) ** u }; };
/** What a black hole leaves of the music: how loud, up to which note, and how fast it
 *  runs. `through` is 0 outside it. To 1 the song is drawn in after the light: it
 *  slows, sinks and dulls. At 1 it is dark, and still. From there to 2 it comes back
 *  from far off, at its own pitch. (Under a quarter of its speed Firefox plays nothing) */
export function drained(through) {
  const u = clamp01(through), w = clamp01(through - 1);
  if (through > 1) return { level: 10 ** ((-34 * (1 - w) ** 1.5) / 20) * smooth(w, 0, 0.15), bright: 380 * (20000 / 380) ** w, rate: 1 };
  return { level: (1 - smooth(u, 0.05, 1)) ** 1.3, bright: 20000 * (190 / 20000) ** (u ** 0.8), rate: through === 1 ? 1 : 2 ** (-1.9 * u ** 1.4) };
}
const CALLS = [[330, 494], [247, 220], [659, 494], [392, 330], [440, 659]];

export function createSound() {
  let ctx, master, desk, scene, resting, tracks = [], volume = 0.55, active = false, running = false, elapsed = 0, blended = null, callIn = 0, last = -1, retry = 0, broken = false, flown = 0, rise = null, through = 0, clocked = false, rate = 1;
  const audible = () => active && running && volume > 0;
  function score() {
    const night = Math.max(0, elapsed - NIGHTFALL_AT), blend = Math.min(1, night / FADE);
    if (blend === blended) return;
    const [flight, dusk] = tracks;
    if (!blended) {
      flight.player.loop = dusk.player.loop = night === 0;
      dusk.player.currentTime = night;
    }
    if (blended === null) flight.player.currentTime = blend < 1 ? elapsed : 0;
    [0.62 * Math.sqrt(1 - blend), 0.59 * Math.sqrt(blend)].forEach((level, i) => {
      if (blended === null) tracks[i].gain.gain.value = level;
      else tracks[i].gain.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
    });
    blended = blend;
  }
  /** The tracks run as fast as the hole lets them, whoever is listening. */
  function pace() {
    const want = drained(through).rate;
    if (Math.abs(want - rate) < 0.002 && want !== 1 || want === rate) return;
    rate = want;
    for (const { player } of tracks) player.playbackRate = rate;
  }
  /** Goes on at this place of the song, which is that of the clock again when the ship
   *  comes out: the way there takes longer than the clock says. */
  function catchUp() {
    if (!clocked || !tracks.length) return;
    const night = elapsed - NIGHTFALL_AT;
    tracks[night > 0 ? 1 : 0].player.currentTime = Math.max(0, (night > 0 ? night : elapsed) - 5);
  }
  function sync() {
    if (!audible()) {
      if (!ctx || resting) return;
      // silent first, asleep after: a sound cut short clicks
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      resting = setTimeout(() => {
        resting = 0;
        for (const { player } of tracks) player.pause();
        ctx.suspend().catch(() => {});
      }, 70);
      return;
    }
    if (!window.AudioContext) return;
    clearTimeout(resting);
    resting = 0;
    if (!ctx) {
      // a browser may refuse, and the game goes on without
      try { ctx = new AudioContext(); } catch { return; }
      desk = createDesk(ctx);
      ({ master } = desk);
      const near = ctx.createBiquadFilter(), level = ctx.createGain();
      near.type = 'lowpass';
      near.Q.value = 0.4;
      const lid = ctx.createBiquadFilter(), drain = ctx.createGain(), left = drained(through);
      lid.type = 'lowpass';
      lid.Q.value = 0.5;
      lid.frequency.value = left.bright;
      drain.gain.value = left.level;
      near.connect(level).connect(lid).connect(drain).connect(desk.music);
      const at = swell(flown);
      near.frequency.value = at.bright;
      level.gain.value = at.level;
      rise = { near: dial(ctx, near.frequency, 0.5), level: dial(ctx, level.gain, 0.5), lid: dial(ctx, lid.frequency, 0.05), drain: dial(ctx, drain.gain, 0.05) };
      tracks = ['hearth', 'mist'].map((file) => {
        const player = new Audio(new URL(`./music/${file}.mp3`, import.meta.url)), gain = ctx.createGain();
        gain.gain.value = 0;
        // slower is lower, as on a tape
        player.preservesPitch = player.webkitPreservesPitch = player.mozPreservesPitch = false;
        player.playbackRate = rate;
        ctx.createMediaElementSource(player).connect(gain).connect(near);
        return { player, gain };
      });
    }
    score();
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.025);
    ctx.resume().catch(() => {});
    for (const { player } of tracks) if (player.paused && !player.ended) player.play().catch(() => {});
  }
  function pluck(frequency, delay, level) {
    const at = ctx.currentTime + delay, tone = ctx.createOscillator(), env = ctx.createGain();
    tone.frequency.value = frequency;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
    tone.connect(env).connect(master);
    tone.start(at);
    tone.stop(at + 0.9);
  }
  /** Something that happens once, unless nobody could hear it. */
  const once = (name) => (value) => { if (scene && audible() && ctx.state === 'running') scene[name](value); };
  return {
    flight(value) {
      active = value;
      last = -1;
      callIn = elapsed = 0;
      flown = through = 0;
      clocked = false;
      pace();
      blended = null;
      scene?.end();
      scene = null;
      sync();
    },
    running(value) { if (value !== running) { running = value; sync(); } },
    volume(value) { if (!volume && value && elapsed > 0) blended = null; volume = value; sync(); },
    /** Finds by number, -1 for none. */
    listen(dt, id, strength, seconds, logged) {
      if (!active || !running) return;
      elapsed = seconds;
      clocked = true;
      if (!volume || !ctx) return;
      score();
      callIn -= dt;
      if (logged >= 0) {
        pluck(330, 0, 0.12); pluck(494, 0.12, 0.1); pluck(659, 0.27, 0.08);
        callIn = 2;
      } else if (id >= 0 && (callIn <= 0 || (last !== id && callIn < 1))) {
        pluck(CALLS[id][0], 0, 0.065 * strength); pluck(CALLS[id][1], 0.17, 0.048 * strength);
        callIn = 4.5 - 2.5 * strength;
      }
      last = id;
    },
    /**
     * Once a frame while flying. `s` may be the same object every time:
     *   dt; speed, planet km/s; low, local km over ground or sea, Infinity in
     *   space; deep, local km under a flood; burn, 0 to 1, how hard the engines work; kind, 0 to 6 or -1;
     *   shake, 0 to 1; tide, 0 to 240; age; dark; hole, 0 to 1, how near a
     *   black hole; transit, 0 to 1 while it draws all in, 1 in its dark, and on to
     *   2 while the other side opens; night, 0 to 1, if
     *   the page knows whether the sun is down here; and hurry, 0 to 1, how
     *   much faster than itself the clock runs.
     */
    air(s) {
      flown += s.dt;
      const was = through;
      through = Math.max(0, Math.min(2, s.transit || 0));
      pace();
      if (was < 1 && through >= 1) catchUp();
      if (!audible() || !ctx) return;
      const { level, bright } = swell(flown);
      rise.level(level);
      rise.near(bright);
      const left = drained(through);
      rise.lid(left.bright);
      rise.drain(left.level);
      if (ctx.state !== 'running') {
        // blocked, or taken by a phone call: ask again now and then
        retry -= s.dt;
        if (retry < 0) { retry = 1; ctx.resume().catch(() => {}); }
        return;
      }
      if (broken) return;
      try {
        const from = performance.now();
        while (!desk.made && performance.now() - from < 2) desk.made = desk.making.next().done;
        if (!desk.stock.hall) return;
        scene ??= createScene(ctx, desk);
        scene.step(s);
      } catch (error) {
        // better a silent game than none
        broken = true;
        console.error(error);
      }
    },
    /** Through the surface of a sea, sand or cloud: over 0 going in, under 0 coming out. */
    splash: once('splash'),
    /** The hull has met something, 0 to 1. */
    thud: once('thud'),
    /** The ship is thrown, 0 to 1. */
    whoosh: once('whoosh'),
    /** Hurt: the seconds of light it costs, or less than 0 where there is no clock to pay from. */
    hurt: once('hurt'),
    /** A place of the atlas is found, 0 to 4. */
    chime: once('chime'),
  };
}

/** Where it all meets, once for the page: the lid, the hall, the volume. */
function createDesk(ctx) {
  const master = ctx.createGain(), floor = ctx.createBiquadFilter(), half = ctx.createGain(), soft = ctx.createWaveShaper();
  const lids = [ctx.createBiquadFilter(), ctx.createBiquadFilter()], music = ctx.createGain(), room = ctx.createGain();
  master.gain.value = 0;
  floor.type = 'highpass';
  floor.frequency.value = 22;
  // straight up to 0.55 and bending after: a pile of loud things leans on -3 dB
  // and does not break
  half.gain.value = 0.5;
  soft.curve = Float32Array.from({ length: 2049 }, (_, i) => { const a = Math.abs(i / 1024 - 1) * 2; return Math.sign(i - 1024) * (a < 0.55 ? a : 0.55 + 0.15 * Math.tanh((a - 0.55) / 0.15)); });
  master.connect(floor).connect(half).connect(soft).connect(ctx.destination);
  for (const lid of [...lids, floor]) calm(lid);
  for (const lid of lids) { lid.type = 'lowpass'; lid.frequency.value = 20000; lid.Q.value = 0.5; }
  lids[0].connect(lids[1]).connect(master);
  music.connect(lids[0]);
  room.connect(lids[0]);
  const stock = createStock(ctx);
  return { master, lids, music, room, hall: null, stock, making: stock.make(), made: false };
}

/** How often the graph is told of a change: often enough to follow a hand. */
const TICK = 1 / 25;

/** Everything heard on one flight but the music. */
function createScene(ctx, desk) {
  if (!desk.hall) {
    desk.hall = ctx.createConvolver();
    desk.hall.buffer = desk.stock.hall;
    desk.hall.connect(desk.room);
  }
  const { stock, hall } = desk, now = ctx.currentTime;
  // what the last flight left ringing is not for this one
  desk.room.gain.cancelScheduledValues(now);
  desk.room.gain.setValueAtTime(0, now);
  desk.room.gain.linearRampToValueAtTime(1, now + 1);
  // `out` is the world, under the lid with the music; `inside` is the hull's own
  const out = ctx.createGain(), inside = ctx.createGain();
  out.connect(desk.lids[0]);
  inside.connect(desk.master);
  const k = createKit(ctx, stock, out, hall, inside);

  // ---- the ship: a low reed for the engine, and breath for its jet ----
  const hull = k.gain(1, inside), hood = k.filter('lowpass', 200, 0.4, hull), core = k.gain(0, hood);
  const reed = k.wave(1, 0.8, 0.6, 0.42, 0.26, 0.15, 0.08, 0.04);
  const pipes = [[reed, 38, 0.36, -0.4], [reed, 38, 0.24, 0.5], ['sine', 26, 0.16, 0]].map(([shape, note, level, x]) => k.tone(shape, hz(note), k.gain(level, k.spot(x, 0, 1, core))));
  const idle = k.sway(0.012);
  pipes.forEach((p, i) => { p.detune.value = 4 - 4 * i; idle(p.detune, 14); });
  k.sway(0.03)(core.gain, 0.02);
  const jet = k.gain(0, hull), muzzle = k.filter('lowpass', 900, 0.4, jet), throat = k.filter('bandpass', 260, 0.6, muzzle);
  k.loop(stock.pink, 0.8, throat);
  jet.connect(k.gain(0.12, hall));
  const engine = {
    crown: k.dial(hull.gain, 0.3), core: k.dial(core.gain, 0.16), hood: k.dial(hood.frequency, 0.18), jet: k.dial(jet.gain, 0.12), throat: k.dial(throat.frequency, 0.2), muzzle: k.dial(muzzle.frequency, 0.2),
    pitch: pipes.map((p) => k.dial(p.frequency, 0.3)),
  };
  let burning = false, heat = 0, fresh = 0, worn = 0;
  function fly(s, dt, pace, under, hole, away, sinks) {
    heat += (s.burn - heat) * Math.min(1, dt * (s.burn ? 2.4 : 1.3));
    fresh *= Math.exp(-dt / 0.9);
    // a long burn settles, or it would tire the ear
    worn += (s.burn - worn) * Math.min(1, dt * (s.burn ? 0.16 : 0.5));
    const push = heat * (1 - 0.35 * worn), note = hz(38 + 3 * pace + 4 * heat + 1.5 * fresh - 6 * hole - 15 * sinks);
    engine.pitch[0](note);
    engine.pitch[1](note);
    engine.pitch[2](note / 2);
    engine.core(0.12 + 0.05 * pace + 0.2 * push + 0.08 * fresh);
    engine.hood((400 + 260 * pace + 520 * push + 450 * fresh) * (1 - 0.45 * under));
    engine.jet(0.03 + 0.05 * pace + 0.24 * push + 0.2 * fresh);
    const mouth = (240 + 260 * pace + 380 * push + 500 * fresh) * (1 - 0.5 * under);
    engine.throat(mouth);
    engine.muzzle(2.6 * mouth);
    engine.crown((1 - 0.6 * hole) * (1 - 0.985 * away));
  }
  /** The burn catches: a push from below, and a breath in. */
  function ignite() {
    const cold = 1 - heat;
    fresh = cold;
    k.ring(52, { bend: 1.5, over: 0.5, rise: 0.09, fall: 0.8, level: 0.2 * cold, to: hull });
    k.puff({ from: 200, till: 1000, over: 0.6, rise: 0.16, fall: 0.9, level: 0.5 * cold, to: hull });
  }
  /** And lets go, with a sigh as long as it was hot. */
  function sigh() {
    k.puff({ from: 950, till: 160, over: 1.6, rise: 0.05, fall: 1.7, level: 0.6 * heat, to: k.spot(0, 0.3, 1, hull) });
    k.ring(hz(45), { bend: 0.62, over: 1.2, rise: 0.06, fall: 1.2, level: 0.1 * heat, to: hull });
  }

  // ---- the air: a body and a hiss on each side, and the ground's answer ----
  const buffet = k.gain(1), wind = k.gain(0.8, buffet), body = k.gain(0, wind), hush = k.gain(0, wind), rush = k.gain(0);
  k.sway(0.04)(wind.gain, 0.4);
  const sides = [-0.55, 0.55].map((x) => {
    const low = k.filter('bandpass', 260, 0.5, k.spot(x, 0, 1, body)), high = k.filter('bandpass', 1100, 0.45, k.spot(-x, 0, 1, hush));
    k.loop(stock.pink, 1 + x * 0.2, low);
    k.loop(stock.pink, 0.9 - x * 0.2, high);
    return { tint: 1 + x * 0.2, low: k.dial(low.frequency, 0.2), high: k.dial(high.frequency, 0.2) };
  });
  // the ground throws the wind back: a hollow that climbs as the ship sinks
  const echo = ctx.createDelay(0.05), back = k.gain(0);
  echo.delayTime.value = 0.02;
  buffet.connect(echo).connect(back);
  k.loop(stock.brown, 1.4, k.filter('bandpass', 110, 0.5, rush));
  const gale = {
    body: k.dial(body.gain, 0.15), hush: k.dial(hush.gain, 0.15), rush: k.dial(rush.gain, 0.12), back: k.dial(back.gain, 0.12), echo: k.dial(echo.delayTime, 0.1),
    steady: k.dial(buffet.gain, 0.08), beat: k.dial(k.sway(0.4)(buffet.gain, 0.2), 0.08),
  };
  function blow(s, low, wet) {
    const thick = Math.exp(-Math.max(0, low) / 20) * (1 - 0.7 * wet), flow = Math.min(1.6, s.speed / 9), press = thick * flow ** 0.8, shake = clamp01(s.shake);
    gale.body(0.02 * thick + 0.17 * press);
    gale.hush(0.085 * press * Math.min(1.3, flow + 0.25));
    for (const side of sides) {
      side.low((190 + 190 * flow) * side.tint);
      side.high((800 + 950 * flow) / side.tint);
    }
    gale.steady(1 - 0.75 * shake);
    gale.beat(0.2 + 2 * shake);
    const skim = (1 - smooth(low, 0.4, 4.5)) * (1 - wet);
    gale.echo(0.0011 + 0.0028 * Math.min(8, Math.max(0, low)));
    gale.back(0.5 * skim);
    gale.rush(0.34 * skim * Math.min(1.3, flow * 1.1));
  }

  // ---- under a surface: a lid on the world, and the weight of what is above ----
  const hum = k.gain(0, inside);
  for (const [tone, level] of [[46, 0.32], [46.3, 0.14], [92.3, 0.2], [138.2, 0.12]]) k.tone('sine', tone, k.gain(level, hum));
  k.loop(stock.brown, 0.5, k.filter('lowpass', 160, 0.5, k.gain(0.7, hum)));
  const weigh = k.dial(hum.gain, 0.3), lids = desk.lids.map((lid) => k.dial(lid.frequency, 0.07)), music = k.dial(desk.music.gain, 0.4);
  let groanIn = 9;
  function sink(s, dt, under, hole, away, mist) {
    const open = 20000 * ((UNDER[s.kind] ?? UNDER[6]).lid / 20000) ** under * (1 - 0.7 * hole) * (300 / 20000) ** (0.75 * away);
    for (const lid of lids) lid(open);
    // in the dark of the hole there is only the hull, very low
    weigh(Math.max(under * (0.16 + 0.1 * clamp01(s.deep / 8)) * (mist ? 0.35 : 1), 0.016 * away));
    // (what the hole itself does to the music is done to it before it comes here)
    music((1 - 0.35 * under) * (1 - 0.6 * hole));
    if (mist || !(s.deep > 2)) return;
    groanIn -= dt * (1 + Math.min(20, s.deep) / 10);
    if (groanIn > 0) return;
    groanIn = 7 + Math.random() * 14;
    k.creak({ from: 24, till: 15, seconds: 1.2 + Math.random(), body: [132, 247, 470], level: 0.3, to: k.spot(Math.random() * 1.4 - 0.7, 0.2, 0.8, inside) });
  }

  // ---- a black hole: a note that bends down for ever, and what is inside ----
  const well = k.gain(0, inside), DEEP = [[62, 0.44], [124, 0.26], [186.5, 0.09]];
  const bends = DEEP.map(([tone, level], i) => k.dial(k.tone(i === 1 ? 'triangle' : 'sine', tone, k.gain(level, well)).frequency, 0.5));
  const pull = k.dial(well.gain, 0.4);
  let organ = null, strainIn = 1.5;
  function lean(hole, away, dt) {
    // the tide has hold of the hull: it groans, lower and more often the nearer
    const strain = smooth(hole, 0.86, 0.98) * (1 - away);
    strainIn -= dt * strain;
    if (strainIn < 0) {
      strainIn = 0.5 + Math.random() * 0.7;
      k.creak({ from: 30 - 8 * strain, till: 16, seconds: 0.7 + 0.6 * Math.random(), body: [118, 221, 418], level: 0.16 + 0.16 * strain, to: k.spot(Math.random() * 1.6 - 0.8, 0.2, 0.8, inside) });
    }
    pull(0.55 * hole ** 1.4 * (1 - 0.975 * away));
    const drop = 2 ** (-1.25 * hole ** 1.6);
    bends.forEach((bend, i) => bend(DEEP[i][0] * drop));
  }
  let was = 0;
  function pass(through, dt) {
    // a long breath in as the ship goes over; and one high note for the point of light
    if (through > 0 && !was) k.puff({ from: 2600, till: 60, over: 2.5, rise: 1.3, fall: 1.1, level: 0.42, to: inside });
    if (through > 1 && was <= 1) k.ring(hz(81), { rise: 1.1, fall: 3.4, level: 0.022, to: inside });
    was = through;
    const opens = clamp01(through - 1);
    if (opens > 0) organ ??= createOrgan(ctx, stock, inside, hall);
    if (organ?.step(opens, dt)) organ = null;
  }

  // ---- the worlds ----
  let voices = [], wait = 0, since = 0;
  function listen(s, dt, pace, near) {
    let here = false;
    for (const v of voices) {
      const mine = v.kind === s.kind;
      here ||= mine;
      v.step(s, dt, pace, mine ? near : 0);
      if (v.quiet > 3) { v.end(); voices = voices.filter((other) => other !== v); }
    }
    if (near > 0 && !here && desk.made && UNDER[s.kind]) voices.push(createVoice(ctx, stock, s.kind, out, hall, inside));
  }

  function step(s, dt) {
    const home = s.kind >= 0 && Number.isFinite(s.low), low = home ? s.low : 1e6, mist = s.kind === 4 || s.kind === 8;
    const under = home ? smooth(s.deep, 0, 0.35) : 0, hole = clamp01(s.hole || 0), through = Math.max(0, Math.min(2, s.transit || 0)), in_ = through > 1 ? 2 - through : through, away = smooth(in_, 0.05, 0.95);
    // how fast it feels: against the most the ship could do here
    const sky = clamp01(Math.log(Math.max(1, s.speed / 60)) / Math.log(66)), pace = mix(clamp01(s.speed / (10 + 0.65 * low)), sky, smooth(low, 50, 110));
    fly(s, dt, pace, under, hole, away, through > 1 ? 0 : through ** 2);
    blow(s, low, mist ? 0 : under);
    sink(s, dt, under, hole, away, mist);
    lean(hole, away, dt);
    pass(through, dt);
    // the worlds fall quiet as the dark comes in
    listen(s, dt, pace, (1 - smooth(low, 14, 62)) * (1 - away) * (1 - 0.35 * clamp01(s.dark || 0)));
  }

  // ---- what happens once ----
  const drops = (n, a, b, long, level, to) => { for (let i = 0; i < n; i++) k.ring(a + Math.random() * (b - a), { at: 0.05 + Math.random() ** 1.6 * long, bend: 1.5, rise: 0.004, fall: 0.03 + 0.05 * Math.random(), level: level * (0.3 + 0.7 * Math.random()), to }); };
  let kind = -1;
  /** False for some seconds after each true, unless this one is much the harder: a hull that scrapes does not rattle. */
  const spaced = (seconds) => { let free = 0, most = 0; return (hard) => { if (ctx.currentTime < free && hard < most * 1.5) return false; free = ctx.currentTime + seconds; most = hard; return true; }; };
  const mayDip = spaced(0.3), mayKnock = spaced(0.7), mayFly = spaced(0.8);
  /** One second gone, of many that go by at once. */
  const tick = (level, at = 0, note = 1240) => {
    k.ring(note, { type: 'triangle', at, bend: 0.8, over: 0.03, rise: 0.001, fall: 0.05, level, to: inside });
    k.puff({ buffer: stock.white, at, from: 3400, q: 2, rise: 0.001, fall: 0.02, level: level * 0.6, to: inside });
  };
  let passed = 0;
  return {
    step(s) {
      since += s.dt;
      wait -= s.dt;
      // the clock is heard when it runs
      if (s.hurry > 0.1) {
        passed += s.dt * (1 + 7 * s.hurry);
        if (passed >= 1) { passed %= 1; tick(0.05); }
      }
      if (!!s.burn !== burning) {
        burning = !burning;
        wait = 0;
        if (burning) ignite(); else sigh();
      }
      if (wait > 0) return;
      wait = TICK;
      kind = s.kind;
      step(s, since);
      since = 0;
    },
    splash(change) {
      const hard = clamp01(0.45 + Math.abs(change) * 0.55), into = change > 0;
      if (!change || !mayDip(hard)) return;
      const to = k.spot(0, 0.25, 1, inside);
      if (kind === 4 || kind === 8) {
        k.puff({ from: into ? 900 : 350, till: into ? 300 : 1200, q: 0.4, over: 0.9, rise: 0.3, fall: 1.4, level: 0.6 * hard, to });
        return;
      }
      const sand = kind === 1;
      if (into) {
        k.ring(120, { bend: 0.36, over: 0.35, rise: 0.004, fall: 0.6, level: 0.42 * hard, to });
        k.puff({ type: 'lowpass', from: 1300, till: 110, over: 0.7, rise: 0.008, fall: 1.1, level: 0.9 * hard, to });
        k.puff({ buffer: stock.white, from: sand ? 1900 : 3000, till: sand ? 700 : 420, over: 0.5, rise: sand ? 0.05 : 0.004, fall: sand ? 1.1 : 0.45, level: 0.5 * hard, to });
        if (!sand) drops(Math.round(16 * hard), 260, 900, 1.5, 0.09, to);
      } else {
        k.puff({ from: 260, till: 1900, over: 0.35, rise: 0.1, fall: 0.9, level: 0.8 * hard, to });
        k.puff({ buffer: stock.white, at: 0.08, from: 2600, till: sand ? 1500 : 4200, over: 0.6, rise: 0.06, fall: sand ? 1.6 : 0.8, level: 0.22 * hard, to });
        if (!sand) drops(Math.round(12 * hard), 900, 2600, 1.1, 0.045, to);
      }
    },
    thud(strength) {
      const hard = clamp01(strength);
      if (!hard || !mayKnock(hard)) return;
      const to = k.spot(0, 0.12, 1, inside);
      k.ring(104, { bend: 0.35, over: 0.18, rise: 0.003, fall: 0.42, level: 0.55 * hard, to });
      k.ring(196, { type: 'triangle', bend: 0.45, over: 0.12, rise: 0.002, fall: 0.2, level: 0.2 * hard, to });
      k.puff({ type: 'lowpass', from: 500 + 1300 * hard, till: 90, over: 0.25, rise: 0.002, fall: 0.3, level: 0.9 * hard, to });
      // the hull, and the loose things in it
      k.bell(311, [[1, 1, 0.5], [1.71, 0.7, 0.36], [2.66, 0.5, 0.24], [4.1, 0.3, 0.14]], { at: 0.004, level: 0.07 * hard, to });
      for (let i = 0; i < 4 * hard; i++) k.puff({ buffer: stock.white, at: 0.09 + i * 0.07 + Math.random() * 0.05, from: 2300, q: 3, rise: 0.001, fall: 0.03, level: 0.16 * hard / (1 + i), to });
    },
    hurt(cost) {
      const to = k.spot(0, 0.2, 1, inside);
      k.puff({ type: 'lowpass', from: 2600, till: 140, over: 0.9, rise: 0.004, fall: 1.1, level: 0.8, to });
      k.ring(82, { bend: 0.5, over: 0.6, rise: 0.004, fall: 0.9, level: 0.4, to });
      // two notes that do not go together, falling; then the seconds, one by one
      for (const note of [50, 56]) k.ring(hz(note), { type: 'triangle', at: 0.03, bend: 0.84, over: 1.1, rise: 0.01, fall: 1.3, level: 0.11, to });
      for (let i = 0; i < Math.min(20, cost); i++) tick(0.13 - 0.004 * i, 0.12 + i * 0.1, 1480 - 34 * i);
    },
    whoosh(strength) {
      const hard = clamp01(strength);
      if (!hard || !mayFly(hard)) return;
      k.puff({ from: 170, till: 1500, over: 0.5, rise: 0.32, hold: 0.06, fall: 0.9, level: 1.1 * hard, to: k.spot(-0.5, 0.3, 1, inside) });
      k.puff({ at: 0.36, from: 1500, till: 200, over: 2, rise: 0.22, fall: 2.4, level: 0.9 * hard, to: k.spot(0.5, 0.4, 1, inside) });
      k.ring(49, { bend: 2, over: 0.7, rise: 0.25, hold: 0.2, fall: 1.4, level: 0.32 * hard, to: inside });
    },
    chime(place) {
      // each place has its own first note, and they all come home to D
      const scale = [55, 57, 59, 62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86], first = Math.min(4, Math.max(0, place | 0)), glass = [[1, 1, 2.6, 0.8], [2.01, 0.3, 1.7], [3.98, 0.1, 0.8]];
      [first, first + 2, first + 5, 11, 13].forEach((step, i) => k.bell(hz(scale[Math.min(13, step)]), glass, { at: i * 0.17, rise: 0.012, level: 0.085 - 0.009 * i, to: k.spot(-0.4 + 0.2 * i, 0.6, 1, inside) }));
      k.ring(hz(38), { rise: 0.3, fall: 3, level: 0.12, to: inside });
    },
    end() {
      for (const g of [out, inside]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      k.end(0.15);
      organ?.end(0.15);
      for (const v of voices) v.end(0.15);
    },
  };
}

/** Seven pipes a fifth apart, that open like a fan from the middle one. */
function createOrgan(ctx, stock, out, hall) {
  const k = createKit(ctx, stock, out, hall), wave = k.wave(1, 0.55, 0.2, 0.32, 0.04, 0.14, 0.02, 0.1);
  const pipes = [[57, 0, 0, 0.16], [50, 0.1, -0.3, 0.17], [64, 0.2, 0.3, 0.11], [43, 0.32, -0.55, 0.2], [71, 0.44, 0.55, 0.075], [36, 0.56, -0.2, 0.22], [78, 0.68, 0.8, 0.05]].map(([note, from, x, loud]) => {
    const level = k.gain(0, k.spot(x, 0.5, 0.8)), shade = k.filter('lowpass', 2 * hz(note), 0.3, level);
    k.tone(wave, hz(note), k.gain(0.5, shade));
    k.tone(wave, hz(note) * 1.0016, k.gain(0.35, shade));
    // the wind in the pipe
    k.loop(stock.pink, 1, k.filter('bandpass', 2 * hz(note), 8, k.gain(0.3, level)));
    return { note, from, loud, level: k.dial(level.gain, note > 60 ? 1.1 : 0.7), shade: k.dial(shade.frequency, 0.8) };
  });
  let quiet = 0;
  return {
    /** True once it has died away and is gone. */
    step(through, dt) {
      for (const p of pipes) {
        p.level(through > 0 ? 0.6 * p.loud * smooth(through, p.from - 0.02, p.from + 0.14) : 0);
        p.shade(Math.min(9000, hz(p.note) * mix(2, 7, through)));
      }
      quiet = through > 0 ? 0 : quiet + dt;
      if (quiet > 9) k.end();
      return quiet > 9;
    },
    end: k.end,
  };
}
