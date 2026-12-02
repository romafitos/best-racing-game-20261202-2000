// Procedural WebAudio sound: engine hum by speed, skid noise,
// countdown beeps and a finish fanfare. No files, no assets.
// Everything is guarded: no AudioContext, no crash (headless shots
// run with sound off).
export function makeAudio() {
  const api = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    enabled: false,
    init() {
      if (api.enabled) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        api.ctx = new AC();
        api.enabled = true;
        // Engine: two detuned sawtooths through a low-pass filter.
        api.engine = api.ctx.createOscillator();
        api.engine.type = 'sawtooth';
        api.engine.frequency.value = 60;
        const engine2 = api.ctx.createOscillator();
        engine2.type = 'sawtooth';
        engine2.frequency.value = 90;
        const filter = api.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        api.engineGain = api.ctx.createGain();
        api.engineGain.gain.value = 0.0;
        api.engine.connect(filter);
        engine2.connect(filter);
        filter.connect(api.engineGain);
        api.engineGain.connect(api.ctx.destination);
        api.engine.start();
        engine2.start();
        api.engine2 = engine2;
        // Skid: looped noise buffer.
        const len = api.ctx.sampleRate * 1;
        const buf = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        api.skid = api.ctx.createBufferSource();
        api.skid.buffer = buf;
        api.skid.loop = true;
        const band = api.ctx.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 900;
        api.skidGain = api.ctx.createGain();
        api.skidGain.gain.value = 0;
        api.skid.connect(band);
        band.connect(api.skidGain);
        api.skidGain.connect(api.ctx.destination);
        api.skid.start();
      } catch {
        api.enabled = false;
      }
    },
    // Called every frame while racing: pitch follows speed.
    update(speedRatio, drifting, racing) {
      if (!api.enabled || !api.ctx) return;
      try {
        if (api.ctx.state === 'suspended') void api.ctx.resume();
        const f = 55 + speedRatio * 220;
        api.engine.frequency.setTargetAtTime(f, api.ctx.currentTime, 0.05);
        api.engine2.frequency.setTargetAtTime(f * 1.5, api.ctx.currentTime, 0.05);
        api.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.05 : 0, api.ctx.currentTime, 0.1);
        api.skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, api.ctx.currentTime, 0.05);
      } catch { /* sound is decoration; never break the game */ }
    },
    beep(freq, dur = 0.12, vol = 0.2) {
      if (!api.enabled || !api.ctx) return;
      try {
        const o = api.ctx.createOscillator();
        const g = api.ctx.createGain();
        o.type = 'square';
        o.frequency.value = freq;
        g.gain.value = vol;
        o.connect(g);
        g.connect(api.ctx.destination);
        o.start();
        o.stop(api.ctx.currentTime + dur);
      } catch { /* ignore */ }
    },
    fanfare() {
      if (!api.enabled) return;
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => api.beep(f, 0.22, 0.22), i * 130);
      });
    },
  };
  return api;
}
