// @vitest-environment happy-dom
import { Object3D } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { createStage, SHADER_WAIT_MS } from 'engine/render/stage';

const drawing = vi.hoisted(() => ({
  frame: null as ((now: number) => void) | null,
  programs: [] as { isReady(): boolean }[],
}));
vi.mock('three', async importOriginal => {
  const actual = await importOriginal<typeof import('three')>();
  return { ...actual, WebGLRenderer: class {
    domElement = document.createElement('canvas');
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
    dispose = vi.fn();
    compile = vi.fn();
    debug = { checkShaderErrors: true };
    info = { programs: drawing.programs };
    forceContextLoss = vi.fn();
    getContext = vi.fn(() => ({ getExtension: () => null, isContextLost: () => false }));
    setAnimationLoop(callback: ((now: number) => void) | null) { drawing.frame = callback; }
  } };
});
afterEach(() => {
  vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  document.body.replaceChildren(); drawing.frame = null; drawing.programs = [];
});

function mount() {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', undefined);
  const container = document.createElement('div');
  document.body.appendChild(container);
  return createStage(container);
}

it('combines real pause sources, resets the clock on resume, and disposes a mounted stage', () => {
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  let intersection!: (entries: { isIntersecting: boolean }[]) => void;
  const disconnectIntersection = vi.fn(), disconnectResize = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: typeof intersection) { intersection = callback; }
    observe() {}
    disconnect = disconnectIntersection;
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = disconnectResize; });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const running = vi.fn();
  const stage = createStage(container, { onRunningChange: running });
  const onFrame = vi.fn();
  const owned = { dispose: vi.fn() };
  stage.tracker.track(owned);
  stage.start(onFrame);
  expect(onFrame.mock.calls).toEqual([[0, 0]]); // the step before compiling takes no time
  onFrame.mockClear();
  drawing.frame!(1016);
  expect(onFrame.mock.calls[0][0]).toBeCloseTo(0.016);
  expect(stage.frameCount()).toBe(1);

  hidden.mockReturnValue(true);
  document.dispatchEvent(new Event('visibilitychange'));
  intersection([{ isIntersecting: false }]);
  stage.setPaused(true);
  expect(drawing.frame).toBeNull();
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  stage.setPaused(false);
  expect(drawing.frame).toBeNull(); // still offscreen
  expect(running.mock.calls).toEqual([[true], [false]]);
  now = 60_000;
  intersection([{ isIntersecting: true }]);
  drawing.frame!(60016);
  expect(onFrame.mock.calls[1][0]).toBeCloseTo(0.016);

  stage.governor.gpuEma = 50;
  stage.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
  expect(stage.governor.gpuEma).toBeUndefined();
  expect(stage.renderer.getContext).toHaveBeenCalledTimes(2);
  stage.dispose(); stage.dispose();
  stage.renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
  expect(stage.renderer.getContext).toHaveBeenCalledTimes(2);
  expect(drawing.frame).toBeNull();
  expect(container.children).toHaveLength(0);
  expect(owned.dispose).toHaveBeenCalledTimes(1);
  expect(stage.renderer.dispose).toHaveBeenCalledTimes(1);
  expect(stage.renderer.forceContextLoss).toHaveBeenCalledTimes(1);
  expect(disconnectIntersection).toHaveBeenCalledTimes(1);
  expect(running.mock.calls).toEqual([[true], [false], [true], [false]]);
  expect(disconnectResize).toHaveBeenCalledTimes(1);
  document.dispatchEvent(new Event('visibilitychange'));
  stage.start(onFrame);
  expect(drawing.frame).toBeNull();
});

it('hands the opening scene to the driver and holds the first frame until every shader is ready', () => {
  vi.useFakeTimers();
  let ready = false;
  drawing.programs = [{ isReady: () => true }, { isReady: () => ready }];
  const stage = mount();
  const late = new Object3D();
  let compiled: unknown[] = [];
  vi.mocked(stage.renderer.compile).mockImplementation((scene) => {
    compiled = [...scene.children];
    return new Set();
  });
  stage.start(() => { stage.scene.add(late); });
  expect(stage.renderer.compile).toHaveBeenCalledWith(stage.scene, stage.camera);
  expect(compiled).toContain(late); // including what the scene adds in its first step
  vi.advanceTimersByTime(500);
  expect(drawing.frame).toBeNull();
  ready = true;
  vi.advanceTimersByTime(20);
  expect(drawing.frame).not.toBeNull();
  stage.dispose();
});

it('starts anyway when the driver never reports its shaders as ready', () => {
  vi.useFakeTimers();
  drawing.programs = [{ isReady: () => false }];
  const stage = mount();
  stage.start(vi.fn());
  vi.advanceTimersByTime(SHADER_WAIT_MS - 50);
  expect(drawing.frame).toBeNull();
  vi.advanceTimersByTime(100);
  expect(drawing.frame).not.toBeNull();
  stage.dispose();
});

it('never starts, and stops checking, when it is disposed while shaders compile', () => {
  vi.useFakeTimers();
  const isReady = vi.fn(() => false);
  drawing.programs = [{ isReady }];
  const stage = mount();
  stage.start(vi.fn());
  stage.dispose();
  isReady.mockClear();
  vi.advanceTimersByTime(SHADER_WAIT_MS * 2);
  expect(isReady).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
  expect(drawing.frame).toBeNull();
});

it('prepares only once the page is visible and all pauses have cleared', () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const stage = mount();
  const onFrame = vi.fn();
  stage.start(onFrame);
  vi.advanceTimersByTime(SHADER_WAIT_MS);
  expect(onFrame).not.toHaveBeenCalled();
  expect(stage.renderer.compile).not.toHaveBeenCalled();
  expect(drawing.frame).toBeNull();
  stage.setPaused(true);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event('visibilitychange'));
  expect(onFrame).not.toHaveBeenCalled();
  stage.setPaused(false);
  expect(onFrame.mock.calls).toEqual([[0, 0]]);
  expect(drawing.frame).not.toBeNull();
  stage.setPaused(true);
  stage.setPaused(false);
  expect(stage.renderer.compile).toHaveBeenCalledOnce();
  stage.dispose();
});

it('reads shader error logs only in development, because reading them blocks the page', () => {
  const development = mount();
  expect(development.renderer.debug.checkShaderErrors).toBe(true);
  development.dispose();
  vi.stubEnv('DEV', false);
  const production = mount();
  expect(production.renderer.debug.checkShaderErrors).toBe(false);
  production.dispose();
});

it('leaves the page alone when preparing the shaders fails, and starts the loop as before', () => {
  const stage = mount();
  vi.mocked(stage.renderer.compile).mockImplementation(() => { throw new Error('no shader'); });
  expect(() => stage.start(vi.fn())).not.toThrow();
  expect(drawing.frame).not.toBeNull();
  stage.dispose();

  const failing = mount();
  expect(() => failing.start(() => { throw new Error('bad scene'); })).not.toThrow();
  expect(() => drawing.frame!(16)).toThrow('bad scene'); // still reported, from the frame
  failing.dispose();
});
