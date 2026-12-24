// Tiny WebAudio chimes — no audio files, everything synthesized.
let ctx = null;
export function unlockSound() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur = 0.15, type = 'sine', gain = 0.06, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur);
}
export const sfx = {
  pickup: () => { tone(880, .12); tone(1320, .18, 'sine', .05, .07); },
  deliver:() => [523, 659, 784, 1046].forEach((f, i) => tone(f, .25, 'triangle', .07, i * .09)),
  hurt:   () => tone(160, .25, 'sawtooth', .05),
  pulse:  () => tone(392, .3, 'triangle', .08),
  ride:   () => { tone(330, .12, 'square', .03); tone(440, .15, 'square', .03, .1); },
  win:    () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .4, 'triangle', .08, i * .13)),
  lose:   () => [392, 330, 262].forEach((f, i) => tone(f, .35, 'triangle', .07, i * .16)),
};
