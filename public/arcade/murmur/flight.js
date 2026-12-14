export const rings = 24;
export const radius = 2.18;
const extent = { x: 6.5, y: 3.7 };
const clamp = (x, limit) => Math.max(-limit, Math.min(limit, x));

// Broad turns in the first stretch, then steeper climbs and quicker reversals.
// Mirror the course and vary the altitude of each stretch between flights.
function course() {
  const gates = [];
  const turns = [
    [
      [0, 0],
      [0.48, 0.2],
      [0.81, 0.53],
      [0.35, 0.66],
      [-0.29, 0.18],
      [-0.78, -0.34],
    ],
    [
      [-0.42, -0.68],
      [0.23, -0.5],
      [0.76, 0.12],
      [0.55, 0.77],
      [-0.2, 0.69],
      [-0.86, 0.14],
    ],
    [
      [-0.64, -0.75],
      [0.27, -0.41],
      [0.86, 0.55],
      [0.03, 0.87],
      [-0.78, 0.19],
      [-0.37, -0.61],
    ],
    [
      [0.51, -0.77],
      [0.82, 0.15],
      [-0.03, 0.79],
      [-0.9, 0.05],
      [-0.16, -0.76],
      [0.56, 0.09],
    ],
  ];
  const side = Math.random() < 0.5 ? -1 : 1;
  let distance = 36;
  for (const phrase of turns) {
    const height = (Math.random() < 0.5 ? -1 : 1) * (0.88 + 0.2 * Math.random());
    for (const [x, y] of phrase) {
      const homeX = x * extent.x * side,
        homeY = y * extent.y * height;
      gates.push({
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        distance,
        phase: Math.random() * Math.PI * 2,
        drift: Math.max(0, (gates.length - 5) / 18),
      });
      distance += 42;
    }
  }
  return gates;
}

// Later rings arc in the crosswind. Both drawing and scoring use the same
// centre, sampled at the exact crossing even when we step past the plane.
function drift(gate, distance) {
  const angle = gate.phase + Math.max(0, gate.distance - distance) * 0.078;
  gate.x = clamp(gate.homeX * (1 - gate.drift * 0.2) + gate.drift * 1.67 * Math.sin(angle), extent.x);
  gate.y = clamp(gate.homeY * (1 - gate.drift * 0.2) + gate.drift * 0.87 * Math.cos(angle), extent.y);
}

export function newFlight() {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    bank: 0,
    pitch: 0,
    distance: 0,
    gates: course(),
    next: 0,
    birds: 1,
    hits: 0,
    perfect: 0,
  };
}

export function fly(flight, input, dt, onCross) {
  const f = flight;
  const axis = (a, b) => Number(!!(input.keys[a] || input.keys[b]));
  const dx = axis('ArrowRight', 'KeyD') - axis('ArrowLeft', 'KeyA');
  const dy = axis('ArrowUp', 'KeyW') - axis('ArrowDown', 'KeyS');

  // Short integration steps bound the spring response at low refresh rates.
  const steps = Math.ceil(dt * 120);
  for (let i = 0; i < steps; i++) {
    const h = dt / steps;
    const beforeX = f.x,
      beforeY = f.y;
    const steer = (v, error, direction) => {
      if (input.pointerActive) {
        // Critically damped pursuit with a speed limit on large swipes.
        return v + (clamp(error * 12, 21) - v) * (1 - Math.exp(-40 * h));
      }
      return v + (direction * 11 - v) * (1 - Math.exp(-(direction ? 10 : 17) * h));
    };
    f.vx = steer(f.vx, input.pointer.x - f.x, dx);
    f.vy = steer(f.vy, input.pointer.y - f.y, dy);
    f.x = clamp(f.x + f.vx * h, extent.x);
    f.y = clamp(f.y + f.vy * h, extent.y);
    if (Math.abs(f.x) === extent.x) f.vx = 0;
    if (Math.abs(f.y) === extent.y) f.vy = 0;
    f.bank += (clamp(-f.vx * 0.067, 0.95) - f.bank) * (1 - Math.exp(-8 * h));
    f.pitch += (clamp(f.vy * 0.042, 0.53) - f.pitch) * (1 - Math.exp(-9 * h));

    const gate = f.gates[f.next];
    const remaining = gate && gate.distance - f.distance;
    const speed = 18 + (16 * f.next) / rings;
    f.distance += speed * h;
    if (!gate || f.distance < gate.distance) continue;
    drift(gate, f.distance);
    const t = remaining / (speed * h);
    const miss = Math.hypot(beforeX + (f.x - beforeX) * t - gate.x, beforeY + (f.y - beforeY) * t - gate.y);
    const earned = miss < radius * 0.46 ? 5 : miss <= radius ? 3 : 0;
    f.birds += earned;
    if (earned) f.hits++;
    if (earned === 5) f.perfect++;
    f.next++;
    onCross(gate, earned);
  }
  for (let i = f.next; i <= f.next + 1 && i < rings; i++) drift(f.gates[i], f.distance);
}

const steeringKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyS', 'KeyA', 'KeyD'];

// Touch uses relative motion, so a thumb can start anywhere without covering
// the swallow. On desktop the bird follows the mouse in the flight plane.
export function controls(window, flight, view, isPlaying, launch) {
  const keys = {};
  const pointer = { x: 0, y: 0 };
  const input = {
    keys,
    pointer,
    pointerDown: false,
    pointerActive: false,
    touchDirection: 0,
    reset,
    dispose,
  };
  let drag = null;
  function reset() {
    for (const key in keys) keys[key] = false;
    pointer.x = pointer.y = 0;
    input.pointerActive = input.pointerDown = false;
    drag = null;
  }
  function keyboard(e) {
    if (!steeringKeys.includes(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!isPlaying() && e.type === 'keydown' && !e.repeat) launch();
    keys[e.code] = e.type === 'keydown';
    if (!e.repeat && keys[e.code]) {
      input.pointerActive = false;
      drag = null;
    }
  }
  function down(e) {
    if (e.isPrimary === false || e.button > 0 || e.target !== view.canvas) return;
    if (!isPlaying()) launch();
    input.pointerDown = true;
    if (e.pointerType === 'mouse') move(e);
    else {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      pointer.x = flight.x;
      pointer.y = flight.y;
      input.pointerActive = true;
      if (e.isTrusted) view.canvas.setPointerCapture(e.pointerId);
    }
  }
  function move(e) {
    if (!isPlaying() || e.isPrimary === false) return;
    if (drag && e.pointerId === drag.id) {
      const scale = 1.45 / view.pixels;
      pointer.x = clamp(pointer.x + (e.clientX - drag.x) * scale, extent.x);
      pointer.y = clamp(pointer.y - (e.clientY - drag.y) * scale, extent.y);
      drag.x = e.clientX;
      drag.y = e.clientY;
    } else if (e.pointerType === 'mouse' && !drag && e.target === view.canvas) {
      pointer.x = clamp((e.clientX - window.innerWidth / 2) / view.pixelsX, extent.x);
      pointer.y = clamp((view.center - e.clientY) / view.pixelsY, extent.y);
    } else return;
    input.pointerActive = true;
  }
  function up(e) {
    if (drag && drag.id !== e.pointerId) return;
    drag = null;
    input.pointerDown = false;
  }
  const events = {
    keydown: keyboard,
    keyup: keyboard,
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    blur: reset,
    pointercancel: reset,
    touchcancel: reset,
    lostpointercapture: up,
  };
  for (const [type, fn] of Object.entries(events)) window.addEventListener(type, fn);
  function dispose() {
    reset();
    for (const [type, fn] of Object.entries(events)) window.removeEventListener(type, fn);
  }
  return input;
}
