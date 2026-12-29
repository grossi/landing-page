import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as THREE from '../../public/arcade/vendor/three.module.min.js';
import { createShipBody } from '../../public/arcade/shared/ship.js';

/** Execute the shipped scripts, replacing only browser surfaces and drawing. */
export function mountGame(name: string, reducedMotion = false) {
  let now = 0;
  let frame: ((now: number) => void) | undefined;
  const elements = new Map<string, any>();
  const document = Object.assign(new EventTarget(), {
    hidden: false,
    body: { appendChild() {} },
    getElementById(id: string) {
      if (!elements.has(id)) elements.set(id, Object.assign(new EventTarget(), {
        style: {}, textContent: '', classList: { add() {}, remove() {} },
      }));
      return elements.get(id);
    },
    createElement() {
      return { getContext: () => ({
        createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
      }) };
    },
  });
  const target = new EventTarget();
  const media = Object.assign(new EventTarget(), { matches: reducedMotion });
  const host: Record<string, any> = {
    createShipBody,
    matchMedia: () => media,
    THREE: { ...THREE, WebGLRenderer: class {
      domElement = {};
      dispose() {}
      setPixelRatio() {} setSize() {} render() { host.renders++; }
    } },
    URLSearchParams, location: { search: '' },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    performance: { now: () => now }, document,
    addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target),
    requestAnimationFrame(callback: (now: number) => void) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = undefined; },
    setTimeout() {}, renders: 0, localStorage: { getItem() { return null; }, setItem() {} },
  };
  host.window = host;
  const context = vm.createContext(host);
  const page = new URL(`../../public/arcade/${name}/index.html`, import.meta.url);
  const html = readFileSync(page, 'utf8');
  const load = createRequire(page);
  const code = html.match(/<script type="module">([\s\S]*?)<\/script>/)![1]
    .replaceAll(`'/arcade/${name}/`, "'./")
    .replaceAll("'/arcade/shared/", "'../shared/")
    .replace("import * as THREE from 'three';", '')
    .replace("import { createShipBody } from '../shared/ship.js';", '')
    .replace(/import \{.*\} from '\.\.\/shared\/runtime.js';/, '')
    // Standalone games can split pure ES modules out beside their HTML.
    .replace(/^import \{ (.+) \} from '(\.\/[\w-]+\.js)';$/gm, (_, names, path) => {
      const exports = load(path);
      for (const key of names.split(', ')) host[key] = exports[key];
      return '';
    })
    // Retain handles for inspection/cleanup only in the fixture.
    .replace(/^startLoop\(tick\);/m, 'const loop = startLoop(tick);')
    .replace(/^createInput\(/m, 'const input = createInput(');
  const runtime = readFileSync(new URL('../../public/arcade/shared/runtime.js', import.meta.url), 'utf8')
    .replace(/export function /g, 'function ');
  vm.runInContext(runtime, context);
  vm.runInContext(code, context);
  return {
    run<T = any>(code: string): T { return vm.runInContext(code, context); },
    advance(ms: number) { now += ms; const next = frame; frame = undefined; next?.(now); },
    event(type: string, fields = {}) { target.dispatchEvent(Object.assign(new Event(type), fields)); },
    visibility(hidden: boolean) { document.hidden = hidden; document.dispatchEvent(new Event('visibilitychange')); },
    get scheduled() { return frame !== undefined; },
  };
}
