// Chartreuse sound: the roles, the three sound themes and the synth, all in code (Web Audio nodes, no files).
// The same voices play live on the site (src/lib/sound.ts) and offline into a video's sound track (`chartreuse render`),
// so a video sounds exactly like the page. Only type imports here: the tests load this file in Node.
//
// Roles (what happened, not how it sounds):
//   appear     a chart or a big group of marks comes in          (old name: whoosh)
//   highlight  a mark is picked or hovered; i picks the note      (old name: pop)
//   step       one step of a Play scrubber, a slider, a count-in (old name: tick)
//   land       something lands or collides; intensity 0..1      (old name: plink)
//   reveal     a hidden layer or an answer is shown
//   done       the motion finished, or a toggle was set          (old name: chime)
//   play       sonify a series as notes; speak reads aloud (live only, never in video)
// Themes: soft "paper and wood", bold "glass and click", quiet (the ink theme: fewer, lower, softer).

export type Role = "appear" | "highlight" | "step" | "land" | "reveal" | "done" | "play" | "speak";
export type SoundTheme = "soft" | "bold" | "quiet";
export type SoundEvent = { t: number; role: Role; theme: SoundTheme; args: unknown[] };
export const ROLES: Role[] = ["appear", "highlight", "step", "land", "reveal", "done", "play", "speak"];
export const THEMES: SoundTheme[] = ["soft", "bold", "quiet"];

// the 189 charts' old names, mapped to roles (arguments carried over: plink's speed becomes land's intensity)
export const LEGACY: Record<string, Role> = { whoosh: "appear", pop: "highlight", tick: "step", plink: "land", chime: "done" };
export const clamp01 = (v: unknown, dflt = 0.6) => { const n = typeof v === "number" && Number.isFinite(v) ? v : dflt; return Math.max(0, Math.min(1, n)); };

