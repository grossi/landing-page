// The renderer: draws the list the Blood game hands over, and nothing else. Here are the
// context, the picture, what every program is told, and the order of a frame. Of the rest,
// table.js has the programs, choice.js picks them, meshes.js and skinmaps.js keep what they
// draw, and shadows.js, heavens.js, small.js, bend.js and bloom.js each paint a part.
import { createBend } from './bend.js';
import { createBloom } from './bloom.js';
import { MIX, UNITS, addPart, bind, blend, canvasOf, copy, cull } from './calls.js';
import { createChoice } from './choice.js';
import { createClock } from './clock.js';
import { sunCover } from './cover.js';
import { createHeavens, holeSeen } from './heavens.js';
import { createLooks } from './kits.js';
import { EXTRA, HEAD, MESH, PLANET, PROGRAM, SIGNALS, STRIDE } from './layout.js';
import { createMeshes } from './meshes.js';
import { nightOf, seeNights } from './nights.js';
import { createNoise } from './noise.js';
import { createPrograms } from './programs.js';
import { createRehearsal } from './rehearse.js';
import { createShadows } from './shadows.js';
import { createSkinMaps } from './skinmaps.js';
import { createSmall } from './small.js';
import { ROWS, effectOf, isSmall, isSoft, mixOf } from './table.js';
import { apart, inView } from './vectors.js';
import { wallOf, worldsBehind } from './wall.js';
import { worlds } from './worlds/index.js';

const { NEBULA, HOLE, GROUND, FLOOD, AIR, SKY, DOTS, WEATHER, CLOUDS, STAR, SCENERY, MOTES, PIECE, SHIP, STREAM } = PROGRAM;
const FAR = 1000000, NEAR = 0.008; // planet km; without EXT_clip_control nothing is seen past the first
// Samples to a pixel. It never changes: every shader would have to be made again for it.
const SAMPLES = 4;
/** Which of its signals says where the well of a giant is, and 0 that it has none: `well_signals` in src/worlds/8_hall.blood. */
const WELL = 30;
// What a planet's programs are told of what its draw says: the uniform, its place, and how many numbers it is.
const TOLD = Object.entries({ seed: 1, radius: 1, unit: 1, altitude: 1, skyUp: 3, lampPosition: 3, shipAt: 3, lampDirection: 3, stretch: 1, level: 1, stuff: 1, under: 1, anchor: 3, tiled: 1,
  sunWide: 1, eyeAt: 3, shipDir: 3, minWidth: 1, addGlow: 1, stands: 3, span: 2, thins: 1, foots: 1 }).map(([name, size]) => [name, PLANET[name], size]);

