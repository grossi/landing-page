// Birds live in a translating frame centered on the flock. x points east,
// y points north and h is the height within the formation.
const { sin, cos, sqrt, floor, exp, atan2 } = Math;
const tau = Math.PI * 2;
const links = 28;
const groups = 16,
  groupSize = 100;
export const wildLimit = groups * groupSize;
const cell = 2.7;
// Modulo indexing avoids a fresh Map on each frame. Buckets can wrap on a
// very wide turn, so every neighbor and contact still gets a distance test.
const stride = 128,
  mask = stride * stride - 1;
const mix = (a, b, t) => a + (b - a) * t;
const unit = (x) => Math.min(1, Math.max(0, x));

function bird(x, y, phase, size) {
  return {
    x,
    y,
    h: 0,
    vx: 0,
    vy: 0,
    vh: 0,
    yaw: 0,
    roll: 0,
    age: 0,
    phase,
    size,
    u: 0,
    side: 0,
    lift: 0,
    next: -1,
    ax: 0,
    ay: 0,
    ah: 0,
  };
}

export function createFlock() {
  const first = bird(0, 0, 0, 1);
  first.u = 0.39;
  return {
    members: [first],
    grid: new Int32Array(stride * stride).fill(-1),
    centerX: 0,
    centerY: 0,
    pass: 0,
    path: Array.from({ length: links + 1 }, () => ({ dx: 0, dy: 1, x: 0, y: 0, h: 0, width: 0 })),
  };
}

// A traveling bend through the formation. Each cross section remembers
// where the preceding one was heading, so a turn folds the tail back over
// the flock. Individual birds can leave that path to follow their neighbors.
function ribbon(f, r, dt) {
  const path = f.flock.path;
  const blend = 1 - exp(-dt * links * (1.1 + 2 / r));
  const t = f.time;
  const length = r * (2.93 + 0.56 * sin(t * 0.78) + Math.abs(f.turn) * 0.08);
  let x = f.dx * length * 0.42,
    y = f.dy * length * 0.42;
  for (let i = 0; i <= links; i++) {
    const a = path[i],
      b = path[i - 1] || f;
    a.dx = mix(a.dx, b.dx, i ? blend : 1);
    a.dy = mix(a.dy, b.dy, i ? blend : 1);
    const u = i / links;
    const p = u * 6.6 - t * 1.68;
    const curve = r * (0.58 * sin(p) + 0.23 * sin(p * 1.83 + t * 0.64));
    a.x = x + a.dy * curve;
    a.y = y - a.dx * curve;
    a.h = r * (0.17 * cos(p) + 0.1 * sin(u * 5 - t * 2));
    a.width = r * (0.93 + 0.37 * sin(p * 1.24 + 1.6)) * (0.2 + 0.8 * sqrt(4 * u * (1 - u)));
    x -= (a.dx * length) / links;
    y -= (a.dy * length) / links;
  }
}

function neighbors(a, members, grid) {
  // Each bird visits just the cells its wings can reach. Keep a bound on
  // work in the exceptionally dense knot at the beginning of a U-turn.
  const key = floor(a.x / cell) + floor(a.y / cell) * stride;
  let n = 0,
    ax = 0,
    ay = 0,
    ah = 0;
  outer: for (let row = -stride; row <= stride; row += stride) {
    for (let col = -1; col <= 1; col++) {
      let j = grid[(key + row + col) & mask];
      while (j >= 0) {
        const b = members[j];
        j = b.next;
        if (b === a) continue;
        const x = b.x - a.x,
          y = b.y - a.y,
          h = b.h - a.h;
        const d2 = x * x + y * y + h * h;
        if (d2 >= 6.25) continue;
        const pressure = 0.65 - (6.4 * Math.max(0, 2.36 - d2)) / (0.32 + d2);
        ax += x * pressure + (b.vx - a.vx) * 0.59;
        ay += y * pressure + (b.vy - a.vy) * 0.59;
        ah += h * pressure + (b.vh - a.vh) * 0.59;
        if (++n >= 12) break outer;
      }
    }
  }
  a.ax = ax;
  a.ay = ay;
  a.ah = ah;
}