// Which set plays: a theme's own --sound-theme token wins; then the ink theme (data-theme-name="ink") is quiet;
// then the page's tone (data-tone on <html>, else the theme file's --tone token); soft by default.
export function resolveTheme(o: { token?: string | null; themeName?: string | null; tone?: string | null; toneToken?: string | null }): SoundTheme {
  const ok = (v?: string | null) => { const s = (v ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase(); return (THEMES as string[]).includes(s) ? (s as SoundTheme) : null; };
  return ok(o.token) ?? ((o.themeName ?? "").trim().toLowerCase() === "ink" ? "quiet" : null) ?? (ok(o.tone) === "bold" ? "bold" : ok(o.tone) === "soft" ? "soft" : null)
    ?? (ok(o.toneToken) === "bold" ? "bold" : "soft");
}

// Never roar: a minimum gap per role (quiet waits longer), and at most a few landings in any short window.
const GAP: Record<Role, number> = { appear: 150, highlight: 35, step: 25, land: 30, reveal: 120, done: 250, play: 0, speak: 0 };
const QUIET_GAP: Partial<Record<Role, number>> = { highlight: 90, step: 90, land: 120 };
export const LAND_WINDOW = 200, LAND_MAX = 5;
export class Throttle {
  private last = new Map<Role, number>(); private lands: number[] = [];
  allow(role: Role, theme: SoundTheme, now: number): boolean {
    const gap = (theme === "quiet" ? QUIET_GAP[role] : undefined) ?? GAP[role], prev = this.last.get(role);
    if (gap && prev != null && now - prev < gap && now >= prev) return false;
    if (role === "land") { this.lands = this.lands.filter((x) => now - x < LAND_WINDOW && now >= x); if (this.lands.length >= LAND_MAX) return false; this.lands.push(now); }
    this.last.set(role, now); return true;
  }
}

// What a theme does with a role: quiet leaves out the big gestures and the faintest landings.
export function audible(role: Role, theme: SoundTheme, args: unknown[] = []): boolean {
  if (role === "speak") return false; // speech is the browser's own voice, not synthesised here
  if (theme === "quiet" && (role === "appear" || role === "reveal")) return false;
  if (theme === "quiet" && role === "land" && clamp01(args[0]) < 0.25) return false;
  if (role === "play" && !(Array.isArray(args[0]) && args[0].length)) return false;
  return true;
}

// ---- the synth -------------------------------------------------------------------------------------------------
type C = BaseAudioContext; type Out = AudioNode;
const PENTA = [0, 2, 4, 7, 9];
export const penta = (base: number, i: number) => { const k = ((i | 0) % 10 + 10) % 10; return base * 2 ** ((PENTA[k % 5] + 12 * Math.floor(k / 5)) / 12); };

// deterministic noise (one buffer per context), so offline renders are the same every time
const NOISE = new WeakMap<C, AudioBuffer>();
function noiseBuf(c: C) {
  let b = NOISE.get(c); if (b) return b;
  b = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = b.getChannelData(0); let s = 0x2545f491;
  for (let i = 0; i < x.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; x[i] = ((s >>> 0) / 4294967296) * 2 - 1; }
  NOISE.set(c, b); return b;
}
function env(c: C, t: number, peak: number, attack: number, decay: number) {
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(1e-5, peak * 1e-3), t + attack + decay); return g;
}
function sine(c: C, out: Out, t: number, f: number, peak: number, decay: number, attack = 0.002, type: OscillatorType = "sine") {
  const o = c.createOscillator(), g = env(c, t, peak, attack, decay); o.type = type; o.frequency.setValueAtTime(f, t);
  o.connect(g).connect(out); o.start(t); o.stop(t + attack + decay + 0.02);
}
function noise(c: C, out: Out, t: number, o: { dur: number; peak: number; type: BiquadFilterType; f0: number; f1?: number; q?: number; attack?: number; offset?: number }) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = env(c, t, o.peak, o.attack ?? 0.002, o.dur);
  s.buffer = noiseBuf(c); f.type = o.type; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f0, t);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
  s.connect(f).connect(g).connect(out); s.start(t, o.offset ?? 0); s.stop(t + (o.attack ?? 0.002) + o.dur + 0.02);
}
// paper and wood: a marimba bar (partials 1, 3.93, 9.2; the high ones die fast) and a woodblock
function marimba(c: C, out: Out, t: number, f: number, peak: number) {
  const d = Math.max(0.18, Math.min(0.6, 0.42 * Math.sqrt(440 / f)));
  sine(c, out, t, f, peak * 0.78, d, 0.003);
  sine(c, out, t, f * 3.93, peak * 0.16, d * 0.22, 0.002);
  sine(c, out, t, f * 9.2, peak * 0.04, d * 0.08, 0.001);
  noise(c, out, t, { dur: 0.012, peak: peak * 0.1, type: "lowpass", f0: 2200, q: 0.7, offset: 0.1 });
}
function woodblock(c: C, out: Out, t: number, f: number, peak: number) {
  sine(c, out, t, f, peak * 0.7, 0.06, 0.001);
  sine(c, out, t, f * 2.76, peak * 0.2, 0.03, 0.001);
  noise(c, out, t, { dur: 0.008, peak: peak * 0.25, type: "bandpass", f0: f * 1.6, q: 3, offset: 0.3 });
}
// glass and click: an FM bell (inharmonic ratio, bright attack that mellows) and a short UI click
function bell(c: C, out: Out, t: number, f: number, peak: number, dur: number, ratio = 3.5, index = 1.6) {
  const car = c.createOscillator(), mod = c.createOscillator(), dev = c.createGain(), g = env(c, t, peak * 0.8, 0.002, dur);
  car.frequency.setValueAtTime(f, t); mod.frequency.setValueAtTime(f * ratio, t);
  dev.gain.setValueAtTime(f * index, t); dev.gain.exponentialRampToValueAtTime(f * index * 0.05, t + dur * 0.6);
  mod.connect(dev).connect(car.frequency); car.connect(g).connect(out);
  car.start(t); mod.start(t); car.stop(t + dur + 0.03); mod.stop(t + dur + 0.03);
  sine(c, out, t, f * 2.76, peak * 0.12, dur * 0.35, 0.001); // a glassy shimmer on top
}
function click(c: C, out: Out, t: number, peak: number) {
  sine(c, out, t, 3100, peak * 0.4, 0.012, 0.0005);
  sine(c, out, t, 1250, peak * 0.45, 0.06, 0.001); // a little body under the tick, so it reads as a key, not a pin
  noise(c, out, t, { dur: 0.006, peak: peak * 0.45, type: "highpass", f0: 5000, q: 0.7, attack: 0.0005, offset: 0.5 });
}

