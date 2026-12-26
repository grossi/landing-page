// @vitest-environment happy-dom
import * as THREE from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as assets from 'engine/render/assets';
import { createStage, type Stage } from 'engine/render/stage';

// The real WebGLRenderer on a context that only counts: what a renderer keeps
// alive, and what it frees, is three's own behaviour rather than a mock's.
interface FakeContext {
  gl: WebGL2RenderingContext;
  /** GL objects created and not yet deleted, by kind. */
  live: Record<string, number>;
  /** Every call, by method name. */
  calls: Record<string, number>;
  lost: boolean;
}
let contexts: FakeContext[];

function fakeContext(canvas: HTMLCanvasElement): FakeContext {
  const constants = new Map<string, number>();
  const constant = (name: string) => {
    if (!constants.has(name)) constants.set(name, constants.size + 1);
    return constants.get(name)!;
  };
  const context: FakeContext = { gl: null!, live: {}, calls: {}, lost: false };
  const results: Record<string, (...args: never[]) => unknown> = {
    getContextAttributes: () => ({ alpha: true, antialias: true }),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getShaderInfoLog: () => '',
    getProgramInfoLog: () => '',
    getProgramParameter: (_program: never, name: number) => (name === constant('LINK_STATUS') ? true : 0),
    getParameter: (name: number) => {
      if (name === constant('VERSION')) return 'WebGL 2.0';
      if (name === constant('VIEWPORT') || name === constant('SCISSOR_BOX')) return [0, 0, 1, 1];
      return 16;
    },
    isContextLost: () => context.lost,
    getExtension: (name: string) => {
      if (context.lost) return null;
      if (name !== 'WEBGL_lose_context') return null;
      return {
        loseContext() {
          context.lost = true;
          // browsers deliver the event later, as its own task
          setTimeout(() => canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
        },
      };
    },
  };
  const methods = new Map<string, (...args: never[]) => unknown>();
  context.gl = new Proxy({ canvas } as unknown as WebGL2RenderingContext, {
    get(target, key) {
      const name = String(key);
      if (name === 'canvas') return target.canvas;
      if (/^[A-Z0-9_]+$/.test(name)) return constant(name);
      if (!methods.has(name)) {
        const object = /^(create|delete)(Buffer|Texture|Program|VertexArray|Framebuffer)$/.exec(name);
        methods.set(name, (...args) => {
          context.calls[name] = (context.calls[name] ?? 0) + 1;
          if (object) context.live[object[2]] = (context.live[object[2]] ?? 0) + (object[1] === 'create' ? 1 : -1);
          return name.startsWith('create') ? {} : results[name]?.(...args);
        });
      }
      return methods.get(name);
    },
    has: () => true,
  });
  return context;
}

beforeEach(() => {
  contexts = [];
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, type: string) {
    if (type !== 'webgl2') return null;
    contexts.push(fakeContext(this));
    return contexts.at(-1)!.gl as never;
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.replaceChildren(); });

type SharedAsset = THREE.BufferGeometry | THREE.Material | THREE.Texture;
const sharedAssets = Object.entries<unknown>(assets).filter((entry): entry is [string, SharedAsset] =>
  [THREE.BufferGeometry, THREE.Material, THREE.Texture].some(type => entry[1] instanceof type));
const geometries = sharedAssets.map(([, asset]) => asset).filter(asset => asset instanceof THREE.BufferGeometry);
const materials = sharedAssets.map(([, asset]) => asset).filter(asset => asset instanceof THREE.Material);

/** Mounts a stage whose scene uses every shared asset, and draws one frame. */
function mount(): { stage: Stage; context: FakeContext } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const stage = createStage(container);
  const draw = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const object = material instanceof THREE.PointsMaterial ? new THREE.Points(geometry, material)
      : material instanceof THREE.LineBasicMaterial ? new THREE.Line(geometry, material)
        : new THREE.Mesh(geometry, material);
    object.frustumCulled = false;
    stage.scene.add(object);
  };
  for (const geometry of geometries) draw(geometry, assets.MAT_BRIGHT);
  for (const material of materials) draw(assets.UNIT_CIRCLE, material);
  stage.renderer.render(stage.scene, stage.camera);
  return { stage, context: contexts.at(-1)! };
}
/** Whether a renderer still reacts to, and is so kept alive by, each asset. */
function assetsHolding(context: FakeContext): string[] {
  return sharedAssets.filter(([, asset]) => {
    const before = JSON.stringify(context.calls);
    asset.dispose();
    return JSON.stringify(context.calls) !== before;
  }).map(([name]) => name);
}

