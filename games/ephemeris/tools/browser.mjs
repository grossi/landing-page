// The browser that the tools and checks look through, on whatever machine they run.
// It has to draw with the graphics card: drawn by the processor the game takes seconds
// for a frame, and proves nothing. `CHROMIUM_PATH` picks another browser, `ANGLE`
// another way to the card (metal, vulkan, d3d11, gl).
import { chromium } from 'playwright';

const WAYS = { darwin: ['metal'], linux: ['vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'], win32: ['d3d11'] };

/** `more` are further arguments of Chromium's; `shown` puts its window on the screen. */
export function launch(more = [], shown = false) {
  const [way, ...rest] = process.env.ANGLE ? [process.env.ANGLE] : WAYS[process.platform] ?? ['gl'];
  return chromium.launch({ headless: !shown, executablePath: process.env.CHROMIUM_PATH || undefined, args: [`--use-angle=${way}`, ...rest, '--enable-gpu', '--ignore-gpu-blocklist', ...more] });
}
