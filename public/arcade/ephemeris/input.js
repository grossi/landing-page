// Mouse, keys and thumbs, reported to the game as they are. How they feel
// (ramps, rate limits, which one steers) is the game's: src/flight.blood.
const STICK_RADIUS = 56, BURN_SLOP = 12;
const PASSIVE = /^(Tab|Escape|CapsLock|NumLock|ScrollLock|ContextMenu|Shift|Control|Alt|Meta|OS|F\d+)/;
const unit = (v) => Math.max(-1, Math.min(1, v));

export function createInput(area, { burnZone, slowZone, indicator, enabled, press, command }) {
  const keys = new Set();
  // held when the game last let go: they count again only once pressed afresh
  const stale = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const touches = new Map();
  // the thumbs that are on a button, and which: one that goes over to the other presses that
  const pressing = new Map();
  let anchor = null, stick = { x: 0, y: 0 }, touching = false;
  // how far the mouse, or the thumb that steers, has gone since the game last asked, pixels;
  // and where the mouse was seen last, if it is here
  let gone = { x: 0, y: 0 }, seen = null;

  const drawStick = () => {
    indicator.hidden = !anchor;
    if (!anchor) return;
    const r = STICK_RADIUS / Math.max(1, Math.hypot(stick.x, stick.y));
    indicator.style.transform = `translate(${anchor.x}px, ${anchor.y}px)`;
    indicator.style.setProperty('--x', `${r * stick.x}px`);
    indicator.style.setProperty('--y', `${r * stick.y}px`);
  };
  function release() {
    for (const k of keys) stale.add(k);
    keys.clear();
    touches.clear();
    pressing.clear();
    Object.assign(mouse, { x: 0, y: 0, down: false });
    anchor = seen = null;
    stick = { x: 0, y: 0 };
    gone = { x: 0, y: 0 };
    touching = false;
    drawStick();
  }
  /** The button that is under a thumb, or null: where they lie close, the one whose middle is nearer. */
  const under = (e) => {
    let found = null, least = Infinity;
    for (const [name, zone] of [['burn', burnZone], ['slow', slowZone]]) {
      const r = zone.getBoundingClientRect(), off = Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2);
      const on = r.width > 0 && e.clientX >= r.left - BURN_SLOP && e.clientX <= r.right + BURN_SLOP && e.clientY >= r.top - BURN_SLOP && e.clientY <= r.bottom + BURN_SLOP;
      if (on && off < least) [found, least] = [name, off];
    }
    return found;
  };

  area.addEventListener('pointerdown', (e) => {
    if (!enabled() || (e.pointerType !== 'touch' && e.button !== 0)) return;
    const spent = press();
    if (e.pointerType !== 'touch') {
      if (!spent) mouse.down = true;
      return;
    }
    // (a tap that was for the menu does not steer)
    if (spent) return;
    touching = true;
    const button = under(e);
    if (button) {
      pressing.set(e.pointerId, button);
      return;
    }
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!anchor) {
      anchor = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stick = { x: 0, y: 0 };
      drawStick();
    }
  });
  // from the window: full down is where the speed is, and it must not
  // take the stick out of the hand
  addEventListener('pointermove', (e) => {
    if (!enabled()) return;
    if (e.pointerType !== 'touch') {
      const r = area.getBoundingClientRect();
      mouse.x = unit(((e.clientX - r.left) / r.width) * 2 - 1);
      mouse.y = unit(1 - ((e.clientY - r.top) / r.height) * 2);
      if (seen) gone = { x: gone.x + e.clientX - seen.x, y: gone.y + e.clientY - seen.y };
      seen = { x: e.clientX, y: e.clientY };
      touching = false;
      return;
    }
    // (beside both it keeps what it holds: a thumb drifts)
    if (pressing.has(e.pointerId)) pressing.set(e.pointerId, under(e) ?? pressing.get(e.pointerId));
    const t = touches.get(e.pointerId);
    if (!t) return;
    if (anchor?.id === e.pointerId) gone = { x: gone.x + e.clientX - t.x, y: gone.y + e.clientY - t.y };
    Object.assign(t, { x: e.clientX, y: e.clientY });
    if (anchor?.id === e.pointerId) {
      stick = { x: unit((e.clientX - anchor.x) / STICK_RADIUS), y: unit((e.clientY - anchor.y) / STICK_RADIUS) };
      drawStick();
    }
  });
  // a mouse that has gone elsewhere leaves the ship flying straight
  document.documentElement.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') mouse.x = mouse.y = 0;
    if (e.pointerType !== 'touch') seen = null;
  });
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') {
      mouse.down = false;
      return;
    }
    pressing.delete(e.pointerId);
    touches.delete(e.pointerId);
    if (anchor?.id === e.pointerId) {
      const next = touches.entries().next().value;
      anchor = next ? { id: next[0], ...next[1] } : null;
      stick = { x: 0, y: 0 };
      drawStick();
    }
  });
  // a button-up can be lost to a menu; any move that says it is up ends the burn
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && !(e.buttons & 1)) mouse.down = false; });
  addEventListener('contextmenu', () => { mouse.down = false; });
  addEventListener('keydown', (e) => {
    // the browser's own shortcuts are none of the game's
    if (!enabled() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('a, button, input, textarea, select, dialog')) {
      stale.add(e.code);
      // (held on, it would close the pause that it has just opened)
      if (e.repeat && e.code === 'Escape') e.preventDefault();
      return;
    }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) {
      if (!stale.has(e.code)) keys.add(e.code);
      return;
    }
    stale.delete(e.code);
    // (a key that opens something must not go on to close it: Esc)
    const used = command(e.code);
    if (used) e.preventDefault();
    if (used || PASSIVE.test(e.code)) return;
    if (press(e.code)) stale.add(e.code);
    else keys.add(e.code);
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    stale.delete(e.code);
  });
  for (const type of ['blur', 'pointercancel', 'touchcancel']) addEventListener(type, release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  const thumbOn = (button) => [...pressing.values()].includes(button);
  const burning = () => mouse.down || thumbOn('burn') || keys.has('Space') || keys.has('KeyW'), slowing = () => thumbOn('slow') || keys.has('KeyS');
  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const across = () => held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'), along = () => held('ArrowDown') - held('ArrowUp');
  return {
    release,
    /** Whether there is a hand on it at this moment: a key, a thumb, the burn or the brake, but not a mouse that looks round. */
    held: () => anchor !== null || burning() || slowing() || across() !== 0 || along() !== 0,
    /** px, py, kx, ky, touch, tx, ty, burn, slow, lx, ly: the order `eph_frame` reads. What has
     *  been read of a move is not read again. */
    read() {
      const { x, y } = gone, high = area.clientHeight || 1;
      gone = { x: 0, y: 0 };
      return [
        mouse.x, mouse.y,
        across(), along(),
        touching ? 1 : 0, stick.x, stick.y,
        burning() ? 1 : 0, slowing() ? 1 : 0,
        x / high, y / high,
      ];
    },
  };
}