it('frees every GL object and the context itself when the only stage goes', async () => {
  const log = vi.spyOn(console, 'log'), warn = vi.spyOn(console, 'warn'), error = vi.spyOn(console, 'error');
  const { stage, context } = mount();
  expect(context.live.Buffer).toBeGreaterThan(geometries.length);
  expect(context.live.Program).toBeGreaterThan(0);
  stage.dispose();
  expect(context.live).toMatchObject({ Buffer: 0, Program: 0, VertexArray: 0 });
  expect(context.lost).toBe(true);
  expect(assetsHolding(context)).toEqual([]);
  // the loss event of the dead canvas must reach nobody
  const { getExtension } = context.calls;
  await new Promise(resolve => setTimeout(resolve, 5));
  stage.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
  expect(context.calls.getExtension).toBe(getExtension);
  for (const channel of [log, warn, error]) expect(channel).not.toHaveBeenCalled();
});

it('keeps the shared GPU copies of an overlapping stage, then releases both renderers', () => {
  const first = mount(), second = mount();
  const live = { ...second.context.live }, { bufferData, linkProgram } = second.context.calls;
  first.stage.dispose();
  expect(first.context.lost).toBe(true);
  expect(second.context.lost).toBe(false);
  second.stage.renderer.render(second.stage.scene, second.stage.camera);
  // nothing was taken from the survivor, so nothing is uploaded or linked again
  expect(second.context.live).toEqual(live);
  expect(second.context.calls).toMatchObject({ bufferData, linkProgram });
  second.stage.dispose();
  expect(assetsHolding(first.context)).toEqual([]);
  expect(assetsHolding(second.context)).toEqual([]);
});

it('uploads and draws the shared assets again after a full teardown', () => {
  const first = mount();
  const live = { ...first.context.live }, { drawElements, drawArrays } = first.context.calls;
  first.stage.dispose();
  for (let i = 0; i < 20; i++) {
    const { stage, context } = mount();
    expect(context.live).toEqual(live);
    expect(context.calls).toMatchObject({ drawElements, drawArrays });
    stage.dispose(); stage.dispose(); // the second call must not release a later stage's assets
  }
  expect(contexts).toHaveLength(21);
  expect(contexts.every(context => context.lost)).toBe(true);
});

it('leaves a context the browser already took alone', () => {
  const warn = vi.spyOn(console, 'warn');
  const { stage, context } = mount();
  context.lost = true;
  const { getExtension } = context.calls;
  stage.dispose();
  expect(context.calls.getExtension).toBe(getExtension);
  expect(warn).not.toHaveBeenCalled();
});

it('does not compile after the preparation step disposes the stage', () => {
  const { stage, context } = mount();
  const compile = vi.spyOn(stage.renderer, 'compile');
  stage.start(() => stage.dispose());
  expect(context.lost).toBe(true);
  expect(compile).not.toHaveBeenCalled();
});

it('does not draw again when the scene is disposed from its own frame', () => {
  const { stage, context } = mount();
  let frame: ((now: number) => void) | null = null;
  vi.spyOn(stage.renderer, 'setAnimationLoop').mockImplementation(callback => { frame = callback as typeof frame; });
  const onFrame = vi.fn();
  stage.start(onFrame);
  onFrame.mockImplementationOnce(() => stage.dispose());
  const run = frame!;
  (run as (now: number) => void)(16);
  expect(context.lost).toBe(true);
  expect(assetsHolding(context)).toEqual([]);
});

it('still releases later stages after one failed to set up', () => {
  const working = ResizeObserver;
  vi.stubGlobal('ResizeObserver', class { constructor() { throw new Error('no observer'); } });
  expect(() => createStage(document.createElement('div'))).toThrow('no observer');
  vi.stubGlobal('ResizeObserver', working);
  const { stage, context } = mount();
  stage.dispose();
  expect(assetsHolding(context)).toEqual([]);
});
