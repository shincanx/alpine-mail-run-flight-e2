// audio.js — procedural WebAudio: propeller engine, ring chime, stall horn,
// landing thump. No audio files; everything is oscillators and filtered noise.

let ctx = null, engineOsc = null, engineGain = null, propOsc = null, muted = false;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 72;
    propOsc = ctx.createOscillator(); propOsc.type = 'square'; propOsc.frequency.value = 144;
    const propGain = ctx.createGain(); propGain.gain.value = 0.35;
    engineOsc.connect(filter); propOsc.connect(propGain); propGain.connect(filter);
    filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); propOsc.start();
  } catch { ctx = null; }
}

export function engineSound(throttle, speed, flying) {
  if (!ctx || !engineOsc) return;
  const rpm = 52 + throttle * 88 + speed * 0.22;
  engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
  propOsc.frequency.setTargetAtTime(rpm * 2.02, ctx.currentTime, 0.08);
  engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.028 + throttle * 0.05, ctx.currentTime, 0.12);
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export function ringChime(index) {
  const base = 660 + index * 55;
  tone(base, 0.34, 'sine', 0.14);
  tone(base * 1.5, 0.42, 'sine', 0.11, 0.09);
  tone(base * 2, 0.5, 'triangle', 0.08, 0.18);
}
export function stallHorn() { tone(392, 0.22, 'square', 0.045); }
export function landingThump(gentle) {
  tone(gentle ? 96 : 64, 0.4, 'sine', 0.22, 0, 42);
  if (gentle) { tone(880, 0.3, 'sine', 0.1, 0.15); tone(1174, 0.45, 'sine', 0.1, 0.3); }
}
export function crashSound() {
  tone(140, 0.7, 'sawtooth', 0.16, 0, 34);
  tone(70, 0.9, 'sine', 0.24, 0, 28);
}
export function toggleMute() { muted = !muted; return muted; }
