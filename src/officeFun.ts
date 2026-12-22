// Small sounds for the Office, made by the phone itself: no files to load. They only play after a tap and never when the sound is off.
let ctx: AudioContext | null = null;
const note = (c: AudioContext, f: number, at: number, len: number, type: OscillatorType, vol: number, to?: number) => {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + len + 0.02);
};
export type Tune = "hello" | "cat" | "win" | "party" | "lift" | "click";
export function play(tune: Tune, pitch = 0) {
  try {
    ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume();
    const c = ctx, t = c.currentTime + 0.02, up = 2 ** (pitch / 12);
    if (tune === "click") note(c, 700, t, 0.05, "triangle", 0.1);
    if (tune === "lift") { note(c, 784, t, 0.22, "sine", 0.12); note(c, 1047, t + 0.13, 0.3, "sine", 0.12); }
    if (tune === "hello") [523, 784, 659].forEach((f, k) => note(c, f * up, t + k * 0.08, 0.1, "square", 0.035));
    if (tune === "cat") { note(c, 620, t, 0.16, "sawtooth", 0.035, 880); note(c, 880, t + 0.15, 0.28, "sawtooth", 0.035, 470); }
    if (tune === "win") [523, 659, 784, 1047].forEach((f, k) => note(c, f, t + k * 0.1, 0.24, "triangle", 0.12));
    if (tune === "party") for (let k = 0; k < 32; k++) { // eight seconds, our own little loop
      const at = t + k * 0.25, bass = [131, 131, 175, 196][Math.floor(k / 8)];
      if (k % 2 === 0) note(c, 120, at, 0.16, "sine", 0.3, 45); else note(c, 5200, at, 0.03, "square", 0.012);
      note(c, bass, at, 0.2, "triangle", 0.1); note(c, bass * [4, 5, 6, 8, 6, 5, 6, 4][k % 8], at, 0.13, "square", 0.022);
    }
  } catch { /* no sound on this device: the Office works without it */ }
}
