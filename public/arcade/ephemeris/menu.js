// The screens round a flight: the title and the pause. What they lead to is the page's: host.js.
const $ = (id) => document.getElementById(id);

/** `on` has what the buttons do. */
export function createMenu({ flights, on }) {
  let open = false;
  /** The title: a flight that was left comes before a new one. */
  function show() {
    flights.look();
    $('play').textContent = flights.left ? 'Continue' : 'Play';
    $('afresh').hidden = !flights.left;
  }
  /** The flight stands still until the pilot goes on. */
  function pause() {
    open = true;
    on.reading();
    const kept = flights.keep();
    $('pausetext').textContent = kept ? 'This flight is kept. Leave it, or close the page: it waits here as you see it.'
      : 'This browser keeps nothing for the page, so a flight that you leave is lost.';
    $('leave').textContent = kept ? 'Save and leave' : 'Leave';
    $('pause').showModal();
    // not the button: a Space still held for the burn would press it
    $('pause').focus();
  }

  const click = (id, fn) => $(id).addEventListener('click', (ev) => { ev.currentTarget.blur(); fn(); });
  // (on the burn the mouse is the stick, wherever it is: an instrument it happens to be on is not meant)
  const instrument = (id, fn) => click(id, () => { if (!on.steering()) fn(); });
  click('play', on.play);
  click('afresh', on.afresh);
  instrument('menuback', pause);
  instrument('radar', on.radar);
  instrument('throttle', on.hover);
  click('goon', () => $('pause').close());
  click('leave', () => { $('pause').close(); on.leave(); });
  $('pause').addEventListener('close', () => { open = false; on.back(); });
  return {
    show, pause,
    close: () => $('pause').close(),
    /** Whether something is being read, and the flight stands still for it. */
    get open() { return open; },
  };
}