export function moveFlock(f, dt) {
  const { members, grid, path } = f.flock;
  const count = members.length;
  const r = sqrt(count);
  const cloud = unit((count - 5) / 22);
  ribbon(f, r, dt);
  const interval = count < 350 ? 1 : count < 1400 ? 2 : 3;
  f.flock.pass = (f.flock.pass + 1) % interval;
  for (let i = f.flock.pass; i < count; i += interval) neighbors(members[i], members, grid);
  grid.fill(-1);
  const ease = 1 - exp(-dt * 7);
  const phase = f.time * 1.13;
  let sumX = 0,
    sumY = 0;
  for (let i = 0; i < count; i++) {
    const a = members[i];
    a.age += dt;
    const u = a.u * links;
    const p = path[floor(u)],
      q = path[floor(u) + 1];
    const part = u % 1;
    const phi = phase * 0.73 - a.u * 5.6;
    const cross = (a.side * cos(phi) - a.lift * sin(phi)) * mix(p.width, q.width, part);
    const vertical = (a.side * sin(phi) + a.lift * cos(phi)) * r * 0.37;
    // The first arrivals settle just off the lead bird's wingtips. The V
    // gradually opens into a single rolling shape with no privileged pilot.
    const row = Math.min(7, Math.ceil(i / 2));
    const side = i ? (i % 2 ? 1 : -1) * (1.55 + Math.sqrt(row) * 1.02) : 0;
    const back = row * 1.54;
    const x = mix(side * f.dy - back * f.dx, mix(p.x, q.x, part) + p.dy * cross, cloud);
    const y = mix(-side * f.dx - back * f.dy, mix(p.y, q.y, part) - p.dx * cross, cloud);
    const h = mix(f.bank * side * 0.35, mix(p.h, q.h, part) + vertical, cloud);
    const sway = sin(phase + a.phase);
    const spring = 25 - cloud * 8;
    const damping = 8 - cloud * 1.2;
    a.vx += ((x + 0.37 * sway - a.x) * spring - a.vx * damping + a.ax) * dt;
    a.vy += ((y + 0.54 * cos(phase * 1.4 + a.phase) - a.y) * spring - a.vy * damping + a.ay) * dt;
    a.vh += ((h + 0.46 * sin(phase * 1.8 + a.phase) - a.h) * spring - a.vh * damping + a.ah) * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.h += a.vh * dt;
    if (!i && !cloud) a.x = a.y = a.h = a.vx = a.vy = a.vh = 0;
    sumX += a.x;
    sumY += a.y;
    const yaw = atan2(f.dx * f.speed + a.vx, f.dy * f.speed + a.vy);
    const delta = yaw - a.yaw;
    a.yaw += atan2(sin(delta), cos(delta)) * ease;
    a.roll += (f.bank * 0.66 - 0.55 * sin(delta) + sway * 0.18 - a.roll) * ease;
    const key = floor(a.x / cell) + floor(a.y / cell) * stride;
    a.next = grid[key & mask];
    grid[key & mask] = i;
  }
  // Smooth the center through a mass arrival or a turn. The view follows
  // this point, but steering remains in the fixed horizontal frame.
  const follow = 1 - exp(-11 * dt);
  f.flock.centerX = mix(f.flock.centerX, sumX / count, follow);
  f.flock.centerY = mix(f.flock.centerY, sumY / count, follow);
}

function school(f, x, y, count, heading, initial = false) {
  const random = f.random;
  const spread = 1.4 + random() * 1.3;
  const group = {
    x,
    y,
    heading,
    phase: random() * tau,
    speed: 0.13 + random() * 0.21,
    age: initial ? 2 : 0,
    birds: [],
  };
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + group.phase + (random() - 0.5) * 0.51;
    const radius = (1.09 + random() * 0.42) * sqrt(i);
    const a = bird(x, y, random() * tau, 0.91 + random() * 0.2);
    a.side = (radius * cos(angle)) / sqrt(spread);
    a.lift = radius * sin(angle) * spread;
    a.yaw = heading;
    group.birds.push(a);
  }
  f.schools.push(group);
}

export function seedBay(f) {
  // A reachable first encounter in the direction of the initial glide.
  school(f, 0, 8.6, 1, 0, true);
  school(f, -1.3, 17.8, 2, -0.12, true);
  school(f, 4.7, 23, 3, 0.32, true);
  school(f, -6.6, 25, 3, -0.19, true);

  school(f, -5, -5.5, 2, -2.1, true);
  school(f, 4.8, -6, 2, 2.2, true);
  for (const group of f.schools) position(group, f.time);
}

function position(group, time) {
  const heading = group.heading + 0.27 * sin(time * 0.82 + group.phase);
  const dx = sin(heading),
    dy = cos(heading);
  for (const a of group.birds) {
    const bend = time * 1.27 + group.phase + a.lift * 0.22;
    const side = a.side + 0.48 * sin(time * 1.54 + a.phase) + sin(bend) * Math.abs(a.lift) * 0.41;
    const along = a.lift - Math.abs(side) * 0.65 + cos(bend) * 0.47;
    a.x = group.x + dy * side + dx * along;
    a.y = group.y - dx * side + dy * along;
    a.h = sin(time * 1.6 + a.phase) * 0.55 + a.lift * 0.23;
    a.yaw = heading + 0.31 * cos(bend);
    a.roll = 0.32 * cos(time * 1.5 + a.phase);
  }
}

