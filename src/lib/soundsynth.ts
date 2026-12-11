// Chartreuse sound: the roles, the three sound themes and the synth, all in code (Web Audio nodes, no files).
// The same voices play live on the site (src/lib/sound.ts) and offline into a video's sound track (`chartreuse render`),
// so a video sounds exactly like the page. Only type imports here: the tests load this file in Node.
//
// Roles (what happened, not how it sounds); land, tap and roll take a Where ({ x, fill, settle }) for stereo and settling:
//   appear     a chart or a big group of marks comes in          (old name: whoosh)
//   highlight  a mark is picked or hovered; i picks the note      (old name: pop)
//   step       one step of a Play scrubber, a slider, a count-in (old name: tick); silent since 2026-12-03 (src/lib/sound.ts)
//   land       something lands or collides; intensity 0..1      (old name: plink)
//   reveal     a hidden layer or an answer is shown
//   done       the motion finished, or a toggle was set          (old name: chime)
//   tap        one small mark placed among many (waffle squares, dots); x is where
//   roll       things are moving (call every frame or so; throttled): amount 0..1 of them moving, x where
//   play       sonify a series as notes; speak reads aloud (live only, never in video)
// Two sets (Neha, 11 Dec: "just remove the soft sound, keep bold and quiet"): bold ("glass and click") and quiet (the
// default: the same glass an octave lower and gentler). No wood or knocks anywhere. An old "soft" anywhere (a look, a token, --sound-theme) means quiet.

export type Role = "appear" | "highlight" | "step" | "land" | "reveal" | "done" | "tap" | "roll" | "play" | "speak";
export type SoundTheme = "bold" | "quiet";
export type SoundEvent = { t: number; role: Role; theme: SoundTheme; args: unknown[]; pick?: string };
// where and how: x is the mark's position across the chart (0 left .. 1 right: the sound sits there in stereo);
// settle marks a landing that comes to rest (a ball in its bin); fill (0..1) is how full that place already is
export type Where = { x?: number; fill?: number; settle?: boolean; tock?: boolean; // tock: the second beat of a clock's tick-tock
  // a sound that lasts as long as a motion (kit.motionSound): it starts `at` s from now and lasts `dur` s; `loud` (how fast
  // things move) and `bright` (how far the motion has got, or the value the pen is drawing) are 0..1 samples along it;
  // kind "pen" is a pen drawing a line (its pitch follows `bright`), else the set's sweep (paper where the chart picks it)
  dur?: number; at?: number; loud?: number[]; bright?: number[]; kind?: "pen" | "sweep" | "across" | "up" | "scatter" | "end" | "roll" | "chord" | "chord-a" | "chord-b" | "chord-c"; chord?: "a" | "b" | "c"; vol?: number }; // vol: 0..1, how loud (default 1)
/** a motion sound's times at a playback speed (chart time runs `speed` times faster than real time) */
export const atSpeed = (args: unknown[], speed: number): unknown[] => { const k = 1 / (speed || 1);
  return args.map((a) => a && typeof a === "object" && !Array.isArray(a) && ((a as Where).dur || (a as Where).at) ? { ...(a as Where), dur: (a as Where).dur && (a as Where).dur! * k, at: (a as Where).at && (a as Where).at! * k } : a); };
