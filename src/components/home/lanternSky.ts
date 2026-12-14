type Lantern = { x: number; y: number; size: number; age: number };

// A translucent paper shell with a hot centre, in local lantern coordinates.
// Paint it once. All moving lights reuse this small canvas, including the glow.
function lanternSprite() {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 300;
  const ctx = sprite.getContext('2d')!;
  ctx.scale(3, 3);
  ctx.translate(50, 46);
  const glow = ctx.createRadialGradient(0, 4, 0, 0, 4, 49);
  glow.addColorStop(0, '#fff68c');
  glow.addColorStop(0.22, '#ff8b33a3');
  glow.addColorStop(0.5, '#ff693536');
  glow.addColorStop(1, '#ff562c00');
  ctx.fillStyle = glow;
  ctx.fillRect(-50, -46, 100, 100);
  const paper = ctx.createLinearGradient(0, -13, 0, 12);
  paper.addColorStop(0, '#ff6939');
  paper.addColorStop(0.42, '#ffaf45');
  paper.addColorStop(0.92, '#ffffb4');
  paper.addColorStop(1, '#f4893a');
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(-7, 11);
  ctx.lineTo(-10, -9);
  ctx.bezierCurveTo(-11, -15, 11, -15, 10, -9);
  ctx.lineTo(7, 11);
  ctx.quadraticCurveTo(0, 15, -7, 11);
  ctx.fill();
  ctx.fillStyle = '#fffbbe';
  ctx.beginPath();
  ctx.ellipse(0, 10, 6.5, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  return sprite;
}

export function createLanternSky(
  canvas: HTMLCanvasElement,
  mountains: HTMLElement
) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const ctx = context;
  const sprite = lanternSprite();
  const motes = Array.from({ length: 86 }, () => ({
    x: Math.random(),
    y: Math.random(),
    depth: Math.random(),
  }));
  // Positions are fractions of the viewport so the wind field survives rotation.
  const lanterns: Lantern[] = [];
  let width = 1,
    height = 1;
  let time = 0,
    last = 0;
  let frame: number | null = null;
  let targetX = 0,
    targetY = 0,
    wind = 0,
    lift = 0;
  let visible = false,
    paused = true;

  function drawLantern(x: number, y: number, size: number, tilt: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.drawImage(sprite, -2.5 * size, -2.3 * size, size * 5, size * 5);
    ctx.restore();
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    mountains.style.transform = `translate3d(${wind * -10}px, ${lift * -7}px, 0)`;
    for (const { x, y, depth } of motes) {
      const left =
        x * width + wind * depth * 30 + Math.sin(time * 0.35 + x * 67) * 15;
      const top =
        ((y + 1 - ((time * (0.005 + 0.015 * depth)) % 1)) % 1) * height +
        lift * depth * 22;
      ctx.fillStyle = `rgba(255, 220, 146, ${0.48 + 0.36 * Math.sin(time * 1.3 + y * 42)})`;
      ctx.beginPath();
      ctx.arc(left, top, 0.4 + depth * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant lights in the valley move more slowly than hand-launched ones.
    for (let i = 0; i < 12; i++) {
      const t = (i * 0.313 + time * (0.01 + i * 0.0007)) % 1;
      const x = ((i * 0.381 + 0.37) % 1) * width + 18 * Math.sin(t * 5 + i);
      const y = height * (0.96 - 0.92 * t);
      const fade = Math.min(1, t * 9, (1 - t) * 8);
      const behindTitle = x < width * 0.48 && t > 0.25 && t < 0.72;
      ctx.globalAlpha = fade * (behindTitle ? 0.1 : 0.9);
      drawLantern(
        x + wind * i,
        y + lift * i,
        3 + ((i * 7) % 12),
        0.2 * Math.sin(i + 4 * t)
      );
    }
    for (const { x, y, size, age } of lanterns) {
      const left = x * width + 32 * Math.sin(age * 0.84) + 12 * wind;
      const top = y * height;
      if (age < 1.5) {
        // Embers scatter from the base, lagging behind as the lantern rises.
        ctx.fillStyle = '#ffdf8b';
        ctx.globalAlpha = 1 - age / 1.5;
        for (let i = 0; i < 16; i++) {
          const dx = Math.cos(i * 2.4) * (size * 0.4 + age * 45);
          const dy = (i % 5) * 15 * age + age * age * 25;
          ctx.fillRect(left + dx, top + size / 2 + dy, 2, 3);
        }
      }
      ctx.globalAlpha = Math.min(1, age * 6);
      drawLantern(left, top, size, 0.21 * Math.cos(age * 0.84));
    }
    ctx.globalAlpha = 1;
  }

  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    wind += (targetX - wind) * dt * 4;
    lift += (targetY - lift) * dt * 4;
    for (let i = lanterns.length - 1; i >= 0; i--) {
      const light = lanterns[i];
      light.age += dt;
      light.y -= (dt * (55 + 45 * Math.exp(-light.age * 3))) / height;
      if (light.y < -0.1) lanterns.splice(i, 1);
    }
    paint();
    frame = requestAnimationFrame(tick);
  }

  function release(x = 0.55 + Math.random() * 0.26, y = 0.85) {
    if (frame === null) return;
    if (lanterns.length >= 24) lanterns.shift();
    lanterns.push({ x, y, age: 0, size: 20 + Math.random() * 12 });
  }

  function launch(event: MouseEvent) {
    release(event.offsetX / width, event.offsetY / height);
  }

  function move(event: PointerEvent) {
    targetX = (2 * event.offsetX) / width - 1;
    targetY = (2 * event.offsetY) / height - 1;
  }

  function reset() {
    targetX = targetY = 0;
  }

  function sync() {
    if (!paused && visible && !document.hidden) {
      if (frame !== null) return;
      canvas.addEventListener('click', launch);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerleave', reset);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      canvas.removeEventListener('click', launch);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', reset);
      reset();
    }
  }

  const resize = new ResizeObserver(() => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const scale = Math.min(window.devicePixelRatio, 1.5);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    paint();
  });
  const viewport = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  });
  resize.observe(canvas);
  viewport.observe(canvas);
  document.addEventListener('visibilitychange', sync);

  return {
    release,
    setPaused(value: boolean) {
      paused = value;
      sync();
    },
    dispose() {
      paused = true;
      sync();
      resize.disconnect();
      viewport.disconnect();
      document.removeEventListener('visibilitychange', sync);
    },
  };
}