// Maintain a moving neighborhood of free-flying groups in every direction.
// Each group stays in the world as you turn back or pull the camera away.
function populate(f) {
  if (f.schools.length >= groups) return;
  const span = f.span;
  const random = f.random;
  const count = f.flock.members.length;
  for (let k = 0; f.schools.length < groups && k < 12; k++) {
    const theta = random() * tau;
    // New groups enter from the edge of the view. Avoid placing them
    // directly in the glide path, so choices matter right from takeoff.
    const ahead = sin(theta) * f.dx + cos(theta) * f.dy;
    if (f.time < 1.3 && ahead > -0.1) continue;
    if (ahead > 0.965 && random() < 0.53) continue;
    const distance = (0.61 + random() * 0.55) * span;
    const x = sin(theta) * distance,
      y = cos(theta) * distance;
    const space = 0.31 * span;
    if (f.schools.some((g) => (g.x - x) ** 2 + (g.y - y) ** 2 < space ** 2)) continue;
    const birds = Math.min(groupSize, 1 + floor((1.9 + count * 0.142) * (0.31 + random())));
    school(f, x, y, birds, theta + (random() - 0.5) * 3);
  }
}

function touching(flock, a) {
  const key = floor(a.x / cell) + floor(a.y / cell) * stride;
  for (let row = -stride; row <= stride; row += stride) {
    for (let col = -1; col <= 1; col++) {
      let j = flock.grid[(key + row + col) & mask];
      while (j >= 0) {
        const b = flock.members[j];
        const dx = b.x - a.x,
          dy = b.y - a.y;
        // Contact uses the silhouettes in the flight plane. Flapping and
        // vertical bobbing cannot turn a visible wing touch into a miss.
        const reach = 1.18 * (a.size + b.size);
        if (dx * dx + dy * dy < reach * reach) return true;
        j = b.next;
      }
    }
  }
  return false;
}

export function gather(f, dt, limit) {
  const distance = f.speed * dt;
  for (let i = f.schools.length - 1; i >= 0; i--) {
    const g = f.schools[i];
    g.age += dt;
    const heading = g.heading + 0.27 * sin(f.time * 0.82 + g.phase);
    g.x += (sin(heading) * g.speed - f.dx) * distance;
    g.y += (cos(heading) * g.speed - f.dy) * distance;
    if (g.x * g.x + g.y * g.y > (1.75 * f.span) ** 2 && g.age > 2.45) {
      f.schools.splice(i, 1);
      continue;
    }
    position(g, f.time);
    if (g.x * g.x + g.y * g.y > (0.82 * f.span) ** 2) continue;
    for (let j = g.birds.length - 1; j >= 0; j--) {
      const a = g.birds[j];
      if (g.age < 0.18 || !touching(f.flock, a)) continue;
      // Transfer the actual bird, keeping its pose and point of contact.
      g.birds.splice(j, 1);
      a.vx = (sin(a.yaw) * g.speed - f.dx) * f.speed * 0.52;
      a.vy = (cos(a.yaw) * g.speed - f.dy) * f.speed * 0.52;
      const angle = f.random() * tau,
        r = sqrt(f.random());
      a.u = f.random();
      a.side = cos(angle) * r;
      a.lift = sin(angle) * r;
      f.flock.members.push(a);
      if (f.flock.members.length === limit) return;
    }
    if (!g.birds.length) f.schools.splice(i, 1);
  }
  // If the player flies away from all the local groups, another pair
  // crosses the edge of the forward view instead of leaving an empty map.
  if (f.time > 1.6 && !f.schools.some((g) => g.x * g.x + g.y * g.y < (0.58 * f.span) ** 2)) {
    if (f.schools.length === groups) {
      let far = 0;
      for (let i = 1; i < groups; i++) {
        const a = f.schools[far],
          b = f.schools[i];
        if (a.x * a.x + a.y * a.y < b.x * b.x + b.y * b.y) far = i;
      }
      f.schools.splice(far, 1);
    }
    const wing = f.random() < 0.5 ? -1 : 1;
    school(
      f,
      (f.dx * 0.46 + f.dy * wing * 0.32) * f.span,
      (f.dy * 0.46 - f.dx * wing * 0.32) * f.span,
      Math.min(36, 2 + floor(f.flock.members.length * 0.05)),
      atan2(f.dx, f.dy) - wing * 1.2
    );
  }
  populate(f);
}
