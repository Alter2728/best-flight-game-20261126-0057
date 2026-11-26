// Procedural WebAudio: engine hum tied to throttle, ring chimes, wind.
// Everything is synthesised; no audio files are loaded.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();

      const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(band).connect(windGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function chime(freq, when, length, gain) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, when + length);
    osc.connect(g).connect(ctx.destination);
    osc.start(when);
    osc.stop(when + length + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    update(throttle, speed, airborne) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.08);
      engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(airborne ? Math.min(0.05, speed * 0.0006) : 0, t, 0.15);
    },
    ring(centred) {
      if (!ctx) return;
      const t = ctx.currentTime;
      chime(880, t, 0.35, 0.12);
      chime(centred ? 1318 : 1108, t + 0.09, 0.45, 0.1);
    },
    thud() {
      if (!ctx) return;
      chime(70, ctx.currentTime, 0.4, 0.22);
    },
    fanfare() {
      if (!ctx) return;
      const t = ctx.currentTime;
      [523, 659, 784, 1046].forEach((f, i) => chime(f, t + i * 0.13, 0.5, 0.1));
    },
  };
}
