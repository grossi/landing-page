// The way into and out of a game. Its opening picture is up from the first
// moment, the game appears over it once it draws, and leaving uncovers the
// picture again: the site opens out of the same one.
const picture = document.querySelector('.opening');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

// The module of the game has run by now, and its first frame is next.
addEventListener('load', () => {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.documentElement.classList.add('drawn'))
  );
});

document.querySelector('.game-return')?.addEventListener('click', (event) => {
  if (
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  if (quiet.matches) return;
  event.preventDefault();
  document.body.classList.add('leaving');
  setTimeout(() => location.assign(event.target.closest('a').href), 230);
});

// By the link or by the browser's back button.
addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem('opening', picture.dataset.game);
  } catch {
    // Without storage the site opens as on any visit.
  }
});
// The page may be kept and shown again.
addEventListener('pageshow', () => document.body.classList.remove('leaving'));
