import { rushAt, rings } from './flight.js';

// Keep the streamed score independent of the effects graph. Either can play
// if a browser blocks the other, and neither needs a decoding step at launch.
export function soundscape(window, music) {
  let context, master, wind, air;
  let muted = false;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const pitch = (i) => 293.66 * 2 ** (scale[i % scale.length] / 12);

  function unlock() {
    if (muted) return;
    if (music.paused) music.play().catch(() => {});
    if (context && context.state !== 'running') context.resume().catch(() => {});
  }

  function wake() {
    if (muted) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!context && AudioContext) {
      try {
        context = new AudioContext();
      } catch {
        // A device with no available audio contexts can still play the score.
        unlock();
        return;
      }
      master = context.createGain();
      master.gain.value = 0.58;
      master.connect(context.destination);
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      air = context.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 260;
      const breeze = context.createGain();
      breeze.gain.value = 0.47;
      wind.connect(air).connect(breeze).connect(master);
      wind.start();
      sweep(1450);
      for (const [j, n] of [0, 2, 4, 5].entries()) note(pitch(n), j * 0.085, 1.2, 0.22);
    }
    unlock();
  }

  function sweep(high) {
    const now = context.currentTime;
    air.frequency.cancelScheduledValues(now);
    air.frequency.setTargetAtTime(high, now, 0.044);
    air.frequency.setTargetAtTime(260, now + 0.11, 0.15);
  }

  function note(frequency, delay, duration, level, end = frequency) {
    if (!context || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.frequency.setValueAtTime(frequency, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + duration * 0.65);
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(level, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(start + duration);
  }

  function rest() {
    music.pause?.();
    context?.suspend();
  }

  return {
    wake,
    rest,
    unlock,
    begin(route) {
      // Enter the same piece at a fuller arrangement for faster flights.
      music.currentTime = [0, 12, 24][route];
    },
    toggle() {
      muted = !muted;
      if (muted) rest();
      return muted;
    },
    cue() {
      // A double chirp announces the blue window without having to watch the HUD.
      note(870, 0, 0.13, 0.12, 1180);
      note(1175, 0.072, 0.16, 0.095, 1568);
    },
    dash(timed) {
      if (!context || muted) return;
      sweep(timed ? 3150 : 1100);
      note(timed ? 294 : 220, 0, 0.42, 0.43, timed ? 74 : 110);
      if (timed) note(440, 0.04, 0.38, 0.2, 880);
    },
    pass(index, earned, streak) {
      if (!context || muted) return;
      if (!earned) {
        note(330, 0, 0.46, 0.33, 147);
        sweep(710);
        return;
      }
      const root = pitch(streak ? Math.min(streak + 1, 7) : index % 5);
      note(root, 0.01, 1.3, 0.37);
      note(root * 2.002, 0.01, 0.68, 0.085);
      if (earned >= 5) note(root * 1.5, 0.09, 1.1, 0.16);
      if (streak >= rushAt) {
        note(147, 0.02, 0.85, 0.32);
        note(pitch(index % 4) * 2, 0.21, 0.85, 0.19);
      }
      if (streak === rushAt || index === rings) {
        for (const [j, n] of [0, 2, 3, 4, 5].entries()) note(pitch(n) * 2, j * 0.078, 1, 0.21);
      }
      sweep(streak ? 1800 : 960);
    },
    dispose() {
      music.pause?.();
      music.currentTime = 0;
      wind?.stop();
      context?.close();
      context = master = wind = air = null;
    },
  };
}