// Peak levels (before the master limiter): the loudest role sits near 0.3 so many voices together stay clean.
const LV = { appear: 0.16, highlight: 0.26, step: 0.13, land: 0.28, reveal: 0.18, done: 0.24, play: 0.22 };
const QUIET = 0.55; // the quiet set, about 5 dB down

// Trims in dB, measured (offline peak per voice) so every role sits at its target peak: big moments about -15 dBFS,
// a mark -16, a step -21 (small), and the quiet set 5 dB under that. Re-measure if a voice changes.
const TRIM: Record<SoundTheme, Partial<Record<Role, number>>> = {
  soft: { appear: 0.4, highlight: 1.9, step: 6.0, land: 2.2, reveal: 4.1, done: -4.2, play: -5.5 },
  bold: { appear: 3.4, highlight: 4.0, step: 2.4, land: 4.1, reveal: -2.6, done: -5.9, play: -3.9 },
  quiet: { highlight: -0.5, step: 3.8, land: 1.9, done: -5.0, play: -5.7 },
};

export function voice(c: C, dest: Out, t: number, theme: SoundTheme, role: Role, args: unknown[] = []): number {
  if (!audible(role, theme, args)) return 0;
  const a0 = args[0], out = c.createGain(); out.gain.value = 10 ** ((TRIM[theme][role] ?? 0) / 20); out.connect(dest);
  if (theme === "soft") switch (role) {
    case "appear": // a soft pencil scratch: three short strokes of band-passed noise
      [0, 0.055, 0.115].forEach((d, k) => noise(c, out, t + d, { dur: 0.08, peak: LV.appear * [0.8, 1, 0.65][k], type: "bandpass", f0: [3200, 2600, 3600][k], f1: [2500, 3300, 2800][k], q: 1.4, attack: 0.018, offset: 0.2 * k }));
      return 0.25;
    case "highlight": marimba(c, out, t, penta(523.25, typeof a0 === "number" ? a0 : 0), LV.highlight); return 0.45;
    case "step": woodblock(c, out, t, 1760, LV.step); return 0.06;
    case "land": { const x = clamp01(a0); marimba(c, out, t, 262 * 2 ** (x * 1.25), LV.land * (0.35 + 0.65 * x)); return 0.5; }
    case "reveal": // a paper flick: a bright noise snap sweeping down, with a soft low thump
      noise(c, out, t, { dur: 0.1, peak: LV.reveal, type: "bandpass", f0: 5200, f1: 1400, q: 0.9, attack: 0.002, offset: 0.6 });
      sine(c, out, t, 150, LV.reveal * 0.5, 0.05, 0.002); return 0.12;
    case "done": marimba(c, out, t, 523.25, LV.done); marimba(c, out, t + 0.09, 783.99, LV.done * 0.8); return 0.6;
    case "play": return notes(c, out, t, a0 as number[], (tt, f) => marimba(c, out, tt, f, LV.play), 261.63);
  }
  if (theme === "bold") switch (role) {
    case "appear": // a quick glass swipe: bright noise rising, a faint high tink at the end
      noise(c, out, t, { dur: 0.13, peak: LV.appear, type: "bandpass", f0: 1800, f1: 7500, q: 1.1, attack: 0.04, offset: 0.2 });
      bell(c, out, t + 0.1, 2093, LV.appear * 0.35, 0.3, 3.5, 0.8); return 0.4;
    case "highlight": bell(c, out, t, penta(1046.5, typeof a0 === "number" ? a0 : 0), LV.highlight * 0.85, 0.28); return 0.3;
    case "step": click(c, out, t, LV.step * 1.15); return 0.02;
    case "land": { const x = clamp01(a0); bell(c, out, t, 660 * 2 ** (x * 1.1), LV.land * (0.35 + 0.65 * x) * 0.85, 0.18 + 0.12 * x, 3.5, 1.2); return 0.3; }
    case "reveal": bell(c, out, t, 1318.5, LV.reveal * 0.8, 0.22); bell(c, out, t + 0.06, 1975.5, LV.reveal * 0.7, 0.3); return 0.36;
    case "done": [1046.5, 1318.5, 1568].forEach((f, k) => bell(c, out, t + k * 0.07, f, LV.done * [0.85, 0.7, 0.65][k], 0.75, 3.5, 1.2)); return 0.9;
    case "play": return notes(c, out, t, a0 as number[], (tt, f) => bell(c, out, tt, f, LV.play * 0.85, 0.35), 523.25);
  }
  switch (role) { // quiet: low, soft sines with slow attacks
    case "highlight": sine(c, out, t, penta(261.63, typeof a0 === "number" ? a0 : 0), LV.highlight * QUIET, 0.16, 0.012); return 0.18;
    case "step": sine(c, out, t, 660, LV.step * QUIET, 0.03, 0.004); return 0.04;
    case "land": { const x = clamp01(a0); sine(c, out, t, 180 + x * 140, LV.land * QUIET * (0.4 + 0.6 * x), 0.12, 0.006); return 0.14; }
    case "done": sine(c, out, t, 392, LV.done * QUIET, 0.3, 0.015); sine(c, out, t + 0.12, 523.25, LV.done * QUIET * 0.8, 0.4, 0.015); return 0.55;
    case "play": return notes(c, out, t, a0 as number[], (tt, f) => sine(c, out, tt, f, LV.play * QUIET, 0.2, 0.01, "triangle"), 130.81);
  }
  return 0;
}
// a series as notes: each value snapped to a pentatonic step over two octaves, 140 ms apart
export const PLAY_GAP = 0.14;
function notes(c: C, out: Out, t: number, values: number[], hit: (t: number, f: number) => void, base: number) {
  const v = values.filter((x) => Number.isFinite(x)); if (!v.length) return 0;
  const lo = Math.min(...v), hi = Math.max(...v);
  v.forEach((x, i) => hit(t + i * PLAY_GAP, penta(base, Math.round(((x - lo) / (hi - lo || 1)) * 9))));
  return v.length * PLAY_GAP + 0.4;
}

// the master bus: gain into a gentle limiter, so stacked voices never clip
export function bus(c: C, dest: AudioNode = c.destination) {
  const g = c.createGain(), lim = c.createDynamicsCompressor();
  g.gain.value = 1; lim.threshold.value = -10; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
  g.connect(lim).connect(dest); return g;
}

// ---- video: the recorded events, rendered offline with the same voices --------------------------------------------
// events' t is in ms on the page's clock; `shift` moves them (the recorder shows a frame one tick after its clock time)
export async function renderTrack(events: SoundEvent[], seconds: number, { sampleRate = 48000, shift = 0 } = {}): Promise<AudioBuffer> {
  const len = Math.max(1, Math.ceil(seconds * sampleRate)); const c = new OfflineAudioContext(1, len, sampleRate), out = bus(c);
  for (const e of events) { const t = Math.max(0, (e.t + shift) / 1000); if (t < seconds) voice(c, out, t, e.theme, e.role, e.args); }
  return c.startRendering();
}
// 16-bit PCM WAV of channel 0
export function wav(b: AudioBuffer): Uint8Array {
  const x = b.getChannelData(0), n = x.length, sr = b.sampleRate, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
  return new Uint8Array(buf);
}
