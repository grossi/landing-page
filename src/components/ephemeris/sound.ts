import { TUNE, type FindId } from './survey';

// The Signal Between Us. Nightfall runs for the final 70 seconds. Let its
// first phrase answer the flight theme just before the sky starts to dim.
const NIGHTFALL_AT = TUNE.WINDOW_SECONDS - 70;
const FADE_SECONDS = 6;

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
  let elapsed = 0;
  let mix: number | null = null;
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
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(player).connect(gain).connect(master);
      tracks.push({ player, gain });
    }
  }

  function score() {
    const night = Math.max(0, elapsed - NIGHTFALL_AT);
    const blend = Math.min(1, night / FADE_SECONDS);
    if (blend === mix) return;
    const [flight, nightfall] = tracks;
    // Both players start in the flight gesture for mobile autoplay rules.
    // Cue the silent player once, then let the media clock advance normally.
    if (mix === null || mix === 0) {
      // Once the ending starts, let both recordings finish. A slow frame
      // near 0:00 must not bring back the opening notes.
      flight.player.loop = nightfall.player.loop = night === 0;
      nightfall.player.currentTime = night;
    }
    if (mix === null) flight.player.currentTime = blend < 1 ? elapsed : 0;
    const levels = [0.62 * Math.sqrt(1 - blend), 0.59 * Math.sqrt(blend)];
    for (const [i, { gain }] of tracks.entries()) {
      if (mix === null) {
        gain.gain.cancelScheduledValues(0);
        gain.gain.value = levels[i];
      } else {
        gain.gain.setTargetAtTime(levels[i], context!.currentTime, 0.08);
      }
    }
    mix = blend;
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
    score();
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.025);
    void ctx.resume().catch(() => {});
    for (const { player } of tracks) {
      if (player.paused && !player.ended) void player.play().catch(() => {});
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
      elapsed = 0;
      mix = null;
      sync();
    },
    running(value: boolean) {
      running = value;
      sync();
    },
    volume(value: number) {
      // The survey clock keeps going on mute. Rejoin the correct phrase
      // on unmute, even if the entire transition happened in silence.
      if (!volume && value && elapsed > 0) mix = null;
      volume = value;
      sync();
    },
    // Driven by the simulation clock. No scheduler runs behind the journal.
    listen(dt: number, id: FindId | null, strength: number, seconds: number, logged: FindId | null) {
      if (!active || !running || disposed) return;
      elapsed = seconds;
      if (!volume || !context) return;
      score();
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
