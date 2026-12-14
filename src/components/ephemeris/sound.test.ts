// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { createSound } from './sound';

afterEach(() => vi.unstubAllGlobals());

function audioDevice() {
  const players: Player[] = [];
  class Player {
    paused = true;
    currentTime = 0;
    constructor(public src: string) {
      players.push(this);
    }
    play = vi.fn(async () => {
      this.paused = false;
    });
    pause = vi.fn(() => {
      this.paused = true;
    });
    removeAttribute() {
      this.src = '';
    }
    load = vi.fn();
  }
  const gain = () => ({
    gain: {
      value: 0,
      setTargetAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });
  const gains: ReturnType<typeof gain>[] = [];
  const tone = { frequency: { value: 0 }, connect: vi.fn((x) => x), start: vi.fn(), stop: vi.fn() };
  const ctx = {
    currentTime: 2,
    resume: vi.fn(async () => {}),
    suspend: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    createGain() {
      const node = gain();
      gains.push(node);
      return node;
    },
    createOscillator: () => tone,
    createMediaElementSource: () => ({ connect: (x: GainNode) => x }),
  };
  vi.stubGlobal('Audio', Player);
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        return ctx;
      }
    }
  );
  return { players, gains, ctx, tone };
}

it('defers loading until a flight gesture with sound enabled and closes every player on teardown', () => {
  const { players, ctx, tone } = audioDevice();
  const sound = createSound();
  sound.running(true);
  expect(players).toHaveLength(0);
  sound.volume(0);
  sound.flight(true);
  expect(players).toHaveLength(0);
  sound.volume(0.4);
  expect(players).toHaveLength(2);
  expect(players.every((p) => !p.paused)).toBe(true);
  sound.running(false);
  sound.listen(0.05, 'relay', 1, 0, null);
  expect(tone.start).not.toHaveBeenCalled();
  expect(players.every((p) => p.paused)).toBe(true);
  expect(ctx.suspend).toHaveBeenCalledOnce();
  sound.running(true);
  expect(players.every((p) => !p.paused)).toBe(true);
  sound.flight(false);
  expect(players.every((p) => p.paused)).toBe(true);
  sound.dispose();
  sound.dispose();
  sound.flight(true);
  expect(ctx.close).toHaveBeenCalledOnce();
  for (const p of players) {
    expect(p.paused).toBe(true);
    expect(p.src).toBe('');
    expect(p.load).toHaveBeenCalledOnce();
  }
});

it('answers a signal, crossfades in the dark and restarts the acoustic track on the next loop', () => {
  const { players, gains, tone } = audioDevice();
  const sound = createSound();
  sound.running(true);
  sound.flight(true);
  sound.listen(0.03, 'passenger', 1, 0, null);
  expect(tone.start).toHaveBeenCalledTimes(2);
  expect(tone.stop).toHaveBeenCalledTimes(2);
  players[1].currentTime = 26;
  sound.listen(0.03, null, 0, 0.5, null);
  expect(players[1].currentTime).toBe(0);
  expect(gains[1].gain.setTargetAtTime).toHaveBeenCalledWith(0, 2, expect.any(Number));
  expect(gains[2].gain.setTargetAtTime.mock.calls[0][0]).toBeGreaterThan(0);
  players[0].currentTime = 58;
  sound.flight(false);
  sound.flight(true);
  expect(players[0].currentTime).toBe(0);
  expect(gains[1].gain.value).toBeGreaterThan(0);
  expect(gains[2].gain.value).toBe(0);
  sound.dispose();
});
