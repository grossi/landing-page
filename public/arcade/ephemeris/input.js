// Mouse, keys and thumbs, reported to the game as they are. How they feel
// (ramps, rate limits, which one steers) is the game's: src/flight.blood.
const STICK_RADIUS = 56, BURN_SLOP = 12;
const PASSIVE = /^(Tab|Escape|CapsLock|NumLock|ScrollLock|ContextMenu|Shift|Control|Alt|Meta|OS|F\d+)/;
const unit = (v) => Math.max(-1, Math.min(1, v));

export function createInput(area, { burnZone, indicator, enabled, press, command }) {
  const keys = new Set();
  // held when the game last let go: they count again only once pressed afresh
  const stale = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const touches = new Map();
  let anchor = null, stick = { x: 0, y: 0 }, burnTouch = null, touching = false;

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
    Object.assign(mouse, { x: 0, y: 0, down: false });
    anchor = burnTouch = null;
    stick = { x: 0, y: 0 };
    touching = false;
    drawStick();
  }
  const inBurn = (e) => {
    const r = burnZone.getBoundingClientRect();
    return r.width > 0 && e.clientX >= r.left - BURN_SLOP && e.clientX <= r.right + BURN_SLOP && e.clientY >= r.top - BURN_SLOP && e.clientY <= r.bottom + BURN_SLOP;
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
    if (burnTouch === null && inBurn(e)) {
      burnTouch = e.pointerId;
      return;
    }
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!anchor) {
      anchor = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stick = { x: 0, y: 0 };
      drawStick();
    }
  });
  // from the window: full down is where the readouts are, and they must not
  // take the stick out of the hand
  addEventListener('pointermove', (e) => {
    if (!enabled()) return;
    if (e.pointerType !== 'touch') {
      const r = area.getBoundingClientRect();
      mouse.x = unit(((e.clientX - r.left) / r.width) * 2 - 1);
      mouse.y = unit(1 - ((e.clientY - r.top) / r.height) * 2);
      touching = false;
      return;
    }
    const t = touches.get(e.pointerId);
    if (!t) return;
    Object.assign(t, { x: e.clientX, y: e.clientY });
    if (anchor?.id === e.pointerId) {
      stick = { x: unit((e.clientX - anchor.x) / STICK_RADIUS), y: unit((e.clientY - anchor.y) / STICK_RADIUS) };
      drawStick();
    }
  });
  // a mouse that has gone elsewhere leaves the ship flying straight
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouse.x = mouse.y = 0; });
  addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') {
      mouse.down = false;
      return;
    }
    if (burnTouch === e.pointerId) burnTouch = null;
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

  const burning = () => mouse.down || burnTouch !== null || keys.has('Space');
  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const across = () => held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'), along = () => held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
  return {
    release, burning,
    /** Whether there is a hand on it at this moment: a key, a thumb or the burn, but not a mouse that looks round. */
    held: () => anchor !== null || burning() || across() !== 0 || along() !== 0,
    /** px, py, kx, ky, touch, tx, ty, burn: the order `eph_frame` reads. */
    read: () => [
      mouse.x, mouse.y,
      across(), along(),
      touching ? 1 : 0, stick.x, stick.y,
      burning() ? 1 : 0,
    ],
  };
}
