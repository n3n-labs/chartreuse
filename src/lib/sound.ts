import type { Sound } from "./types";

// Synthesised in the browser (Web Audio): no files. Off until the viewer turns it on (browsers block sound before a tap).
let ctx: AudioContext | null = null;
const listeners = new Set<(on: boolean) => void>();
const state = { on: false };
try { state.on = localStorage.getItem("cr.sound") === "1"; } catch { /* private window */ }

function ac() { if (!ctx) { try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { return null; } } return ctx; }
function tone(f = 660, d = 0.09, type: OscillatorType = "sine", g = 0.05, glide = 0, delay = 0) {
  if (!state.on) return; const c = ac(); if (!c) return; const t = c.currentTime + delay;
  const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + d);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(v).connect(c.destination); o.start(t); o.stop(t + d + 0.03);
}
function noise(d = 0.25, g = 0.03) { if (!state.on) return; const c = ac(); if (!c) return; const n = c.sampleRate * d, b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
  f.type = "bandpass"; f.frequency.setValueAtTime(600, c.currentTime); f.frequency.exponentialRampToValueAtTime(2400, c.currentTime + d); v.gain.value = g; s.buffer = b; s.connect(f).connect(v).connect(c.destination); s.start(); }
let last = 0; const throttle = (ms: number) => { const n = performance.now(); if (n - last < ms) return false; last = n; return true; };

export const sound: Sound = {
  get on() { return state.on; },
  set on(v: boolean) { state.on = v; if (v) ac()?.resume(); try { localStorage.setItem("cr.sound", v ? "1" : "0"); } catch {} listeners.forEach((f) => f(v)); },
  pop: (i = 0) => { if (throttle(35)) tone(520 + (i % 8) * 70, 0.07, "sine", 0.045, 1.25); },
  tick: () => { if (throttle(25)) tone(1400, 0.025, "square", 0.012); },
  chime: () => { tone(880, 0.18, "triangle", 0.04); tone(1320, 0.22, "triangle", 0.03, 0, 0.07); },
  plink: (v = 1) => { if (throttle(30)) tone(700 + Math.min(900, v * 120), 0.05, "sine", Math.min(0.05, 0.012 * v)); },
  whoosh: () => noise(0.28, 0.035),
  play: (values: number[]) => { if (!values.length) return; const lo = Math.min(...values), hi = Math.max(...values), s = (v: number) => 330 + ((v - lo) / (hi - lo || 1)) * 660;
    values.forEach((v, i) => tone(s(v), 0.16, "triangle", 0.04, 0, i * 0.14)); },
  speak: (text: string) => { try { const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} },
};
export const onSound = (f: (on: boolean) => void) => { listeners.add(f); return () => listeners.delete(f); };
