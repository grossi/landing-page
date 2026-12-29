// Start only inside a launch gesture. The wind and feathers work even when
// a browser can't decode a field recording or the network is unavailable.
export function soundscape(host) {
  let context, noise, breeze, gust, pan, level, surf, shore, request;
  let clips = {};
  let nextWing = 0,
    nextCall = 0,
    nextGust = 0,
    muted = false;

  function unlock() {
    if (!muted && context && context.state !== 'running') context.resume().catch(() => {});
  }

  async function load(target, name, signal) {
    try {
      const response = await host.fetch('/arcade/murmur/assets/gamelib/' + name + '.mp3', { signal });
      if (!response.ok) return;
      const clip = await target.decodeAudioData(await response.arrayBuffer());
      if (target === context) clips[name] = clip;
    } catch {
      // Aborting an unfinished load on restart is normal.
    }
  }

  function wake() {
    if (muted) return;
    const AudioContext = host.AudioContext || host.webkitAudioContext;
    if (!context && AudioContext) {
      try {
        context = new AudioContext();
      } catch {
        return;
      }
      request = new AbortController();
      for (const name of ['surf', 'call', 'gust']) load(context, name, request.signal);
      const buffer = context.createBuffer(2, context.sampleRate * 2, context.sampleRate);
      for (let i = 0; i < 2; i++) {
        const data = buffer.getChannelData(i);
        for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
      }
      noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      breeze = context.createBiquadFilter();
      breeze.type = 'lowpass';
      breeze.frequency.value = 310;
      const air = context.createGain();
      air.gain.value = 0.18;
      noise.connect(breeze).connect(air).connect(context.destination);
      gust = context.createBiquadFilter();
      gust.type = 'bandpass';
      gust.frequency.value = 850;
      gust.Q.value = 0.78;
      pan = context.createStereoPanner();
      level = context.createGain();
      level.gain.value = 0;
      noise.connect(gust).connect(level).connect(pan).connect(context.destination);
      noise.start();
    }
    unlock();
  }

  function play(clip, volume, rate, side) {
    const source = context.createBufferSource();
    source.buffer = clip;
    source.playbackRate.value = rate;
    const place = context.createStereoPanner();
    place.pan.value = side;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(place).connect(gain).connect(context.destination);
    source.start();
  }

  function update(f, gain) {
    if (!context || muted || context.state !== 'running') return;
    const now = context.currentTime;
    const bank = Math.abs(f.bank);
    const count = f.flock.members.length;
    if (clips.surf && !surf) {
      surf = context.createBufferSource();
      surf.buffer = clips.surf;
      surf.loop = true;
      shore = context.createGain();
      shore.gain.value = 0;
      surf.connect(shore).connect(context.destination);
      surf.start();
    }
    if (shore) shore.gain.setTargetAtTime(0.29 / (1 + f.span / 68), now, 0.7);
    if (clips.call && now >= nextCall && count >= 10 && gain) {
      play(clips.call, 0.105, 1.06 + Math.random() * 0.29, f.dx * 0.7);
      nextCall = now + 19 + Math.random() * 18;
    }
    if (clips.gust && now >= nextGust && (!nextGust || gain >= 4 || bank > 0.77)) {
      play(clips.gust, 0.19 + 0.05 * bank, 0.88 + Math.random() * 0.48, -f.bank * 0.74);
      nextGust = now + 3 + Math.random() * 2;
    }

    // The current follows the bank, with short feather sounds grouped into
    // one flutter for a whole arriving flock, even on a very dense pass.
    breeze.frequency.setTargetAtTime(230 + 270 * bank + 48 * Math.sin(f.time * 1.7), now, 0.09);
    pan.pan.setTargetAtTime(-0.7 * f.bank, now, 0.13);
    if (now < nextWing || (!gain && count > 12 && bank < 0.28)) return;
    nextWing = now + (gain ? 0.39 : 0.74);
    const strength = gain ? 0.185 : 0.054 + bank * 0.08;
    for (let i = 0; i < (gain ? 3 : 1); i++) {
      const t = now + i * 0.117;
      gust.frequency.setTargetAtTime(780 + i * 175 + Math.random() * 390, t, 0.019);
      gust.frequency.setTargetAtTime(420, t + 0.044, 0.034);
      level.gain.setTargetAtTime(strength / (1 + i * 0.51), t, 0.036);
      level.gain.setTargetAtTime(0.0001, t + 0.054, 0.039);
    }
  }

  function rest() {
    context?.suspend().catch(() => {});
  }

  function dispose() {
    request?.abort();
    noise?.stop();
    surf?.stop();
    context?.close().catch(() => {});
    clips = {};
    noise = context = breeze = gust = pan = level = surf = shore = request = null;
    nextWing = nextCall = nextGust = 0;
  }

  return {
    wake,
    update,
    rest,
    unlock,
    dispose,
    toggle() {
      muted = !muted;
      if (muted) rest();
      return muted;
    },
  };
}
