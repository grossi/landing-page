import { createFlock, moveFlock, gather, seedBay } from './flock.js';

export const goal = 1000;
export const capacity = 3000;
const tau = Math.PI * 2;
const { sin, cos, atan2, exp, sqrt } = Math;
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x));

// The camera measures the short side of the viewport in world units. As the
// flock grows in area, the distance you can see grows with its diameter.
function field(count) {
  return 11.8 + 5.1 * (sqrt(count) - 1);
}

export function newFlight(random = Math.random) {
  const f = {
    x: 0,
    y: 0,
    time: 0,
    heading: 0,
    bank: 0,
    turn: 0,
    look: 1,
    dx: 0,
    dy: 1,
    speed: 11,
    span: field(1),
    altitude: 11.2,
    random,
    flock: createFlock(),
    schools: [],
    thousandAt: null,
    fullAt: null,
  };
  seedBay(f);
  return f;
}

function keyHeading(keys) {
  const x = Number(!!(keys.ArrowRight || keys.KeyD)) - Number(!!(keys.ArrowLeft || keys.KeyA));
  const y = Number(!!(keys.ArrowUp || keys.KeyW)) - Number(!!(keys.ArrowDown || keys.KeyS));
  if (x || y) return atan2(x, y);
}

// Input and map coordinates share a fixed compass. The camera pitches down
// to reveal more of the coast, but neither its pitch nor the bird's roll can
// rotate the flight controls.
export function fly(f, input, dt) {
  const start = f.flock.members.length;
  if (input.pointerActive) {
    const { x, y } = input.pointer;
    if (x || y) f.heading = atan2(x, y);
  } else {
    f.heading = keyHeading(input.keys) ?? input.pendingHeading ?? f.heading;
  }
  input.pendingHeading = undefined;

  // Even at full speed, do not move more than one wingspan between contacts.
  const steps = Math.ceil(dt * 60);
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    f.time += h;
    const bearing = atan2(f.dx, f.dy);
    const arc = ((f.heading - bearing + 1.5 * tau) % tau) - Math.PI;
    const rotation = clamp(arc * (1 - exp(-9 * h)), h * (3.6 + 1.5 * exp(-f.span / 80)));
    f.dx = sin(bearing + rotation);
    f.dy = cos(bearing + rotation);
    f.look += (f.dy - f.look) * (1 - exp(-3 * h));
    f.turn += (rotation / h - f.turn) * (1 - exp(-7 * h));
    f.bank += (-clamp(f.turn * 0.3, 0.98) - f.bank) * (1 - exp(-8 * h));
    f.span += (field(f.flock.members.length) - f.span) * (1 - exp(-1.48 * h));
    f.speed = 8.2 + 0.22 * f.span;
    f.altitude = 8.5 + 2.7 * exp(-f.time * 1.7) + 0.18 * (f.span - field(1));
    f.x += f.dx * f.speed * h;
    f.y += f.dy * f.speed * h;
    moveFlock(f, h);
    if (f.fullAt) {
      // Let groups already in view glide out of sight after the final join.
      if (f.time - f.fullAt > 1.4) f.schools.length = 0;
      else
        for (const g of f.schools)
          for (const a of g.birds) {
            a.x += (sin(a.yaw) - f.dx) * f.speed * h;
            a.y += (cos(a.yaw) - f.dy) * f.speed * h;
          }
    } else {
      gather(f, h, capacity);
      const count = f.flock.members.length;
      if (count >= goal && !f.thousandAt) f.thousandAt = f.time;
      if (count === capacity) {
        f.fullAt = f.time;
      }
    }
  }
  return f.flock.members.length - start;
}

export function controls(host, view, isPlaying, launch) {
  const keys = {};
  const pointer = { x: 0, y: 0 };
  const input = {
    keys,
    pointer,
    pointerActive: false,
    pointerDown: false,
    touchDirection: 0,
    reset,
    dispose,
  };
  let thumb = null;
  function reset() {
    for (const key in keys) keys[key] = false;
    pointer.x = pointer.y = 0;
    input.pointerActive = input.pointerDown = false;
    input.pendingHeading = undefined;
    thumb = null;
  }
  function keyboard(e) {
    if (
      !['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'KeyA', 'KeyW', 'KeyS', 'KeyD'].includes(
        e.code
      ) ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return;
    e.preventDefault();
    keys[e.code] = e.type === 'keydown';
    if (e.type === 'keydown' && !e.repeat) {
      if (!isPlaying()) launch();
      input.pointerActive = false;
      // Preserve a tap whose keyup arrives before the next animation frame.
      input.pendingHeading = keyHeading(keys);
      thumb = null;
    }
  }
  function down(e) {
    if (e.isPrimary === false || e.button > 0 || e.target !== view.canvas) return;
    if (!isPlaying()) launch();
    input.pointerDown = true;
    if (e.pointerType === 'mouse') {
      move(e);
      return;
    }
    // A floating origin lets a thumb reverse direction without dragging all
    // the way back to the start of the gesture, even at the screen edge.
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
    input.pointerActive = false;
    if (e.isTrusted) view.canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!isPlaying() || e.isPrimary === false) return;
    if (thumb && e.pointerId === thumb.id) {
      const x = e.clientX - thumb.x,
        y = thumb.y - e.clientY;
      const distance = Math.hypot(x, y);
      if (distance < 5) return;
      if (distance > 35) {
        thumb.x = e.clientX - (x * 35) / distance;
        thumb.y = e.clientY + (y * 35) / distance;
      }
      pointer.x = x;
      pointer.y = y;
    } else if (!thumb && e.pointerType === 'mouse' && e.target === view.canvas) {
      const x = e.clientX - host.innerWidth * 0.5;
      const y = view.center - e.clientY;
      if (x * x + y * y < 64) return;
      pointer.x = x;
      pointer.y = y / view.foreshortening;
    } else return;
    input.pendingHeading = undefined;
    input.pointerActive = true;
  }
  function up(e) {
    if (thumb && e.pointerId !== thumb.id) return;
    if (thumb) {
      // A short flick may start and finish between consecutive frames.
      if (input.pointerActive) input.pendingHeading = atan2(pointer.x, pointer.y);
      input.pointerActive = false;
    }
    thumb = null;
    input.pointerDown = false;
  }
  function cancel(e) {
    if (e.isPrimary === false || (thumb && e.pointerId !== thumb.id)) return;
    reset();
  }
  const events = {
    keydown: keyboard,
    keyup: keyboard,
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    lostpointercapture: up,
    blur: reset,
    pointercancel: cancel,
    touchcancel: reset,
  };
  for (const [type, fn] of Object.entries(events)) host.addEventListener(type, fn);
  function dispose() {
    reset();
    for (const [type, fn] of Object.entries(events)) host.removeEventListener(type, fn);
  }
  return input;
}
