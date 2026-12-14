// The engine and gate chords are synthesised on demand after a user gesture.
export function createAudio() {
  let ctx, wind, hum, filter, master;
  function oscillator(type, hz, volume) {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    gain.gain.value = volume;
    osc.connect(gain).connect(master);
    osc.start();
    return { osc, gain };
  }
  function start() {
    if (!window.AudioContext) return;
    if (!ctx) {
      try {
        ctx = new AudioContext();
      } catch {
        return;
      }
      master = ctx.createGain();
      master.gain.value = 0.45;
      master.connect(ctx.destination);
      hum = oscillator('triangle', 48, 0.14).osc;
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      wind = ctx.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      wind.connect(filter).connect(master);
      wind.start();
    }
    ctx.resume().catch(() => {});
  }
  function tone(hz, duration, volume) {
    const { osc, gain } = oscillator('sine', hz, 0);
    const t = ctx.currentTime;
    gain.gain.linearRampToValueAtTime(volume, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.stop(t + duration);
  }
  return {
    start,
    update(s) {
      if (!ctx) return;
      const t = ctx.currentTime;
      filter.frequency.setTargetAtTime(310 + s.speed * 3 + 1400 / s.h + 900 * s.rush, t, 0.09);
      hum.frequency.setTargetAtTime(s.speed * 0.63 + Math.abs(s.vx) * 0.23 + s.rush * 23, t, 0.1);
    },
    chime(chain) {
      if (!ctx) return;
      const root = chain ? [330, 392, 440, 494, 587, 660, 784, 880][Math.min(chain, 8) - 1] : 123;
      tone(root, 0.45, 0.26);
      tone(root * (chain ? 1.5 : 0.72), 0.28, 0.15);
    },
    stop() {
      if (!ctx) return;
      wind.stop();
      hum.stop();
      ctx.close().catch(() => {});
      ctx = null;
    },
  };
}