/** `kept` is the geometry of a renderer whose context was lost, to go on with. */
export function createRenderer(canvas, kept = new Map(), phone = false) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  // how depth is kept: see shaders/common.js. `?depth=log` asks for the slow way
  const clip = /[?&]depth=log/.test(location.search) ? null : gl.getExtension('EXT_clip_control');
  const farther = clip && gl.getExtension('EXT_conservative_depth');
  const PROLOGUE = clip ? '#version 300 es\n#define REVERSED\n' : '#version 300 es\n';
  const prologue = (text) => (farther && text.includes('CONSERVATIVE') ? `${PROLOGUE}#extension GL_EXT_conservative_depth : require\n#define CONSERVATIVE\n` : PROLOGUE);
  const depth = clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24;
  // a height is a half float, and what is not drawn on has no mipmaps made of it
  const mips = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  const noise = createNoise(gl);
  const { rehearse, wayOf, drawnAs, strangers } = createRehearsal(gl, { depth, samples: SAMPLES, light: mips ? gl.RGBA16F : gl.RGBA8 });
  const programs = createPrograms(gl, { prologue, units: UNITS, rehearse: (p) => (p.key === 'gasNoise' ? noise.paintBlock(p) : rehearse(p)) });
  const choice = createChoice(programs), meshes = createMeshes(gl, kept), skins = createSkinMaps(gl, { mips, across: phone ? 8 : 14 }), clock = createClock(gl, programs);

  // ---- the picture: painted with a few samples to a pixel, then shown ----
  const picture = { into: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer(), size: '' };
  function begun() {
    const { width, height } = canvas, size = `${width}x${height}`;
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.into);
    if (size === picture.size) return;
    picture.size = size;
    addPart(gl, gl.COLOR_ATTACHMENT0, picture.color, SAMPLES, gl.RGB8, width, height);
    addPart(gl, gl.DEPTH_ATTACHMENT, picture.depth, SAMPLES, depth, width, height);
  }
  /** Copies the picture so far to the screen, or into another buffer. */
  function show(into = null) {
    copy(gl, picture.into, into, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT);
    if (!into) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into ? picture.into : null);
  }
  // the picture so far, for what looks at it: the hole, and the light that spills
  const scene = { paint: gl.createTexture(), into: gl.createFramebuffer(), size: '' };
  function copyScene() {
    const { width, height } = canvas, size = `${width}x${height}`;
    bind(gl, UNITS.scene, gl.TEXTURE_2D, scene.paint);
    if (size !== scene.size) {
      scene.size = size;
      canvasOf(gl, gl.RGB8, width, height, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.into);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene.paint, 0);
    }
    show(scene.into);
  }

  // ---- what a program is told ----
  /** Which way depth runs: the sun's view keeps the usual one. */
  function depthOf(eye) {
    const reversed = clip && eye;
    if (clip) clip.clipControlEXT(clip.LOWER_LEFT_EXT, reversed ? clip.ZERO_TO_ONE_EXT : clip.NEGATIVE_ONE_TO_ONE_EXT);
    gl.depthFunc(reversed ? gl.GEQUAL : gl.LEQUAL);
    gl.clearDepth(reversed ? 0 : 1);
  }

  function frameUniforms(p, s) {
    const u = p.at;
    if (u.lens) gl.uniform4f(u.lens, s.lens[0], s.lens[1], s.lens[2], s.lens[3]);
    if (u.view) gl.uniformMatrix3fv(u.view, false, s.view);
    if (u.time) gl.uniform1f(u.time, s.time);
    if (u.tide) gl.uniform1f(u.tide, s.tide);
    if (u.ratio) gl.uniform1f(u.ratio, s.ratio);
    if (u.samples) gl.uniform1f(u.samples, SAMPLES);
    if (u.screen) gl.uniform1f(u.screen, s.half ?? canvas.height * 0.5);
    if (u.sunMatrix) gl.uniformMatrix4fv(u.sunMatrix, false, s.sunMatrix ?? new Float32Array(16));
    if (u.shade) gl.uniform1f(u.shade, s.shade ?? 0);
    if (u.before) gl.uniform4fv(u.before, s.cover.before);
    if (u.hides) gl.uniform1f(u.hides, s.cover.hides);
  }
  // where a module is many worlds, what its motes are like hangs on which it is
  const forSort = (what, d, at) => (typeof what === 'function' ? what(d[at + SIGNALS]) : what);
  // Straight up is another way wherever one goes, so how far they have blown is added up from
  // frame to frame: reckoned from the time alone, all of them would jump with every turn of it
  const gone = { at: 0, by: [0, 0, 0] };
  function blown(d, at, m, s) {
    const step = Math.min(0.1, Math.max(0, s.time - gone.at)), [along, rise] = m.drift(d[at + SIGNALS]), M = at + HEAD.model, up = at + PLANET.skyUp, size = Math.hypot(d[M], d[M + 1], d[M + 2]) || 1;
    gone.at = s.time;
    // (level where the ship is: it blows one way over the whole planet, and would go into the ground)
    const above = [0, 1, 2].map((k) => (d[M + k * 4] * d[up] + d[M + k * 4 + 1] * d[up + 1] + d[M + k * 4 + 2] * d[up + 2]) / size), wind = [0, 1, 2].map((k) => d[at + SIGNALS + 29 + k]);
    const into = wind[0] * above[0] + wind[1] * above[1] + wind[2] * above[2], level = wind.map((v, k) => v - into * above[k]), long_ = Math.max(0.2, Math.hypot(...level));
    for (let k = 0; k < 3; k++) gone.by[k] += step * ((along * level[k]) / long_ + rise * above[k]);
    return gone.by.map((v) => v / Math.max(s.time, 1e-3));
  }
  /** How far off a program takes its things to be. What is out in space, seen from
   *  under a world's sky, is behind all of that world, however near the next one is;
   *  and `nearer` is a share of its way that a thing is brought closer. */
  function depths(p, out, nearer = 0) {
    const u = p.at, key = out ? -1 - nearer : nearer;
    if (p.depths === key) return;
    p.depths = key;
    if (clip) {
      const by = NEAR * (out ? 1e-4 : 1) * (1 + nearer);
      if (u.depth) gl.uniform2f(u.depth, 0, by);
      if (u.depthBy) gl.uniform1f(u.depthBy, by);
      return;
    }
    const by = 1 / Math.log2(FAR + 1);
    if (u.depth) gl.uniform2f(u.depth, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR));
    if (u.depthBy) gl.uniform1f(u.depthBy, by * (out ? 0.1 : 0.9));
    if (u.depthFrom) gl.uniform1f(u.depthFrom, out ? 0.9 : by * 0.9 * Math.log2(1 - nearer));
  }
  /** The world whose air the ship comes down to, from 300 km up to 200; null if there is none. Under that all that is out in space is behind
   *  it (`under_sky` in src/draw.blood, `SKY_TOP`), and a veil of gas that lay over half of it may not go there at a stroke: so here it goes
   *  by and by, `much` of it, 0 to 1, if it is `beyond` it. `reach` is its middle, and how far its highest spires stand from that. */
  function sinking(d, count, s) {
    const k = s.ground ? 3 - s.ground.altitude / s.ground.scale / 100 : 0;
    if (k > 0 && k <= 1) for (let at = 0; at < count * STRIDE; at += STRIDE) if (d[at] === GROUND && d[at + PLANET.tiled] > 0) {
      const place = d.slice(at + HEAD.place, at + HEAD.place + 3), radius = d[at + PLANET.radius];
      return { much: k * k * (3 - 2 * k), reach: [...place, radius * 1.3], beyond: (it) => apart(place, d.subarray(it + HEAD.place, it + HEAD.place + 3)) > radius + 160 * s.ground.scale };
    }
    return null;
  }
  function drawUniforms(p, d, at, s) {
    const u = p.at, id = d[at], out = d[at + HEAD.mode] >= 8;
    // one look of the ground laid over the other stands a little in front of it
    depths(p, out, id === GROUND || id === SCENERY ? d[at + HEAD.size] : 0);
    if (u.model) gl.uniformMatrix4fv(u.model, false, d, at + HEAD.model, 16);
    if (u.color) gl.uniform4fv(u.color, d, at + HEAD.color, 4);
    if (u.alpha) gl.uniform1f(u.alpha, d[at + HEAD.alpha]);
    if (u.size) gl.uniform1f(u.size, d[at + HEAD.size] * (id === DOTS ? s.ratio : 1));
    if (u.sun) gl.uniform3fv(u.sun, d, at + PLANET.sunDirection, 3);
    if (u.listed) gl.uniform1f(u.listed, d[at + HEAD.list] > 0 ? 1 : 0);
    if (u.own) gl.uniform1fv(u.own, d, at + EXTRA, id === HOLE ? 50 : 8);
    if (u.told) gl.uniform4fv(u.told, d, at + EXTRA, 52);
    // the rest is of a world
    if (ROWS[id] && !ROWS[id].own) return;
    for (const [name, k, size] of TOLD) {
      if (!u[name]) continue;
      if (size === 3) gl.uniform3fv(u[name], d, at + k, 3);
      else if (size === 2) gl.uniform2f(u[name], d[at + k], d[at + k + 1]);
      else gl.uniform1f(u[name], d[at + k]);
    }
    if (u.signals) gl.uniform1fv(u.signals, d, at + SIGNALS, 32);
    if (u.nightTone) gl.uniform3fv(u.nightTone, nightOf(d, at));
    if (u.params) gl.uniform1fv(u.params, d, at + PLANET.params, 16);
    if (u.skinA) skins.tell(u, d, at, s);
    if (u.drift) {
      const m = worlds[d[at + PLANET.kind]].motes ?? {};
      gl.uniform3fv(u.drift, typeof m.drift === 'function' ? blown(d, at, m, s) : m.drift ?? [0, 0, 0]);
      gl.uniform1f(u.moteSize, forSort(m.size, d, at) ?? 0.004);
    }
  }
  // Of a planet with two lands the ground is drawn once for each, and each leaves out what is the
  // other's: one shader that could paint either, from pixel to pixel, took ten times as long.
  const second = new Float32Array(32);
  function drawLands(u, d, at) {
    const own = at + SIGNALS, its = at + PLANET.params;
    gl.uniform1f(u.whose, -1);
    gl.uniform2f(u.across, d[its + 1], d[own + 6]);
    meshes.draw(d, at);
    // (`tell_second` in src/worlds/7_strange.blood: its sort, five colors, and ten of its skin)
    second.set(d.subarray(own, own + 32));
    second[0] = d[its];
    second.set(d.subarray(its + 1, its + 6), 2);
    second.set(d.subarray(its + 6, its + 16), 8);
    gl.uniform1fv(u.signals, second);
    gl.uniform1f(u.whose, 1);
    gl.uniform2f(u.across, d[own + 2], d[own + 6]);
    meshes.draw(d, at);
  }
  /** Goes on with a program, for the draws of this frame. */
  const begin = (p, s) => { gl.useProgram(p.program); frameUniforms(p, s); };
  const draw = (p, d, at, s) => { drawUniforms(p, d, at, s); meshes.draw(d, at); };

  // ---- a frame ----
  // what those draw with that have a file of their own
  const pen = { canvas, picture, depth, samples: SAMPLES, programs, choice, meshes, wayOf, drawnAs, depthOf, depths, frame: frameUniforms, begin, tell: drawUniforms, draw };
  const sun = createShadows(gl, pen), heavens = createHeavens(gl, pen), small = createSmall(gl, pen);
  const bend = createBend(gl), bloom = createBloom(gl, programs, drawnAs), looks = createLooks(meshes.all);
  gl.enable(gl.DEPTH_TEST);
  depthOf(true);
  gl.clearColor(0, 0, 0, 1);

  function paint(given, many, s) {
    meshes.ground.indexes = s.terrain;
    const { list: d, count, hidden } = looks.unfold(given, many, s, canvas.height);
    s.cover = sunCover(d, count);
    seeNights(d, count);
    noise.use();
    sun.paint(d, count, s);
    const wall = wallOf(d, count);
    heavens.paint(d, count, s, wall);
    gl.disable(gl.BLEND);
    s.below = sinking(d, count, s);
    const tiles = small.paintSheet(d, count, s);
    sun.use();
    small.paintFlood(d, count, s);
    small.paintHaze(d, count, s);
    begun();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // the programs that know this frame; and how the GPU is set, as far as that is known
    const told = new Set();
    let current = null, mixed = -1, culled = -1, covers = false, soft = -1;
    const forget = () => { current = null; mixed = culled = -1; };
    const cover = (on) => {
      if (on === covers) return;
      covers = on;
      if (on) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    };
    for (let at = 0; at < count * STRIDE; at += STRIDE) if (isSoft(d, at)) soft = at;
    const unseen = worldsBehind(wall, d, count);
    // the ship in the list; and a km of the world whose clouds are laid already, where ship and eye can be on two sides of them
    let hull = -1, cloudy = 0, off = 0;
    const among = (p, its = true) => gl.uniform4f(p.at.beyond, 1 / canvas.width, 1 / canvas.height, its ? cloudy : 0, off);
    for (let at = 0; at < count * STRIDE; at += STRIDE) {
      const id = d[at];
      // soft effects are painted all at once, where the last of them stands
      if (isSoft(d, at)) {
        if (at < soft) continue;
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        covers = false;
        small.paintVeil(d, count, s);
        forget();
        continue;
      }
      // (all of the picture is copied for it)
      if (id === HOLE && !holeSeen(d, at, wall, s)) continue;
      if (id === HOLE) { copyScene(); bend.behind(picture.into, canvas.width, canvas.height, depth); }
      if (isSmall(d, at)) {
        small.layFlood();
        forget();
        continue;
      }
      if (hidden[at / STRIDE]) continue;
      if ((id === GROUND || id === AIR || id === SCENERY) && unseen.has(d[at + PLANET.tag])) continue;
      // (a world that is behind the eye has up to 40,000 points all the same; its air goes an eighth farther out)
      if ((id === GROUND || id === AIR) && d[at + HEAD.mesh] !== MESH.TERRAIN && !inView(d.subarray(at + HEAD.place, at + HEAD.place + 3), d[at + PLANET.radius] * 1.15, s)) continue;
      // (nor what stands on it, all of it in a few lists: the highest is a spire of a quarter of a radius)
      if (id === SCENERY && d[at + HEAD.list] > 0 && !inView(d.subarray(at + HEAD.place, at + HEAD.place + 3), d[at + PLANET.radius] * 1.3, s)) continue;
      if (id === WEATHER || id === CLOUDS) {
        const p = choice.layer(d, at);
        if (!p || !choice.find(d, at)) continue;
        cover(false);
        small.layHaze(p, d, at, s);
        // (the ship once more, as far as they close over it: they are laid over all alike)
        const ship = id === CLOUDS && hull >= 0 && s.ground?.altitude > 2 * s.ground?.scale && s.ground.altitude < 60 * s.ground.scale && d[at + PLANET.under] <= 0 && choice.find(d, hull);
        if (ship) {
          cloudy = s.ground.scale;
          off = -[0, 1, 2].reduce((sum, k) => sum + s.view[2 + 3 * k] * d[hull + HEAD.place + k], 0);
          blend(gl, MIX.NONE);
          cull(gl, d[hull + HEAD.cull]);
          gl.depthMask(false);
          small.lendClouds();
          begin(ship, s);
          among(ship);
          draw(ship, d, hull, s);
        }
        forget();
        continue;
      }
      const tile = tiles.get(at), p = meshes.all.has(d[at + HEAD.mesh]) && (tile === undefined ? choice.find(d, at) : choice.layer(d, at));
      if (!p) continue;
      if (p !== current) {
        gl.useProgram(p.program);
        current = p;
        if (!told.has(p)) {
          told.add(p);
          frameUniforms(p, s);
        }
      }
      const mix = mixOf(effectOf(d, at), d[at + HEAD.blend]);
      // (the clouds of a giant with a hall under them have an opening: along its rim they cover a part of a pixel, or it would be a saw)
      const covered = id === SCENERY || id === PIECE || (id === FLOOD && !!worlds[d[at + PLANET.kind]].hall && d[at + SIGNALS + WELL] > 0.5);
      const way = covered ? MIX.COVER : wayOf(p, mix);
      drawnAs(p, 'picture', way);
      if (way !== mixed) blend(gl, mixed = way);
      if (d[at + HEAD.cull] !== culled) cull(gl, culled = d[at + HEAD.cull]);
      // the sea is seen through but still stands in front of what is behind it
      gl.depthMask((mix === MIX.NONE && id !== SKY) || id === FLOOD || id === HOLE || id === GROUND);
      drawUniforms(p, d, at, s);
      if (id === SHIP) hull = at;
      // (its flames and its two trails, but not what else is a ribbon)
      if (p.at.beyond) { if (cloudy) small.lendClouds(); among(p, id !== STREAM || d[at + HEAD.mesh] === MESH.FIRE || d[at + HEAD.mesh] === MESH.MIST); }
      cover(covered);
      if (id === HOLE) bend.tell(p.at, d, at);
      if (tile !== undefined) small.tellTile(p.at, tile, d, at);
      const gone = id === NEBULA && d[at + HEAD.mode] < 8 && s.below?.beyond(at) ? s.below.much : 0;
      if (gone) {
        gl.uniform1f(p.at.gone, -gone);
        gl.uniform4fv(p.at.past, s.below.reach);
        meshes.draw(d, at);
        gl.uniform4f(p.at.past, 0, 0, 0, 0);
        gl.uniform1f(p.at.gone, gone);
      }
      if (p.at.whose) drawLands(p.at, d, at);
      else meshes.draw(d, at, id === MOTES ? forSort(worlds[d[at + PLANET.kind]].motes?.count, d, at) ?? 0 : undefined);
      // (the sky is painted with the same program)
      if (gone) gl.uniform1f(p.at.gone, 0);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const light = bloom.needs(d, count, s.ground);
    if (light.strength > 0) { copyScene(); bloom.show(scene.paint, canvas.width, canvas.height, light, s.time); } else show();
  }

  const { upload, tile, stitch, kitMesh, kitDrop, sizes } = meshes, { near, nearBlock, skinFace, skinDone, dropSkin } = skins, { lacks, hurry, has, fit, madeOf } = choice, { owe, behind, queued } = clock;
  return {
    gl, kept, picture, sizes, strangers, skins: skins.skins,
    upload, tile, stitch, noise: noise.take, kitMesh, kitDrop, near, nearBlock, skinFace, skinDone, dropSkin,
    lacks, hurry, has, fit, madeOf, owe, behind, queued,
    /** Draws `count` entries of the list. `s` holds the frame's lens, view and weather. */
    render: (d, count, s) => clock.timed(s.frame, () => paint(...choice.drawable(d, count), s)),
    /** Another eye on the list, for whoever measures what is put on it. */
    looksAnew: () => createLooks(meshes.all),
    /** True when something large can be uploaded without the page having to wait. */
    get open() { return !programs.busy && !behind(); },
    /** Goes on with the shaders, before a frame; `most` as in programs.js. True when all are ready. */
    warm(most) {
      programs.turn(most);
      return programs.done === programs.of;
    },
    /** How far along they are, 0 to 1; and those that a flight waits for. */
    get made() { return programs.done / programs.of; },
    get fitness() { return programs.fitness; },
    /** ms the GPU took for a frame lately, or null where it does not say. */
    get took() { return clock.took; },
    /** What the hole bends: for the checks. */
    get skies() { return heavens.skies; },
  };
}
