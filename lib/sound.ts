// Stadium sound, made on the phone from noise and tones. Nothing is downloaded.
let ctx: AudioContext | null = null, master: GainNode, crowd: GainNode, tone: BiquadFilterNode, noise: AudioBuffer;
export const soundOn = () => { try { return localStorage.getItem("bk_sound") !== "off"; } catch { return true; } };
export function setSound(on: boolean) { try { localStorage.setItem("bk_sound", on ? "on" : "off"); } catch {} if (on) wake(); if (ctx) master.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.08); }
/** Browsers only allow sound after a tap, so this is called from one. */
export function wake() {
  if (!soundOn()) return;
  try {
    if (!ctx) {
      ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = noise.getChannelData(0); let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = 0.985 * a + 0.12 * w; b = 0.9 * b + 0.2 * w; d[i] = (a + b * 0.5) * (0.75 + 0.25 * Math.sin((i / d.length) * Math.PI * 6)); }
      const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; tone = ctx.createBiquadFilter(); tone.type = "bandpass"; tone.frequency.value = 520; tone.Q.value = 0.6; crowd = ctx.createGain(); crowd.gain.value = 0; s.connect(tone).connect(crowd).connect(master); s.start();
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch { ctx = null; }
}
const live = () => ctx && soundOn() && ctx.state === "running" ? ctx : null;
export const quiet = () => { if (ctx) crowd.gain.setTargetAtTime(0, ctx.currentTime, 0.5); };
/** 0 is a murmur, 1 is everybody on their feet. */
export function murmur(level = 0) { const c = live(); if (!c) return; crowd.gain.setTargetAtTime(0.1 + level * 0.2, c.currentTime, 0.7); tone.frequency.setTargetAtTime(480 + level * 260, c.currentTime, 0.7); }
function swell(peak: number, from: number, to: number, seconds: number) { const c = live(); if (!c) return; const t = c.currentTime; crowd.gain.cancelScheduledValues(t); tone.frequency.cancelScheduledValues(t); crowd.gain.setTargetAtTime(peak, t, 0.06); crowd.gain.setTargetAtTime(0.12, t + seconds * 0.45, seconds * 0.3); tone.frequency.setValueAtTime(from, t); tone.frequency.linearRampToValueAtTime(to, t + seconds * 0.35); tone.frequency.setTargetAtTime(500, t + seconds * 0.5, 0.8); }
export const roar = () => swell(1.05, 560, 1250, 2.8), groan = () => swell(0.42, 640, 260, 1.7);
function beep(freq: number, len: number, gain: number, type: OscillatorType = "sine", end = freq, wobble = 0) { const c = live(); if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.setValueAtTime(gain, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len); if (wobble) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = wobble; lg.gain.value = freq * 0.035; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + len); } o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02); }
export const whistle = (long = false) => { beep(2850, long ? 0.7 : 0.26, 0.09, "square", 2900, 34); }, kick = () => beep(150, 0.14, 0.75, "sine", 42), post = () => { beep(1180, 0.5, 0.18, "triangle", 1150); beep(1790, 0.34, 0.08, "triangle", 1770); };
export const heartbeat = () => { beep(62, 0.13, 0.6, "sine", 40); setTimeout(() => beep(56, 0.12, 0.4, "sine", 36), 170); }, tap = () => beep(420, 0.05, 0.12, "triangle", 300);
export const buzz = (p: number | number[]) => { try { if (soundOn()) navigator.vibrate?.(p); } catch {} };
