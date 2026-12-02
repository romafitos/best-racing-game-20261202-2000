// Procedural WebAudio: engine note that follows speed, tyre squeal,
// countdown beeps and a finish chord. No sound files.

let audio = null;
let engine = null;
let squeal = null;

export function startAudio() {
  if (audio) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx();
  const master = audio.createGain();
  master.gain.value = 0.18;
  master.connect(audio.destination);

  engine = { osc: audio.createOscillator(), gain: audio.createGain() };
  engine.osc.type = 'sawtooth';
  engine.osc.connect(engine.gain).connect(master);
  engine.gain.gain.value = 0;
  engine.osc.start();

  squeal = { osc: audio.createOscillator(), gain: audio.createGain() };
  squeal.osc.type = 'triangle';
  squeal.osc.frequency.value = 880;
  squeal.osc.connect(squeal.gain).connect(master);
  squeal.gain.gain.value = 0;
  squeal.osc.start();
  audio.master = master;
}

export function updateEngineSound(speedRatio, sliding) {
  if (!audio) return;
  const t = audio.currentTime;
  const gear = (speedRatio * 5) % 1;
  engine.osc.frequency.setTargetAtTime(55 + gear * 90 + speedRatio * 120, t, 0.05);
  engine.gain.gain.setTargetAtTime(0.25 + speedRatio * 0.35, t, 0.1);
  squeal.gain.gain.setTargetAtTime(sliding ? 0.12 : 0, t, 0.05);
}

export function beep(high) {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.frequency.value = high ? 1320 : 660;
  g.gain.setValueAtTime(0.5, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (high ? 0.6 : 0.25));
  o.connect(g).connect(audio.master);
  o.start();
  o.stop(audio.currentTime + 0.7);
}

export function finishChord() {
  if (!audio) return;
  [523, 659, 784, 1046].forEach((f, i) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.12, audio.currentTime + i * 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1.4 + i * 0.12);
    o.connect(g).connect(audio.master);
    o.start(audio.currentTime + i * 0.12);
    o.stop(audio.currentTime + 1.6 + i * 0.12);
  });
}