export const ROLES: Role[] = ["appear", "highlight", "step", "land", "reveal", "done", "tap", "roll", "play", "speak"];
export const THEMES: SoundTheme[] = ["quiet", "bold"];
/** a set name from anywhere (old looks said "soft"): bold or quiet */
export const asTheme = (v: unknown): SoundTheme | null => { const s = String(v ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase(); return s === "bold" ? "bold" : s === "quiet" || s === "soft" ? "quiet" : null; };

// the 189 charts' old names, mapped to roles (arguments carried over: plink's speed becomes land's intensity)
export const LEGACY: Record<string, Role> = { whoosh: "appear", pop: "highlight", tick: "step", plink: "land", chime: "done" };
export const clamp01 = (v: unknown, dflt = 0.6) => { const n = typeof v === "number" && Number.isFinite(v) ? v : dflt; return Math.max(0, Math.min(1, n)); };
export const whereOf = (args: unknown[]): Where => (args.find((a) => a && typeof a === "object" && !Array.isArray(a)) as Where) ?? {};

// Which set plays: a theme's own --sound-theme token wins; then the chart's default; then the ink theme is quiet;
// then the page's tone (bold tone: bold); quiet by default.
export function resolveTheme(o: { chartDefault?: string | null; token?: string | null; themeName?: string | null; tone?: string | null; toneToken?: string | null }): SoundTheme {
  return asTheme(o.token) ?? asTheme(o.chartDefault) ?? ((o.themeName ?? "").trim().toLowerCase() === "ink" ? "quiet" : null)
    ?? ((o.tone ?? "").trim() === "bold" ? "bold" : (o.tone ?? "").trim() ? "quiet" : null) ?? (asTheme(o.toneToken) === "bold" ? "bold" : "quiet");
}

// Never roar: a minimum gap per role (quiet waits longer), and at most a few landings in any short window.
// Settling landings (a ball coming to rest) have their own budget, so a patter of peg hits never swallows them.
const GAP: Record<Role | "settle", number> = { appear: 150, highlight: 35, step: 25, land: 30, settle: 25, reveal: 120, done: 250, tap: 28, roll: 90, play: 0, speak: 0 };
const QUIET_GAP: Partial<Record<Role | "settle", number>> = { highlight: 90, step: 90, land: 120, settle: 120 };
export const LAND_WINDOW = 200, LAND_MAX = 5;
export class Throttle {
  private last = new Map<string, number>(); private lands = new Map<string, number[]>();
  // speed: how fast chart time runs against real (or video) time; gaps are kept in real time, so 2x never stacks into noise
  allow(role: Role, theme: SoundTheme, now: number, args: unknown[] = [], speed = 1): boolean {
    const key = role === "land" && whereOf(args).settle ? "settle" : role;
    const k = Math.max(0.25, Math.min(4, speed || 1)), gap = ((theme === "quiet" ? QUIET_GAP[key] : undefined) ?? GAP[key]) * k, prev = this.last.get(key);
    if (gap && prev != null && now - prev < gap && now >= prev) return false;
    if (role === "land") { const l = (this.lands.get(key) ?? []).filter((x) => now - x < LAND_WINDOW * k && now >= x); if (l.length >= LAND_MAX) { this.lands.set(key, l); return false; } l.push(now); this.lands.set(key, l); }
    this.last.set(key, now); return true;
  }
}

// The page-wide cap: whatever the role, at most one sound every RATE_GAP ms (about 3 a second), so nothing ever patters.
// A press that asks for sound (play, speak) is not capped. Gaps are in real time, like Throttle's.
export const RATE_GAP = 320;
export class Rate {
  private last = -1e9;
  allow(role: Role, now: number, speed = 1): boolean {
    if (role === "play" || role === "speak") return true;
    if (role === "land" || role === "roll") return true; // a ball's own impacts (galton board, bubble pit): Throttle's land budget keeps them from roaring (Neha, 11 Dec: "sound matching each ball falling ... very realistic")
    const gap = RATE_GAP * Math.max(0.25, Math.min(4, speed || 1));
    if (now - this.last < gap && now >= this.last) return false;
    this.last = now; return true;
  }
}

// What a theme does with a role: quiet leaves out the big gestures, the textures and the faintest landings.
export function audible(role: Role, theme: SoundTheme, args: unknown[] = []): boolean {
  if (role === "speak") return false; // speech is the browser's own voice, not synthesised here
  if (theme === "quiet" && role === "land" && clamp01(args[0]) < 0.08) return false; // was 0.25: it hid bubble pit's falling sound
  if (role === "roll" && clamp01(args[0], 0) <= 0.02) return false;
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
// ambient by default: every hit fades in over at least 5 ms (no clicks or sharp transients under a voice-over)
export const MIN_ATTACK = 0.005;
function env(c: C, t: number, peak: number, attack: number, decay: number) {
  // gain and frequency start at their first value: a node's defaults (gain 1) would leak a full-scale first sample when a
  // source starts between samples, before the automation's first event
  attack = Math.max(MIN_ATTACK, attack);
  const g = c.createGain(); g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(1e-5, peak * 1e-3), t + attack + decay); return g;
}
function sine(c: C, out: Out, t: number, f: number, peak: number, decay: number, attack = 0.002, type: OscillatorType = "sine") {
  const o = c.createOscillator(), g = env(c, t, peak, attack, decay); o.type = type; o.frequency.value = f; o.frequency.setValueAtTime(f, t);
  o.connect(g).connect(out); o.start(t); o.stop(t + Math.max(MIN_ATTACK, attack) + decay + 0.02);
}
function noise(c: C, out: Out, t: number, o: { dur: number; peak: number; type: BiquadFilterType; f0: number; f1?: number; q?: number; attack?: number; offset?: number }) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = env(c, t, o.peak, o.attack ?? 0.002, o.dur);
  s.buffer = noiseBuf(c); f.type = o.type; f.Q.value = o.q ?? 1; f.frequency.value = o.f0; f.frequency.setValueAtTime(o.f0, t);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
  s.connect(f).connect(g).connect(out); s.start(t, o.offset ?? 0); s.stop(t + Math.max(MIN_ATTACK, o.attack ?? 0.002) + o.dur + 0.02);
}
// a little seeded randomness per hit, so no two hits are the same yet a video renders the same every time
export function rngFor(t: number, role: string, args: unknown[]) {
  let h = 2166136261 >>> 0; const k = `${Math.round(t * 48000)}|${role}|${JSON.stringify(args)}`;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return () => { h = (h + 0x6d2b79f5) >>> 0; let x = Math.imul(h ^ (h >>> 15), 1 | h); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
type R = () => number; const vary = (r: R, amt: number) => 1 + (r() * 2 - 1) * amt;

// rolling and brushing: a cloud of tiny grains over a faint low rumble (bold only uses the bright grains), about 200 ms long
function grains(c: C, out: Out, t: number, r: R, amount: number, peak: number, hi = false, k = 1) {
  const n = Math.round(3 + amount * 14);
  for (let i = 0; i < n; i++) noise(c, out, t + r() * 0.2, { dur: 0.003 + r() * 0.005, peak: peak * (0.3 + 0.7 * r()), type: "bandpass", f0: ((hi ? 3500 : 1300) + r() * (hi ? 4000 : 3200)) * k, q: 1.5 + r() * 1.5, attack: 0.0015, offset: r() * 0.9 });
  if (!hi) noise(c, out, t, { dur: 0.16, peak: peak * 0.35 * amount, type: "lowpass", f0: 380, q: 0.7, attack: 0.06, offset: r() * 0.7 });
}
function oSwish(c: C, out: Out, t: number, peak: number) { noise(c, out, t, { dur: 0.28, peak, type: "bandpass", f0: 600, f1: 2400, q: 1, attack: 0.02 }); }
// single moments with their own character (picks below; a chart names them in meta.soundPicks):
// a book's pages riffled under a thumb: a short run of paper flicks, quickening and brightening
function pageFlip(c: C, out: Out, t: number, r: R, peak: number) {
  let dt = 0;
  for (let i = 0; i < 7; i++) { noise(c, out, t + dt, { dur: 0.022 * vary(r, 0.2), peak: peak * (0.55 + 0.06 * i) * vary(r, 0.15), type: "bandpass", f0: (1400 + i * 260) * vary(r, 0.12), q: 0.9, attack: 0.003, offset: r() * 0.8 }); dt += 0.034 * (1 - i * 0.06) * vary(r, 0.12); }
  return dt + 0.05; // no cover thump: nothing low or wooden (Neha, 11 Dec)
}
// a sheet of paper unrolling left to right: a soft rustle that opens up as it goes, with a little fine grit
function paperRoll(c: C, out: Out, t: number, r: R, peak: number) {
  noise(c, out, t, { dur: 0.5, peak, type: "bandpass", f0: 600 * vary(r, 0.1), f1: 2600 * vary(r, 0.1), q: 0.7, attack: 0.18, offset: r() * 0.4 });
  grains(c, out, t + 0.12, r, 0.25, peak * 0.35, true); // fine paper grit, no low thud at the end (Neha, 11 Dec: no knock)
  return 0.6;
}
// ---- sounds that follow a motion (Neha, 11 Dec: "the sound should be in sync with the motion") ----------------------------
const curve = (v: number[] | undefined, f: (x: number) => number, n = 64) => { const a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = v && v.length ? v[Math.min(v.length - 1, Math.round((i / (n - 1)) * (v.length - 1)))] : i / (n - 1); a[i] = f(Math.max(0, Math.min(1, p))); } return a; };
/** One continuous voice exactly as long as the motion: noise through a band-pass whose centre follows `bright` and whose
 *  level follows `loud` (silent when nothing moves), fading in and out over the first and last few percent. */
function follow(c: C, out: Out, t: number, w: Where, peak: number, o: { f0: number; f1: number; q: number; swell?: boolean }) {
  const D = Math.max(0.08, w.dur ?? 0.5), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf(c); s.loop = true; f.type = "bandpass"; f.Q.value = o.q;
  const lo = curve(w.loud, (x) => x), n = lo.length, edge = Math.max(2, Math.round(n * 0.06));
  // swell (Neha, 11 Dec: "almost inaudible initially, more towards the end"): the level also rises with how far the motion
  // has got, from near silence to its (softer) peak in the last part, then a short fade as the motion ends
  for (let i = 0; i < n; i++) { const p = i / (n - 1), sw = o.swell ? 0.03 + 0.97 * p ** 2.2 : 1, tail = o.swell ? Math.min(1, (n - 1 - i) / Math.max(2, Math.round(n * 0.1))) : 1;
    lo[i] = peak * (o.swell ? 0.5 + 0.5 * lo[i] : Math.max(0.05, lo[i])) * sw * Math.min(1, i / edge, (n - 1 - i) / edge) * tail; }
  g.gain.value = 0; g.gain.setValueCurveAtTime(lo, t, D);
  const fr = curve(w.bright, (x) => o.f0 * (o.f1 / o.f0) ** x); f.frequency.value = fr[0]; f.frequency.setValueCurveAtTime(fr, t, D);
  s.connect(f).connect(g).connect(out); s.start(t, 0); s.stop(t + D + 0.05); return D;
}
// a pen drawing a line: a narrower scratch whose pitch follows the line's height under the pen, loudest where the pen is fastest
function penFollow(c: C, out: Out, t: number, w: Where, peak: number, k = 1) { return follow(c, out, t, w, peak, { f0: 900 * k, f1: 3200 * k, q: 2.2 }); }

// ---- the one motion sound (Neha, 11 Dec: "the whoosh is very jarring ... I want something more ASMR-friendly"; she liked
// Sankey's earlier book-like paper sound). Three candidates on /sounds; the pick is remembered (localStorage cr.motion).
//   a: the paper roll as Sankey had it at 05feebb / 198bfce: a half-second rustle with fine grit and a soft book-like pat,
//      placed so it ends as the motion ends
//   b: pages riffled (the page flip from 2 Dec, data-quilt): soft page flicks spread along the motion, closer together
//      where it moves fastest, then the same soft pat
//   c: a soft brush on paper: a low, steady rustle exactly as long as the motion, swelling gently, with a little grit
export type MotionPick = "a" | "b" | "c" | "d";
export const MOTION_PICKS: { id: MotionPick; label: string; from: string }[] = [
  { id: "a", label: "A · Paper roll, as Sankey had it", from: "05feebb, 11 Dec" }, { id: "b", label: "B · Pages riffled", from: "page flip, 2 Dec" }, { id: "c", label: "C · Soft brush on paper", from: "new" },
  { id: "d", label: "D · Rolling, like Bold's roll", from: "Bold's roll, 2 Dec" }];
let motionPick: MotionPick = "d"; // Neha, 11 Dec: "pages riffled or something like roll"
export const setMotionPick = (p: unknown) => { if (p === "a" || p === "b" || p === "c" || p === "d") motionPick = p; };
export const getMotionPick = () => motionPick;
const pat = (c: C, out: Out, t: number, r: R, peak: number) => sine(c, out, t, 120 * vary(r, 0.06), peak * 0.4, 0.07, 0.006); // the book-like pat
const MOTION_VOICES: Record<MotionPick, (c: C, out: Out, t: number, r: R, w: Where, vol: number) => number> = {
  a: (c, out, t, r, w, vol) => { const D = w.dur ?? 0.6, pk = 0.12 * vol, t0 = t + Math.max(0, D - 0.6);
    noise(c, out, t0, { dur: 0.5, peak: pk, type: "bandpass", f0: 600 * vary(r, 0.1), f1: 2600 * vary(r, 0.1), q: 0.7, attack: 0.18, offset: r() * 0.4 });
    grains(c, out, t0 + 0.12, r, 0.25, pk * 0.45); pat(c, out, t0 + 0.5, r, pk); return D + 0.1; },
  b: (c, out, t, r, w, vol) => { const D = w.dur ?? 0.6, pk = 0.15 * vol, lo = w.loud?.length ? w.loud : [1], n = Math.round(Math.min(18, 4 + D * 7));
    const cum: number[] = []; let s = 0; for (const x of lo) { s += 0.15 + x; cum.push(s); }
    for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * s, j = cum.findIndex((v) => v >= u), at = (Math.max(0, j) / Math.max(1, lo.length - 1)) * D * vary(r, 0.03);
      noise(c, out, t + Math.min(D, at), { dur: 0.022 * vary(r, 0.2), peak: pk * (0.45 + 0.35 * (i / n)) * vary(r, 0.15), type: "bandpass", f0: (1300 + (i / n) * 900) * vary(r, 0.12), q: 0.9, attack: 0.003, offset: r() * 0.8 }); }
    pat(c, out, t + D, r, pk); return D + 0.1; },
  c: (c, out, t, r, w, vol) => { const D = follow(c, out, t, w, 0.09 * vol, { f0: 650, f1: 1100, q: 0.5, swell: true });
    const n = Math.round(2 + D * 5); for (let i = 0; i < n; i++) { const at = (0.3 + 0.7 * r()) * D; noise(c, out, t + at, { dur: 0.004 + r() * 0.004, peak: 0.03 * vol * (at / D), type: "bandpass", f0: 2500 + r() * 2500, q: 1.4, attack: 0.0015, offset: r() * 0.9 }); }
    return D; },
  // d: Bold's rolling grit, spread over the motion: bursts of fine grains as dense as the movement, quiet at the start
  d: (c, out, t, r, w, vol) => { const D = w.dur ?? 0.6, lo = w.loud?.length ? w.loud : [1], n = Math.max(3, Math.round(D / 0.12));
    for (let i = 0; i < n; i++) { const p = i / (n - 1 || 1), k = lo[Math.min(lo.length - 1, Math.round(p * (lo.length - 1)))]; if (k < 0.08) continue;
      grains(c, out, t + p * D, r, 0.25 + 0.5 * k, 0.06 * vol * (0.3 + 0.7 * p), true); }
    return D + 0.2; },
};

