/**
 * How far down the navigation at the foot of the pond begins. The koi stay
 * above it. header.css places it; tests/site/look.mjs checks that both agree.
 */
export function foot(width: number, height: number) {
  if (height <= 500) return height * 0.99 - 44;
  return height - 44 - height * (width <= 950 ? 0.116 : 0.0525);
}
