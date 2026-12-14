// Wind and resonant overtones are synthesised only after a user gesture.
export function soundscape(window) {
  let context, master, wind, air;
  let muted = false;
  function wake() {
    if (muted || !window.AudioContext) return;
    if (!context) {
      try {
        context = new window.AudioContext();
      } catch {
        // Some browsers cap the number of simultaneous audio contexts.
        return;
      }
      master = context.createGain();
      master.gain.value = 0.38;
      master.connect(context.destination);
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      wind = context.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      air = context.createBiquadFilter();
      air.type = 'lowpass';
      air.frequency.value = 300;
      wind.connect(air).connect(master);
      wind.start();
    }
    context.resume().catch(() => {});
  }

  function note(frequency, delay, duration, level) {
    if (!context || muted) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.frequency.value = frequency;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(level, start + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(start + duration);
  }

  return {
    wake,
    toggle() {
      muted = !muted;
      if (muted) context?.suspend();
      return muted;
    },
    pass(index, earned) {
      if (!earned || !context || muted) return;
      const melody = [0, 4, 7, 11, 9, 7, 4, 2, 0, 2, 4, 7];
      const pitch = 293.66 * 2 ** (melody[(index - 1) % melody.length] / 12);
      note(pitch, 0.01, 2, 0.34);
      note(pitch * 2.002, 0.01, 1.3, 0.095);
      if (earned === 5) note(pitch * 1.5, 0.13, 1.8, 0.17);
      if (index % 4 === 1) note(pitch * 0.25, 0, 5, 0.21);
      air.frequency.setTargetAtTime(870, context.currentTime, 0.055);
      air.frequency.setTargetAtTime(300, context.currentTime + 0.13, 0.16);
    },
    rest() {
      context?.suspend();
    },
    dispose() {
      wind?.stop();
      context?.close();
      context = master = wind = air = null;
    },
  };
}
