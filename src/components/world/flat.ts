// The pond without WebGL, and the still pond for reduced motion: the koi,
// petals, glints and rings on a plain canvas above the painting.
import { createKoi, GIRTH, SEGMENTS, swim, BODY, type Koi } from './koi';
import { reducedMotion } from './camera';
import type { Water } from './water';

const tau = 2 * Math.PI;
const { sin, cos } = Math;

export function paintKoi(
  ctx: CanvasRenderingContext2D,
  skin: HTMLImageElement,
  koi: Koi,
  coarse: boolean
) {
  if (!skin.naturalWidth) return;
  const { spine, length } = koi;
  const size = length / BODY;
  const { a: s, e: ox, f: oy } = ctx.getTransform();
  const half = (GIRTH / 2) * size;

  // A soft shadow on the bottom, offset in the direction of the light.
  const middle = Math.round(SEGMENTS * 0.42) * 4;
  ctx.save();
  ctx.translate(spine[middle] + 8 * size, spine[middle + 1] + 34 * size);
  ctx.rotate(Math.atan2(-spine[middle + 2], spine[middle + 3]));
  ctx.scale(258 * size, 78 * size);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, '#001d29a0');
  shade.addColorStop(0.6, '#001d2973');
  shade.addColorStop(1, '#001d2900');
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  ctx.save();
  const stride = coarse ? 2 : 1;
  const slice = (BODY / SEGMENTS) * stride;
  for (let i = 0; i < SEGMENTS; i += stride) {
    const at = i * 4;
    const to = Math.min(SEGMENTS, i + stride) * 4;
    const dx = spine[to] - spine[at];
    const dy = spine[to + 1] - spine[at + 1];
    const d = Math.hypot(dx, dy) || 1;
    const c = dx / d;
    const n = dy / d;
    ctx.setTransform(
      s * c,
      s * n,
      -s * n,
      s * c,
      ox + s * spine[at],
      oy + s * spine[at + 1]
    );
    // Overlap on the outside of each bend keeps neighbouring scales joined.
    const turn = Math.abs(
      spine[to + 2] * spine[at + 3] - spine[to + 3] * spine[at + 2]
    );
    const bleed = 0.8 + 52 * turn;
    const from = i * (BODY / SEGMENTS);
    ctx.drawImage(
      skin,
      from - bleed,
      0,
      slice + 2 * bleed,
      GIRTH,
      -bleed * size,
      -half,
      (slice + 2 * bleed) * size,
      half * 2
    );
  }
  ctx.restore();
}

function petal(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#ffd5cb';
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.bezierCurveTo(-0.6, -0.55, 0.34, -0.5, 0.97, -0.22);
  ctx.lineTo(0.76, 0);
  ctx.lineTo(1, 0.05);
  ctx.bezierCurveTo(0.61, 0.56, -0.44, 0.47, -1, 0);
  ctx.fill();
  ctx.fillStyle = '#ff98ae';
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.quadraticCurveTo(0.35, 0.3, 0.82, 0);
  ctx.quadraticCurveTo(0.32, 0.72, -1, 0);
  ctx.fill();
}

