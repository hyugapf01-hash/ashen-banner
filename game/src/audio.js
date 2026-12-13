// Tiny WebAudio synth: no audio files, everything is oscillators and noise.
// Created lazily on the first user gesture; M toggles mute.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select: () => tone(620, 0.07, 'triangle', 0.05),
  move: () => tone(300, 0.12, 'sine', 0.04, 420),
  hit: () => { tone(180, 0.16, 'sawtooth', 0.07, 70); tone(90, 0.2, 'square', 0.05, 50, 0.02); },
  crit: () => { tone(880, 0.2, 'square', 0.06, 220); tone(140, 0.25, 'sawtooth', 0.08, 60, 0.03); },
  heal: () => { tone(523, 0.18, 'sine', 0.06); tone(784, 0.24, 'sine', 0.06, null, 0.1); },
  ability: () => tone(440, 0.3, 'triangle', 0.07, 880),
  death: () => tone(220, 0.45, 'sawtooth', 0.06, 55),
  phase: () => { tone(392, 0.16, 'triangle', 0.06); tone(587, 0.22, 'triangle', 0.06, null, 0.12); },
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.07, null, i * 0.18)),
};

export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
