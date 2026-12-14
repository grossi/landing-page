import type { FindId } from './survey';

// Each transmission has a little two-note call. Pitch identifies it even
// when sweeping past too fast to read the instrument.
const calls: Record<FindId, [number, number]> = {
  relay: [330, 494],
  passenger: [392, 330],
  wreck: [247, 220],
  bell: [659, 494],
  light: [440, 659],
};

export function createSound() {
  let context: AudioContext | undefined;
  let master: GainNode;
  let active = false,
    running = false,
    disposed = false;
  let volume = 0.55;
  let callIn = 0;
  let mix = 0;
  let last: FindId | null = null;
  const tracks: { player: HTMLAudioElement; gain: GainNode }[] = [];

  function initialize() {
    // Called only in the initiating key/click/touch, including an unmute.
    const ctx = new AudioContext();
    context = ctx;
    master = ctx.createGain();
    master.connect(ctx.destination);
    for (const file of ['hearth', 'mist']) {
      const player = new Audio(`/ephemeris/${file}.mp3`);
      player.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = tracks.length === 0 ? 0.62 : 0;
      ctx.createMediaElementSource(player).connect(gain).connect(master);
      tracks.push({ player, gain });
    }
  }

  function sync() {
    if (disposed) return;
    if (!active || !running || !volume) {
      for (const { player } of tracks) player.pause();
      if (context) void context.suspend().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    if (!context) {
      try {
        initialize();
      } catch {
        // A device without a usable audio output can still run the game.
        dispose();
        return;
      }
    }
    const ctx = context!;
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.025);
    void ctx.resume().catch(() => {});
    for (const { player } of tracks) {
      if (player.paused) void player.play().catch(() => {});
    }
  }

  function pluck(frequency: number, delay: number, level: number) {
    const ctx = context!;
    const at = ctx.currentTime + delay;
    const tone = ctx.createOscillator();
    const env = ctx.createGain();
    tone.frequency.value = frequency;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.85);
    tone.connect(env).connect(master);
    tone.start(at);
    tone.stop(at + 0.9);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const { player, gain } of tracks) {
      player.pause();
      player.removeAttribute('src');
      player.load();
      gain.disconnect();
    }
    tracks.length = 0;
    if (context) void context.close().catch(() => {});
  }

  return {
    flight(flying: boolean) {
      active = flying;
      last = null;
      callIn = 0;
      if (flying) {
        mix = 0;
        for (const [i, { player, gain }] of tracks.entries()) {
          player.currentTime = 0;
          gain.gain.cancelScheduledValues(0);
          gain.gain.value = i === 0 ? 0.62 : 0;
        }
      }
      sync();
    },
    running(value: boolean) {
      running = value;
      sync();
    },
    volume(value: number) {
      volume = value;
      sync();
    },
    // Driven by the simulation clock. No scheduler runs behind the journal.
    listen(dt: number, id: FindId | null, strength: number, dark: number, logged: FindId | null) {
      if (!active || !running || !volume || !context || disposed) return;
      const blend = Math.min(1, dark * 5);
      if (mix !== blend) {
        if (mix === 0) tracks[1].player.currentTime = 0;
        mix = blend;
        tracks[0].gain.gain.setTargetAtTime(0.62 * (1 - blend), context.currentTime, 0.4);
        tracks[1].gain.gain.setTargetAtTime(0.68 * blend, context.currentTime, 0.4);
      }
      callIn -= dt;
      if (logged) {
        pluck(330, 0, 0.12);
        pluck(494, 0.12, 0.1);
        pluck(659, 0.27, 0.08);
        callIn = 2;
      } else if (id && (callIn <= 0 || (last !== id && callIn < 1))) {
        const pair = calls[id];
        pluck(pair[0], 0, 0.065 * strength);
        pluck(pair[1], 0.17, 0.048 * strength);
        callIn = 4.5 - 2.5 * strength;
      }
      last = id;
    },
    dispose,
  };
}
