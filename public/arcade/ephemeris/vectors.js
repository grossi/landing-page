// Sums with three numbers. `d` may be a whole list of draws, and `at` where the three are in it.
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const long = (d, at = 0) => Math.hypot(d[at], d[at + 1], d[at + 2]);
export const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** How much a matrix at `at` makes a thing larger, in the one of its three ways where that is most. */
export const largest = (d, at) => Math.max(long(d, at), long(d, at + 4), long(d, at + 8));
/** Whether any of a ball is on the screen: its middle from the camera, and its radius. */
export function inView(c, r, { view, lens: [fx, fy, sx, sy] }) {
  const v = [0, 1, 2].map((k) => view[k] * c[0] + view[k + 3] * c[1] + view[k + 6] * c[2]);
  // how far it is past each side of the view; that leans by where the lens looks
  const past = (a, f, lean, way) => (way * a * f + v[2] * (1 - way * lean)) / Math.hypot(f, 1 - way * lean);
  return past(v[0], fx, -sx, 1) < r && past(v[0], fx, -sx, -1) < r && past(v[1], fy, -sy, 1) < r && past(v[1], fy, -sy, -1) < r;
}
