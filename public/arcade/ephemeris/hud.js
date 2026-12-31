// The speed over the picture. The page is only touched where something has changed.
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
    show(s) {
      style('heat', 'opacity', s.heat.toFixed(2));
      style('throttle', '--throttle', s.throttle.toFixed(3));
      $('throttle').dataset.burn = String(s.burns);
      $('slow').dataset.on = String(s.slows);
    },
  };
}