function glint(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#fff9d3';
  ctx.beginPath();
  ctx.moveTo(0, -1);
  for (let i = 0; i < 4; i++) {
    ctx.bezierCurveTo(0.08, -0.34, 0.32, -0.08, 1, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fill();
}

function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  opacity: number
) {
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = '#fffbd7';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.67, 0, 0, tau);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

interface Ripple {
  x: number;
  y: number;
  start: number;
}

function surface(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  ripples: Ripple[]
) {
  const scale = Math.min(w / 880, h / 700, 1.5);
  ctx.lineWidth = Math.max(0.7, scale * 0.85);
  // Stable, scattered positions keep the central lettering clear on resize.
  const count = w < 720 ? 41 : 74;
  for (let i = 0; i < count; i++) {
    const petals = i % 2;
    const x = w * ((((i * 0.618034 + 0.035 + petals * t * 0.009) % 1) + 1) % 1);
    const y = h * ((i * 0.367879 + 0.152 + 0.12 * sin(i * 14.2)) % 1);
    if (
      y > 0.35 * h &&
      y < 0.64 * h &&
      Math.abs(x / w - 0.5) < (w < h ? 0.46 : 0.3)
    )
      continue;
    if (y > 0.84 * h && Math.abs(x / w - 0.5) < (w < h ? 0.45 : 0.25)) continue;
    const phase = t * 0.72 + i * 1.41;
    const cx = x + (petals ? 22 : 6) * scale * sin(phase);
    const cy = y + (petals ? 14 : 4) * scale * cos(phase * 1.3);
    if (i % 4 === 0) {
      const age = (t * 0.22 + i * 0.489) % 1;
      ring(ctx, cx, cy, (12 + age * 54) * scale, sin(Math.PI * age) * 0.18);
    }
    ctx.save();
    ctx.translate(cx, cy);
    if (petals) {
      const size = (5 + ((i * 7) % 9)) * scale;
      ctx.rotate(phase * 0.16 + sin(phase) + i);
      ctx.scale(size, 0.8 * size);
      petal(ctx);
    } else {
      const light = 0.5 + 0.5 * cos(phase * 1.93);
      const r = (1.5 + 5.2 * light) * scale;
      ctx.globalAlpha = light * 0.94;
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.9);
      glow.addColorStop(0, '#ffe7a983');
      glow.addColorStop(1, '#ffe7a900');
      ctx.fillStyle = glow;
      ctx.fillRect(-r * 3, -r * 3, r * 6, r * 6);
      ctx.scale(r * 0.78, r);
      glint(ctx);
    }
    ctx.restore();
  }
  for (const ripple of ripples) {
    const age = (t - ripple.start) / 1.65;
    if (age >= 1) continue;
    const r = scale * (6 + 130 * (1 - (1 - age) ** 2));
    ring(ctx, ripple.x, ripple.y, r, 0.59 * (1 - age) ** 2);
    ring(ctx, ripple.x, ripple.y, r * 0.73, 0.34 * (1 - age) ** 2);
  }
}

export function createFlat(
  canvas: HTMLCanvasElement,
  skins: HTMLImageElement[]
): Water | null {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const ctx = context;
  const koi = createKoi(window.innerWidth < window.innerHeight);
  const ripples: Ripple[] = [];
  let width = 0;
  let height = 0;
  let time = 0;
  let waiting = 0;
  let slowFrames = 0;
  let coarse = false;
  function setResolution() {
    const ratio = Math.min(
      devicePixelRatio,
      coarse ? 1.4 : 2,
      Math.sqrt(2_400_000 / (width * height))
    );
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
  }
  return {
    shore: { wipe: -1 },
    scroll: 0,
    setWater() {},
    warm() {},
    resize(w, h) {
      if (w === width && h === height) return;
      width = w;
      height = h;
      coarse = false;
      if (w && h) setResolution();
    },
    touch(x, y) {
      ripples.push({ x, y, start: time });
      if (ripples.length > 8) ripples.shift();
      for (const one of koi) {
        const near = Math.hypot(
          one.spine[0] + width / 2 - x,
          one.spine[1] + height / 2 - y
        );
        if (near < 210) one.hurry = Math.min(1.5, one.hurry + 0.8);
      }
    },
    draw(seconds) {
      if (!width || !height) return;
      waiting += seconds;
      if (seconds && waiting < 1 / 42) return;
      // Only ease the workload after sustained misses.
      slowFrames = seconds > 0.045 ? slowFrames + 1 : 0;
      if (!coarse && slowFrames >= 9) {
        coarse = true;
        setResolution();
      }
      const step = reducedMotion.matches ? 0 : waiting;
      waiting = 0;
      time += step;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      koi.forEach((one, i) => {
        swim(one, i, width, height, step, time, koi[0]);
        paintKoi(ctx, skins[i], one, coarse);
      });
      ctx.restore();
      surface(ctx, width, height, time, ripples);
    },
    dispose() {},
  };
}