// ---- motion sounds by direction (Neha, 11 Dec: rolling is only for charts that draw left to right; rising and scattered
// motion need their own, "even pluck is fine"; no done) -----------------------------------------------------------------
const note = (i: number) => 2 ** ((PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
// a soft pluck: a sine with a quick attack and a short ring, a faint octave on top (no wood, no thump)
function pluck(c: C, out: Out, t: number, f: number, peak: number) {
  sine(c, out, t, f, peak, 0.42, 0.006); sine(c, out, t, f * 2, peak * 0.18, 0.16, 0.004); sine(c, out, t, f * 3, peak * 0.05, 0.07, 0.003); }
// where the plucks fall: n moments spread by how much is moving (more where it moves most)
function spread(w: Where, n: number, r: R, jitter = 0.02) {
  const D = w.dur ?? 0.6, lo = w.loud?.length ? w.loud : [1], cum: number[] = []; let s = 0; for (const x of lo) { s += 0.12 + x; cum.push(s); }
  return Array.from({ length: n }, (_v, i) => { const u = ((i + 0.5) / n) * s, j = Math.max(0, cum.findIndex((v) => v >= u)); return Math.min(D, Math.max(0, (j / Math.max(1, lo.length - 1)) * D + (r() * 2 - 1) * jitter * D)); });
}
/** rising (bars and areas growing up): a few soft plucks climbing a pentatonic scale as the marks rise */
function risePlucks(c: C, out: Out, t: number, r: R, w: Where, vol: number, k: number) {
  const D = w.dur ?? 0.6, n = Math.max(3, Math.min(7, Math.round(2 + D * 2))), at = spread(w, n, r, 0);
  at.forEach((a, i) => pluck(c, out, t + a, 392 * k * note(i), 0.03 * vol * (0.7 + 0.3 * (i / (n - 1))))); return D + 0.45; }
/** scattered (dots, bubbles, particles popping in): a handful of loose plucks on random notes of the scale, at most 4 a second */
function scatterPlucks(c: C, out: Out, t: number, r: R, w: Where, vol: number, k: number) {
  const D = w.dur ?? 0.6, n = Math.max(3, Math.min(8, Math.round(D * 4))), at = spread(w, n, r, 0.06).sort((a, b) => a - b);
  at.forEach((a, i) => pluck(c, out, t + a, 523 * k * note(Math.floor(r() * 8)), 0.024 * vol * (0.6 + 0.4 * r()) * (i === n - 1 ? 0.8 : 1))); return D + 0.45; }

// ---- chord-style sounds for left-to-right motion (Neha, 11 Dec: "this chord sound is good ... two or three different kinds
// of chord sound ... for horizontals instead of rolling"). All are soft plucks from the same five-note scale as chord's.
//   a: walking: notes step up the scale as the motion moves right, a little loose, like fingers walking along
//   b: pairs: two notes a third apart, low and gentle, spread along the motion like chord's ribbons arriving
//   c: strums: three soft strums of a chord (start, middle, end), each one note higher
export type ChordPick = "a" | "b" | "c";
export const CHORD_PICKS: { id: ChordPick; label: string; from: string }[] = [
  { id: "a", label: "Chord A · Walking plucks", from: "steps up the scale as it moves right" },
  { id: "b", label: "Chord B · Plucked pairs", from: "two notes together, low and gentle" },
  { id: "c", label: "Chord C · Three soft strums", from: "start, middle and end of the draw" }];
let chordPick: ChordPick = "a";
export const setChordPick = (p: unknown) => { if (p === "a" || p === "b" || p === "c") chordPick = p; };
export const getChordPick = () => chordPick;
const CHORD_VOICES: Record<ChordPick, (c: C, out: Out, t: number, r: R, w: Where, vol: number, k: number) => number> = {
  a: (c, out, t, r, w, vol, k) => { const D = w.dur ?? 0.6, n = Math.max(4, Math.min(9, Math.round(3 + D * 2.5))), at = spread(w, n, r, 0.015);
    at.forEach((a, i) => pluck(c, out, t + a, 440 * k * note(i + (r() < 0.25 ? 1 : 0)), 0.026 * vol * (0.75 + 0.25 * r()))); return D + 0.45; },
  b: (c, out, t, r, w, vol, k) => { const D = w.dur ?? 0.6, n = Math.max(3, Math.min(6, Math.round(2 + D * 1.6))), at = spread(w, n, r, 0.03);
    at.forEach((a, i) => { const j = Math.floor(r() * 5); pluck(c, out, t + a, 330 * k * note(j), 0.022 * vol); pluck(c, out, t + a + 0.012, 330 * k * note(j + 2), 0.016 * vol); }); return D + 0.45; },
  c: (c, out, t, r, w, vol, k) => { const D = w.dur ?? 0.6;
    [0, 0.5, 1].forEach((p, i) => { for (let j = 0; j < 3; j++) pluck(c, out, t + p * Math.max(0, D - 0.05) + j * 0.028, 330 * k * note(i + j * 2), 0.02 * vol * (j === 0 ? 1 : 0.75)); }); return D + 0.5; },
};

const MOMENTS: Record<string, (c: C, out: Out, t: number, r: R, peak: number) => number> = { "page-flip": pageFlip, "paper-roll": paperRoll };
const MOMENT_LV: Record<string, number> = { "page-flip": 0.2, "paper-roll": 0.17 };
// ---- glass and click (bold) -----------------------------------------------------------------------------------------
// an FM bell (inharmonic ratio, bright attack that mellows)
function bell(c: C, out: Out, t: number, f: number, peak: number, dur: number, ratio = 3.5, index = 1.6) {
  const car = c.createOscillator(), mod = c.createOscillator(), dev = c.createGain(), g = env(c, t, peak * 0.8, 0.002, dur);
  car.frequency.value = f; mod.frequency.value = f * ratio; dev.gain.value = f * index;
  car.frequency.setValueAtTime(f, t); mod.frequency.setValueAtTime(f * ratio, t);
  dev.gain.setValueAtTime(f * index, t); dev.gain.exponentialRampToValueAtTime(f * index * 0.05, t + dur * 0.6);
  mod.connect(dev).connect(car.frequency); car.connect(g).connect(out);
  car.start(t); mod.start(t); car.stop(t + dur + 0.03); mod.stop(t + dur + 0.03);
  sine(c, out, t, f * 2.76, peak * 0.12, dur * 0.35, 0.001); // a glassy shimmer on top
}
// a soft glass tick: a short ringing glass tone (heard for about 70 ms) with a tiny bright edge
function click(c: C, out: Out, t: number, peak: number, k = 1) {
  sine(c, out, t, 1760 * k, peak * 0.42, 0.3, 0.003);
  sine(c, out, t, 1760 * 1.5 * k, peak * 0.12, 0.18, 0.003); // a fifth above, so the ring reads as glass rather than a beep
  sine(c, out, t, 1760 * 2.76 * k, peak * 0.06, 0.05, 0.002);
  // no low thump under it (Neha, 11 Dec: nothing that sounds like a knock)
  noise(c, out, t, { dur: 0.005, peak: peak * 0.12, type: "highpass", f0: 6000, q: 0.7, attack: 0.001, offset: 0.5 });
}

// Peak levels (before the master limiter): the loudest role sits near 0.3 so many voices together stay clean.
const LV = { appear: 0.16, highlight: 0.26, step: 0.13, land: 0.28, reveal: 0.18, done: 0.24, tap: 0.12, roll: 0.1, play: 0.22 };
const QUIET = 0.8; // the quiet set, about 2 dB down

// Trims in dB, measured (offline peak per voice, scratch script) so each role sits at its target peak. Soft is close and
// gentle: landings -17 dBFS, a settle -16, a mark -17, a step -21, a tap -23, rolling -18.5 (a bed under the hits), appear and reveal -19.
// Bold: big moments -15, a mark -16, a step -17 (a click-only video must still reach -18 LUFS), a tap -25. Quiet: 5 dB under.
// Measured at least 0.2 s into a render, several hits each (they vary): scratchpad voices3.mjs in the week2-sound2 notes.
const TRIM: Record<SoundTheme, Partial<Record<Role | "settle", number>>> = {
  bold: { appear: 4.4, highlight: -2.1, step: 1.8, land: -1.6, settle: -0.1, reveal: -2.1, done: -3.6, tap: 3.2, roll: 1.5, play: -0.5 },
  quiet: { appear: 4.4, highlight: -2.1, step: 1.8, land: -1.6, settle: -0.1, reveal: -2.1, done: -3.6, tap: 3.2, roll: 3.5, play: -0.5 }, // bold's voices, so bold's trims
};

// Sounds a Studio look can pick per role (look.motion.sounds), each borrowed from a set's own calibrated voice, so
// levels stay even. "auto" (or nothing) plays the set's own; "none" is silent.
export type Pick = { label: string; roles: Role[]; as: [SoundTheme, Role, ((a: unknown[]) => unknown[])?] | null; moment?: boolean }; // moment: its own voice (MOMENTS)
export const PICK_ROLES = ["appear", "land", "reveal", "done"] as const; // step is silent
export const PICKS: Record<string, Pick> = {
  "paper-slide": { label: "Paper slide", roles: ["appear", "reveal"], as: ["quiet", "appear"] },
  "paper-flick": { label: "Paper flick", roles: ["reveal", "appear"], as: ["quiet", "reveal"] },
  "glass-tick": { label: "Glass tick", roles: ["step", "land"], as: ["bold", "step"] },
  bell: { label: "Glass bell", roles: ["land", "reveal", "done"], as: ["bold", "land", (a) => [typeof a[0] === "number" ? a[0] : 0.8, { x: whereOf(a).x }]] },
  "glass-swipe": { label: "Glass swipe", roles: ["appear", "reveal"], as: ["bold", "appear"] },
  chime: { label: "Bell chord", roles: ["done", "reveal"], as: ["bold", "done"] },
  "page-flip": { label: "Pages riffled", roles: ["appear", "reveal", "done"], as: null, moment: true },
  "paper-roll": { label: "Paper unrolling", roles: ["appear", "reveal", "done"], as: null, moment: true },
  none: { label: "None", roles: ["appear", "step", "land", "reveal", "done"], as: null },
};
export const picksFor = (role: Role) => Object.entries(PICKS).filter(([, p]) => p.roles.includes(role)).map(([id, p]) => ({ id, label: p.label }));

export function voice(c: C, dest: Out, t: number, theme: SoundTheme, role: Role, args: unknown[] = [], pick?: string): number {
  if ((theme as string) === "soft") theme = "quiet"; // old looks
  const wf = whereOf(args); if (wf.at) t += Math.max(0, wf.at);
  if (wf.dur) { // a sound that lasts as long as its motion
    const pn = c.createStereoPanner ? c.createStereoPanner() : null, o2 = c.createGain(); o2.gain.value = theme === "quiet" ? QUIET : 1;
    if (pn && typeof wf.x === "number") { pn.pan.value = (Math.max(0, Math.min(1, wf.x)) * 2 - 1) * 0.75; o2.connect(pn).connect(dest); } else o2.connect(dest);
    if (wf.kind === "pen") return penFollow(c, o2, t, wf, 0.14 * (wf.vol ?? 1), theme === "quiet" ? 0.7 : 1);
    const kq = theme === "quiet" ? 0.5 : 1;
    // Neha, 11 Dec: rolling only for paper- and flow-like sweeps ("roll"); lines and bars drawn left to right climb in plucks
    // like callout and contour lines; several series drawn one after another make one soft pluck as the last one lands
    if (wf.kind === "end") { const D = wf.dur ?? 0.6; pluck(c, o2, t + D, 392 * kq * note(4), 0.04 * (wf.vol ?? 1)); pluck(c, o2, t + D + 0.09, 392 * kq * note(7), 0.03 * (wf.vol ?? 1)); return D + 0.6; }
    if (wf.kind === "chord") return CHORD_VOICES[wf.chord ?? chordPick](c, o2, t, rngFor(t, role, args), wf, wf.vol ?? 1, kq);
    if (wf.kind === "up" || wf.kind === "across") return risePlucks(c, o2, t, rngFor(t, role, args), wf, wf.vol ?? 1, kq);
    if (wf.kind === "scatter") return scatterPlucks(c, o2, t, rngFor(t, role, args), wf, wf.vol ?? 1, kq);
    return MOTION_VOICES[motionPick](c, o2, t, rngFor(t, role, args), wf, (wf.vol ?? 1)); // one motion sound for every chart (Neha, 11 Dec)
  }
  if (pick && pick !== "auto") { const p = PICKS[pick]; if (!p) return voice(c, dest, t, theme, role, args);
    if (p.moment) { const w = whereOf(args), out = c.createGain(); out.gain.value = theme === "quiet" ? QUIET : 1;
      if (typeof w.x === "number" && Number.isFinite(w.x) && c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = (Math.max(0, Math.min(1, w.x)) * 2 - 1) * 0.75; out.connect(pn).connect(dest); } else out.connect(dest);
      return MOMENTS[pick](c, out, t, rngFor(t, role, args), MOMENT_LV[pick]); }
    if (!p.as) return 0; const [th, ro, f] = p.as; return voice(c, dest, t, th, ro, f ? f(args) : args); }
  if (!audible(role, theme, args)) return 0;
  const a0 = args[0], w = whereOf(args), key = role === "land" && w.settle ? "settle" : role, r = rngFor(t, role, args);
  const out = c.createGain(); out.gain.value = 10 ** ((TRIM[theme][key] ?? 0) / 20);
  if (typeof w.x === "number" && Number.isFinite(w.x) && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (Math.max(0, Math.min(1, w.x)) * 2 - 1) * 0.75; out.connect(p).connect(dest); }
  else out.connect(dest);
  // Quiet is Bold an octave lower and gentler (Neha, 11 Dec: "keep the same sound as bold, maybe at a lower frequency,
  // which just sounds softer"); its taps and rolling grit stay out. The paper roll (a pick) plays in both.
  const k = theme === "quiet" ? 0.5 : 1, q = theme === "quiet" ? QUIET : 1;
  switch (role) {
    case "appear": // a quick glass swipe: bright noise rising, a faint high tink at the end
      noise(c, out, t, { dur: 0.13, peak: LV.appear * q, type: "bandpass", f0: 1800 * k, f1: 7500 * k, q: 1.1, attack: 0.04, offset: 0.2 });
      bell(c, out, t + 0.1, 2093 * k, LV.appear * 0.35 * q, 0.3, 3.5, 0.8); return 0.4;
    case "highlight": bell(c, out, t, penta(1046.5 * k, typeof a0 === "number" ? a0 : 0), LV.highlight * 0.85 * q, 0.28); return 0.3;
    case "step": click(c, out, t, LV.step * 1.15 * q, k); return 0.02;
    case "land": { const x = clamp01(a0), fill = w.settle ? clamp01(w.fill, 0) : 0;
      bell(c, out, t, 660 * k * 2 ** (x * 1.1) * (1 - 0.3 * fill) * vary(r, 0.03), LV.land * (0.35 + 0.65 * x) * 0.85 * (1 - 0.4 * fill) * q, 0.18 + 0.12 * x, 3.5, 1.2); return 0.3; }
    case "reveal": bell(c, out, t, 1318.5 * k, LV.reveal * 0.8 * q, 0.22); bell(c, out, t + 0.06, 1975.5 * k, LV.reveal * 0.7 * q, 0.3); return 0.36;
    case "done": [1046.5, 1318.5, 1568].forEach((f, i) => bell(c, out, t + i * 0.07, f * k, LV.done * [0.85, 0.7, 0.65][i] * q, 0.75, 3.5, 1.2)); return 0.9;
    case "tap": click(c, out, t, LV.tap * 0.6 * q, k); return 0.02;
    case "roll": grains(c, out, t, r, clamp01(a0, 0) * 0.6, LV.roll * 0.6 * q, true, k); return 0.2; // quiet: the same grit, an octave lower
    case "play": return notes(c, out, t, a0 as number[], (tt, f) => bell(c, out, tt, f, LV.play * 0.85 * q, 0.35), 523.25 * k);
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

// how loud sound plays, against the voices' calibrated level (normal: about -18 LUFS in a video). Ambient is the default:
// sound sits under a voice-over and never startles. Videos are levelled to the same targets (cli/soundtrack.mjs).
export const SOUND_LEVELS = { ambient: -12, soft: -6, normal: 0 } as const;
export type SoundLevel = keyof typeof SOUND_LEVELS;
export const levelGain = (level?: unknown, volume?: unknown) => {
  const db = SOUND_LEVELS[level as SoundLevel] ?? SOUND_LEVELS.ambient;
  const v = volume == null || volume === "" || !Number.isFinite(+(volume as number)) ? 1 : Math.max(0, Math.min(1, +(volume as number)));
  return 10 ** (db / 20) * v;
};

// the master bus: a small, close room (a short synthesised reverb, mostly dry) into a soft clipper, so stacked voices
// never clip. The room's impulse is decaying, darkened noise from a fixed seed: the same room live and in video.
function roomIR(c: C) {
  const n = Math.round(c.sampleRate * 0.35), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); let s = 0x9e3779b9 ^ (ch * 0x85ebca6b), lp = 0;
    for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const w = ((s >>> 0) / 4294967296) * 2 - 1; lp += (w - lp) * 0.35; x[i] = lp * Math.exp(-i / (c.sampleRate * 0.07)); }
    let e = 0; for (let i = 0; i < n; i++) e += x[i] * x[i]; const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) x[i] *= k; } // unit energy
  return b;
}
export function bus(c: C, dest: AudioNode = c.destination) {
  // the safety stage is a soft clipper (exactly linear up to -6 dBFS, then rounding off towards 0 dBFS), not a compressor:
  // Chrome's compressor adds make-up gain that swells in over time, which made levels drift with when a sound started
  const g = c.createGain(), lim = c.createWaveShaper(), room = c.createConvolver(), wet = c.createGain(), N = 2048, curve = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a <= 0.5 ? a : 0.5 + 0.5 * Math.tanh((a - 0.5) / 0.5)); }
  lim.curve = curve; lim.oversample = "2x";
  room.normalize = false; room.buffer = roomIR(c); wet.gain.value = 0.12;
  const dry = c.createGain(); dry.connect(lim); (g as any).dry = dry; // a path past the room, for sounds that must stay dry
  g.connect(lim); g.connect(room).connect(wet).connect(lim); lim.connect(dest); return g;
}
// ---- video: the recorded events, rendered offline with the same voices --------------------------------------------
// events' t is in ms on the page's clock; `shift` moves them (the recorder shows a frame one tick after its clock time)
// speed: chart time against video time (a 2x video plays an event at chart time t at t / 2); sounds keep their own length
export async function renderTrack(events: SoundEvent[], seconds: number, { sampleRate = 48000, shift = 0, speed = 1 } = {}): Promise<AudioBuffer> {
  const len = Math.max(1, Math.ceil(seconds * sampleRate)); const c = new OfflineAudioContext(2, len, sampleRate), out = bus(c);
  // no room-tone bed under the track (it read as hiss under a voice-over): the room is only the bus's short reverb
  for (const e of events) { const t = Math.max(0, (e.t / (speed || 1) + shift) / 1000); if (t < seconds) voice(c, out, t, e.theme, e.role, atSpeed(e.args, speed), e.pick); }
  return c.startRendering();
}
// 16-bit PCM WAV, stereo (mono buffers are written to both channels)
export function wav(b: AudioBuffer): Uint8Array {
  const L = b.getChannelData(0), Rt = b.numberOfChannels > 1 ? b.getChannelData(1) : L, n = L.length, sr = b.sampleRate, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); str(8, "WAVE"); str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 4, true);
  const q = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, q(L[i]), true); v.setInt16(46 + i * 4, q(Rt[i]), true); }
  return new Uint8Array(buf);
}
