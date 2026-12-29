// Let the game sink into the dark before the browser goes back to the site,
// which opens out of the same colour.
const still = matchMedia('(prefers-reduced-motion: reduce)');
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
  if (still.matches) return;
  event.preventDefault();
  document.body.classList.add('leaving');
  setTimeout(() => location.assign(event.target.closest('a').href), 200);
});
// The page may be kept and shown again.
addEventListener('pageshow', () => document.body.classList.remove('leaving'));
