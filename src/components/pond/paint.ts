// The original Kohaku painting uses a 570 × 240 skin for each koi. Its
// centreline runs from the whiskers (x = 0) to the two tail tips (x = 570).
// Integrate a travelling wave down the spine, then paint narrow cross
// sections in its local frame. No pixel reads or GL context are needed.
const tau = 2 * Math.PI;
const { sin, cos } = Math;

function swim(
  ctx: CanvasRenderingContext2D,
  skin: HTMLImageElement,
  index: number,
  width: number,
  height: number,
  seconds: number,
  coarse: boolean
) {
  if (!skin.naturalWidth) return;
  const top = index === 0;
  const portrait = width < height;
  const phase = seconds * (top ? 0.75 : 0.66);
  const scale = Math.min(width / (portrait ? 758 : 1440), height / (portrait ? 1640 : 900));
  const x = width * (portrait ? (top ? 0.52 : 0.5) : top ? 0.275 : 0.722);
  const y = height * (portrait ? (top ? 0.237 : 0.75) : top ? 0.221 : 0.751);
  const sway = (top ? 1 : -1) * (portrait ? 26 : 46);
  const heading = (top ? 2.87 : -0.31) + 0.11 * sin(phase);
  const bend = top ? -1.13 : -1.35;
  const size = scale * (top ? 0.96 : 0.88);
  const beat = phase * 3 + index * 3.6;
  function angle(u: number) {
    const q = u / 580;
    return heading + bend * (q - 0.4) + (0.018 + 0.32 * q ** 1.5) * sin(beat - 6.7 * q);
  }

  ctx.save();
  ctx.translate(x + sway * scale * cos(phase), y + (top ? -26 : 18) * scale * sin(phase));
  ctx.scale(size, size);

  // Soft shadow below the body, offset in the direction of the light.
  ctx.save();
  ctx.translate(7, 31);
  ctx.rotate(heading);
  ctx.scale(258, 78);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shade.addColorStop(0, '#001d29a0');
  shade.addColorStop(0.6, '#001d2973');
  shade.addColorStop(1, '#001d2900');
  ctx.fillStyle = shade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  // Keep sections about four screen pixels wide even on a small phone.
  const step = (size < 0.65 ? 8 : 4) * (coarse ? 2 : 1);
  // The shoulder is the anchor. Walk back to the nose first so the tail
  // can kick freely while the head stays almost still.
  let px = 0;
  let py = 0;
  for (let u = 0; u < 200; u += step) {
    const length = Math.min(200 - u, step);
    const a = angle(u + length / 2);
    px -= cos(a) * length;
    py -= sin(a) * length;
  }
  // The base frame is a uniform scale (including device density) and
  // translation. Set the whole section's transform in one canvas call.
  const { a: s, e: ox, f: oy } = ctx.getTransform();
  let edge = angle(0);
  for (let u = 0; u < 568; u += step) {
    const next = angle(u + step);
    const a = (edge + next) / 2;
    const dx = cos(a);
    const dy = sin(a);
    ctx.setTransform(s * dx, s * dy, -s * dy, s * dx, ox + s * px, oy + s * py);
    // Overlap on the outside of each bend keeps neighbouring scales joined.
    const bleed = 0.55 + 48 * Math.abs(next - edge);
    edge = next;
    ctx.drawImage(skin, u - bleed, 0, step + 2 * bleed, 240, -bleed, -120, step + 2 * bleed, 240);
    px += dx * step;
    py += dy * step;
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

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, opacity: number) {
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

function surface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, ripples: Ripple[]) {
  const scale = Math.min(w / 880, h / 700, 1.5);
  ctx.lineWidth = Math.max(0.7, scale * 0.85);
  // Stable, scattered positions keep the central lettering clear on resize.
  const count = w < 720 ? 41 : 74;
  for (let i = 0; i < count; i++) {
    const x = w * ((i * 0.618034 + 0.035) % 1);
    const y = h * ((i * 0.367879 + 0.152 + 0.12 * sin(i * 14.2)) % 1);
    if (y > 0.35 * h && y < 0.64 * h && Math.abs(x / w - 0.5) < (w < h ? 0.46 : 0.3)) continue;
    if (y > 0.84 * h && Math.abs(x / w - 0.5) < (w < h ? 0.45 : 0.25)) continue;
    const phase = t * 0.72 + i * 1.41;
    const cx = x + (i % 2 ? 22 : 6) * scale * sin(phase);
    const cy = y + (i % 2 ? 14 : 4) * scale * cos(phase * 1.3);
    if (i % 4 === 0) {
      const age = (t * 0.22 + i * 0.489) % 1;
      ring(ctx, cx, cy, (12 + age * 54) * scale, sin(Math.PI * age) * 0.18);
    }
    ctx.save();
    ctx.translate(cx, cy);
    if (i % 2) {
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

export function paintPond(canvas: HTMLCanvasElement, skins: HTMLImageElement[], still = false) {
  const context = canvas.getContext('2d');
  if (!context) return () => {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ripples: Ripple[] = [];
  let width = 0;
  let height = 0;
  let time = 0;
  let previous = 0;
  let frame = 0;
  let visible = true;
  let slowFrames = 0;
  let coarse = false;
  function draw() {
    const ctx = context!;
    ctx.clearRect(0, 0, width, height);
    skins.forEach((skin, i) => swim(ctx, skin, i, width, height, time, coarse));
    surface(ctx, width, height, time, ripples);
  }
  function tick(now: number) {
    const elapsed = now - previous;
    if (elapsed > 1000 / 42) {
      // Only ease the workload after sustained misses. Keep the water,
      // lotus and type sharp regardless of the animation resolution.
      slowFrames = elapsed > 45 ? slowFrames + 1 : 0;
      if (!coarse && slowFrames >= 9) {
        coarse = true;
        setResolution();
      }
      time += Math.min(0.08, elapsed / 1000);
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (document.hidden || !visible || !width || !height) return;
    draw();
    slowFrames = 0;
    previous = performance.now();
    if (!still && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function setResolution() {
    const ratio = Math.min(devicePixelRatio, coarse ? 1.4 : 2, Math.sqrt(2_400_000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context!.scale(ratio, ratio);
  }
  function size() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    coarse = false;
    if (width && height) setResolution();
    sync();
  }
  function disturb(e: PointerEvent) {
    if (!frame || !e.isPrimary) return;
    const last = ripples.at(-1);
    if (e.type === 'pointermove' && last && time - last.start < 0.24) return;
    ripples.push({ x: e.offsetX, y: e.offsetY, start: time });
    if (ripples.length > 8) ripples.shift();
  }
  const resize = new ResizeObserver(size);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  resize.observe(canvas);
  skins.forEach((skin) => skin.addEventListener('load', sync));
  canvas.addEventListener('pointerdown', disturb);
  canvas.addEventListener('pointermove', disturb);
  reduced.addEventListener('change', size);
  document.addEventListener('visibilitychange', sync);
  size();
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    observer.disconnect();
    skins.forEach((skin) => skin.removeEventListener('load', sync));
    canvas.removeEventListener('pointerdown', disturb);
    canvas.removeEventListener('pointermove', disturb);
    reduced.removeEventListener('change', size);
    document.removeEventListener('visibilitychange', sync);
  };
}
