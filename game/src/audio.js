// audio.js — small synthesized sound, all of it made here: an engine hum
// whose pitch follows the player's speed, a skid hiss while drifting, the
// countdown beeps and the finish fanfare arpeggio. No audio files, nothing
// loaded, and everything starts only after the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      noise.connect(skidFilter).connect(skidGain).connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
    return !!ctx;
  }

  function beep(freq, dur, when = 0, gain = 0.12) {
    if (!ensure()) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    // Called every frame with the player's state; silent outside a race.
    update(speedKmh, drifting, racing) {
      if (!ctx) return;
      const target = racing ? 0.05 + Math.min(0.05, speedKmh / 4200) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(50 + speedKmh * 0.85, ctx.currentTime, 0.05);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.045 : 0, ctx.currentTime, 0.05);
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.34 : 0.14); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.22, i * 0.11, 0.1)); },
    click() { beep(660, 0.05, 0, 0.06); },
  };
}
