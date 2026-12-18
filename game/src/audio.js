// audio.js — every sound is synthesised with WebAudio: card deal swishes,
// flip ticks, lane clashes, damage thuds and a little win jingle. No files.
let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, filterFreq, gain = 0.1, when = 0) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  deal()  { noiseBurst(0.14, 1800, 0.10); },
  flip()  { noiseBurst(0.07, 3200, 0.08); tone(660, 0.06, 'triangle', 0.05); },
  snap()  { noiseBurst(0.05, 900, 0.16); tone(220, 0.09, 'square', 0.05, 0, 160); },
  select(){ tone(880, 0.05, 'triangle', 0.05); },
  clash() { noiseBurst(0.22, 500, 0.20); tone(140, 0.25, 'sawtooth', 0.08, 0, 70); },
  hurt()  { tone(180, 0.3, 'sawtooth', 0.12, 0, 60); noiseBurst(0.18, 300, 0.14); },
  combo() { [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.10, i * 0.07)); },
  win()   { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, i * 0.13)); noiseBurst(0.5, 2400, 0.05, 0.2); },
  loss()  { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sine', 0.12, i * 0.18)); },
};
