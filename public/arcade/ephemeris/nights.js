// The night of a bare planet has a color of its own: of its air and of what glows on it, more of the one that has more color in it; or, where both are
// nearly white, of what else there is of its ground. Some nights are darker than others. And none may hide the stone on its ground: all of them had
// one blue light once (`BLUE`), and in its own each has to stand out about as well as in that.
import { PLANET, PROGRAM, SIGNALS, STRIDE } from './layout.js';

/** The kind of world that a bare planet is. */
const BARE = 7;

/** That light: what falls on the ground from the sky at night, and, seen from space, from the nebula. */
const SKY = [0.17, 0.18, 0.23], NEBULA = [0.5, 0.6, 0.9], WHITE = [1, 1, 1];
/** How bright those are (`light`), with a tone of 1. */
const DARK = 0.182, SPACE = 0.6;
/** How much color a tone has (`vivid`), how bright the brightest of its three may be, and how bright the nights are, beside that one. */
const DEEP = 0.72, MOST = 1.45, LEVELS = [0.72, 1, 1.35], LIGHTER = 1.3, LIGHTEST = 2;
/** The ground is no brighter than that in it, if its stone is seen all the same; and a tone that is so near to the color of the ground goes so far aside from it, in turns. */
const BRIGHT = 0.23, NEAR = 0.13, ASIDE = [0.15, -0.15, 0.28, -0.28];
/** So much of how far stone and ground were apart has to be left, and so far at least they should be, where that can be had by light. */
const LEFT = 0.95, APART = 3;

const light = (c) => 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2], top = (c) => Math.max(...c), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), times = (c, k) => c.map((v) => v * k);
export const vivid = (c) => (top(c) - Math.min(...c)) / (top(c) + 0.02);
/** Where a color is on the circle of hues, in turns; how far it is from one to another; and the color at another place on it. */
const turnOf = ([r, g, b]) => Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) / (2 * Math.PI), between = (a, b) => a - b - Math.round(a - b);
function turned(c, by) {
  const a = 2 * Math.PI * by, mean = (c[0] + c[1] + c[2]) / 3, side = Math.sin(a) / Math.sqrt(3), own = c.map((v, i) => mean + (v - mean) * Math.cos(a) + side * (c[(i + 2) % 3] - c[(i + 1) % 3])), low = Math.min(...own, 0.02);
  return own.map((v) => v - low + 0.02);
}
const unpacked = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
/** A color as the eye has it (CIE Lab), and how far two are apart there. */
function lab(c) {
  const [r, g, b] = c.map((v) => (v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089].map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** What a color looks like low down by night (`lit` in shaders/world.js): with a tone, or in the light that all had. `airs` is how much air there is. */
function seen(c, tone, airs) {
  const open = 0.28 * (1 - airs), grey = light(c);
  return c.map((v, i) => (tone ? (grey + (v - grey) * 0.85) * tone[i] * (DARK + SPACE * open) : v * (SKY[i] + NEBULA[i] * open)));
}
/** How far stone and ground are apart by night, with a tone or without. */
export const standsOut = ({ most, stone }, airs, tone = null) => apart(seen(stone, tone, airs), seen(most, tone, airs));

/** The tone for a planet with these `lands` (one or two: `most` of the ground, what `other` there is, `marks`, `stone`, `fire`) and that `air`; `sort` is that of the first. */
export function toneOf(lands, air, airs, sort = 0) {
  const { most, other, marks, stone, fire } = lands[0], even = (c) => times(c.map((v) => v + 0.02), 1 / (light(c) + 0.02)), much = (c) => vivid(c) ** 2 + 0.001;
  let hue = mix(even(air), even(fire), much(fire) / (much(air) + much(fire)));
  // (nearly white: then the first of these that is not)
  if (vivid(hue) < 0.3) hue = even([other, marks, most, stone].find((c) => vivid(c) > 0.25) ?? other);
  // (and not that of its ground over again: it steps aside, each land its own way, or two blue planets would have one night)
  const off = between(turnOf(hue), turnOf(most));
  if (vivid(most) > 0.25 && Math.abs(off) < NEAR) hue = turned(hue, ASIDE[sort % 4] - off);
  const least = Math.min(...hue) / top(hue), deep = hue.map((v) => v ** Math.min(5, Math.max(1, Math.log(1 - DEEP) / Math.log(Math.min(0.97, least)))));
  const own = times(deep, 1 / light(deep)), capped = times(own, Math.min(1, MOST / top(own)));
  // as dark as its colors happen to say
  const level = Math.min(BRIGHT / Math.max(0.01, light(most.map((v, i) => (0.6 * v + 0.25 * other[i] + 0.15 * marks[i]) * capped[i]))), LEVELS[Math.round(255 * (7 * most[0] + 5 * air[1] + 3 * stone[2] + 2 * other[1])) % 3]);
  const blue = times(SKY, 1 / DARK), needs = lands.map((land) => { const was = standsOut(land, airs); return Math.max(LEFT * was, Math.min(APART, 1.6 * was)); });
  // and a little lighter, or with less color, until the stone is seen; and much lighter where that is not enough
  let best = blue, short = Infinity;
  for (const far of [LIGHTER, LIGHTEST]) for (let back = 0; back <= 1.001; back += 0.125) for (let k = level; k <= Math.max(level, far); k *= 1.05) {
    const tone = times(mix(capped, blue, back), k), lack = Math.max(...lands.map((land, i) => needs[i] - standsOut(land, airs, tone)));
    if (lack <= 0) return tone;
    if (lack < short) { short = lack; best = tone; }
  }
  return best;
}

/** The colors of the one or two lands of a planet, from the draw of its ground. */
export function landsOf(d, at) {
  const land = (from) => { const [most, other, marks, stone, fire] = [0, 1, 2, 3, 4].map((i) => unpacked(d[from + i])); return { most, other, marks, stone, fire }; }, first = land(at + SIGNALS + 2);
  return twoLands(d, at) ? [first, land(at + PLANET.params + 1)] : [first];
}
const twoLands = (d, at) => (d[at + SIGNALS + 18] & 15) === 7;

const known = new Map();
/** The same for the draw of its ground, which alone has the colors of both its lands. Each is reckoned once. (A great moon has the light of its planet, and no tone.) */
function toneAt(d, at) {
  const own = at + SIGNALS, two = twoLands(d, at), its = at + PLANET.params;
  if (d[own + 28] < 0) return WHITE;
  let key = `${d[own]} ${d[own + 1]}`;
  for (let i = 2; i < 8; i++) key += ` ${d[own + i]}`;
  if (two) for (let i = 1; i < 6; i++) key += ` ${d[its + i]}`;
  let tone = known.get(key);
  if (!tone) known.set(key, tone = toneOf(landsOf(d, at), unpacked(d[own + 7]), d[own + 1], Math.round(d[own])));
  return tone;
}
const tones = new Map();
/** Which planet a draw is of: its tag, and its size as well, for two planets may have one tag. */
const whose = (d, at) => d[at + PLANET.tag] * 8192 + d[at + PLANET.radius];
/** Once a frame: the nights of all planets on its list. */
export function seeNights(d, count) {
  tones.clear();
  for (let at = 0; at < count * STRIDE; at += STRIDE) if (d[at] === PROGRAM.GROUND && d[at + PLANET.kind] === BARE && !tones.has(whose(d, at))) tones.set(whose(d, at), toneAt(d, at));
}
/** The tone for a draw of this frame: its ground, its air, its clouds and all that stands or grows there have one. */
export const nightOf = (d, at) => tones.get(whose(d, at)) ?? WHITE;
