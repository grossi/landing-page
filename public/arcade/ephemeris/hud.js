// The readouts over the picture. The page is only touched where something has changed.
const $ = (id) => document.getElementById(id);

export function createHud() {
  const styled = new Map();
  let said = '';
  const style = (id, property, value) => {
    const key = id + property;
    if (styled.get(key) !== value) { styled.set(key, value); $(id).style.setProperty(property, value); }
  };
  return {
    /** The words, when the game says that they have changed. */
    tell(hud) { if (said !== hud.speed) $('speed').textContent = said = hud.speed; },
    /** All that moves with every frame of a flight. `s` is of state.js. */
    show(s, w, h) {
      const { marker } = s;
      style('heat', 'opacity', s.heat.toFixed(2));
      style('scope', 'opacity', marker.shown ? '1' : '0');
      style('tick', 'opacity', marker.strength > 0 && !marker.locked ? '1' : '0');
      style('tick', 'transform', `rotate(${(-marker.angle).toFixed(3)}rad)`);
      style('marker', 'opacity', marker.locked ? '1' : '0');
      if (marker.locked) style('marker', 'transform', `translate(${((marker.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((0.5 - marker.y * 0.5) * h).toFixed(1)}px)`);
      style('throttle', '--throttle', s.throttle.toFixed(3));
      $('throttle').dataset.burn = String(s.burns);
      $('throttle').setAttribute('aria-pressed', String(s.hovers));
    },
  };
}
