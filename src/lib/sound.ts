import type { Sound } from "./types";
import { LEGACY, Rate, atSpeed, setMotionPick, getMotionPick, type MotionPick, setChordPick, getChordPick, type ChordPick, Throttle, bus, clamp01, levelGain, resolveTheme, voice, type Role, type SoundTheme, type Where } from "./soundsynth";

// Synthesised in the browser (Web Audio): no files. Off until the viewer turns it on (browsers block sound before a tap).
// Charts call roles (appear, highlight, step, land, reveal, done, tap, roll) or the old names (whoosh, pop, tick, plink, chime), which
// map onto them. The set that plays follows the page's look at play time (src/lib/soundsynth.ts: quiet, the default, and bold).
// `chartreuse render` puts an array at window.__crSoundLog: every sound that would play is recorded there with its
// clock time, even with sound off, and synthesised into the video's sound track afterwards.
let ctx: AudioContext | null = null, out: AudioNode | null = null, master: GainNode | null = null;
const listeners = new Set<(on: boolean) => void>();
const state = { on: false };
try { state.on = localStorage.getItem("cr.sound") === "1"; setMotionPick(localStorage.getItem("cr.motion")); } catch { /* private window */ }
/** the one motion sound (a, b or c; /sounds), remembered */
export function chooseMotionSound(p: MotionPick) { setMotionPick(p); try { localStorage.setItem("cr.motion", p); } catch {} }

function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); out = bus(ctx, master); } catch { return null; } }
  // level and volume (a Studio look sets window.__crSoundLevel and __crSoundVolume): ambient by default
  if (master) master.gain.value = levelGain(W().__crSoundLevel, W().__crSoundVolume);
  return ctx;
}
let cached: { at: number; theme: SoundTheme } | null = null;
export function soundTheme(): SoundTheme {
  if (typeof document === "undefined") return "quiet";
  const now = performance.now(); if (cached && now - cached.at < 400 && now >= cached.at) return cached.theme;
  const h = document.documentElement, cs = getComputedStyle(h);
  const theme = resolveTheme({ chartDefault: h.dataset.soundDefault, token: cs.getPropertyValue("--sound-theme"), themeName: h.dataset.themeName, tone: h.dataset.tone, toneToken: cs.getPropertyValue("--tone") });
  cached = { at: now, theme }; return theme;
}
const throttle = new Throttle();
// set by the Studio (and `chartreuse render`) from a look: how fast chart time runs, and a sound picked per role
const W = () => (typeof window !== "undefined" ? (window as any) : {});
// a chart's own voice for single moments (meta.soundPicks, set by its card while it plays: src/lib/soundgate.ts)
let picks: Partial<Record<Role, string>> | null = null;
export function withPicks(p: Partial<Record<Role, string>>, f: () => void) { const was = picks; picks = p; try { f(); } finally { picks = was; } }
const rate = new Rate();
// The sound rule (Neha, 2026-12-03): anything repetitive is annoying. Steps (a Play step, a slider notch, a count-in) are
// silent; sound is for single moments, and the page never plays more than about 3 a second (Rate in soundsynth.ts).
// Each chart adds its own rules on top (src/lib/soundgate.ts: quiet while it draws itself or while a pointer drags; its mute).
function emit(role: Role, args: unknown[] = []) {
  if (role === "step") return;
  const now = performance.now(), theme = soundTheme(), w = W(), speed = +w.__crSoundSpeed || 1;
  if (!throttle.allow(role, theme, now, args, speed) || !rate.allow(role, now, speed)) return;
  const pick: string | undefined = w.__crSoundPick?.[role] || picks?.[role] || undefined;
  const log = w.__crSoundLog;
  if (Array.isArray(log)) log.push(pick ? { t: now, role, theme, args, pick } : { t: now, role, theme, args });
  if (!state.on || role === "speak") return; const c = ac(); if (!c || !out) return;
  voice(c, out, c.currentTime + 0.005, theme, role, atSpeed(args, speed), pick);
}
// play one role in a given set, now, whether sound is on or not (the /design page's demo buttons: a press is a request)
export function previewPick(pick: string, role: Role, theme: SoundTheme) {
  const c = ac(); if (!c || !out) return; c.resume?.(); voice(c, out, c.currentTime + 0.01, theme, role, role === "land" ? [0.7, { x: 0.5 }] : [], pick);
}
/** hear a motion sound candidate over a sample 1.6 s motion (slow, fast, slow) */
export function previewMotion(p: MotionPick | "up" | "scatter" | "end" | `chord-${ChordPick}`, theme: SoundTheme = "quiet") {
  const c = ac(); if (!c || !out) return; c.resume?.(); const was = getMotionPick(); const cp = p.startsWith("chord-") ? (p.slice(6) as ChordPick) : null, wasC = getChordPick(); if (cp) setChordPick(cp); const kind = cp ? "chord" : p === "up" || p === "scatter" || p === "end" ? p : undefined; if (!kind) setMotionPick(p as MotionPick);
  const N = 48, loud = Array.from({ length: N }, (_, i) => Math.sin((Math.PI * i) / (N - 1))), bright = loud.map((_, i) => i / (N - 1));
  voice(c, out, c.currentTime + 0.02, theme, "appear", [{ dur: 1.6, loud, bright, kind }]); setMotionPick(was); setChordPick(wasC);
}
export function previewSound(role: Role, theme: SoundTheme, ...args: unknown[]) {
  const c = ac(); if (!c || !out) return; c.resume?.(); voice(c, out, c.currentTime + 0.01, theme, role, args);
}

export const sound: Sound = {
  get on() { return state.on; },
  set on(v: boolean) { state.on = v; if (v) ac()?.resume(); try { localStorage.setItem("cr.sound", v ? "1" : "0"); } catch {} listeners.forEach((f) => f(v)); },
  appear: (motion?: Where) => emit("appear", motion ? [motion] : []), // with a motion (kit.motionSound): lasts as long as it
  highlight: (i = 0) => emit("highlight", [i]),
  step: () => emit("step"),
  land: (intensity = 0.6, where?: Where) => emit("land", where ? [clamp01(intensity), where] : [clamp01(intensity)]),
  tap: (x?: number) => emit("tap", typeof x === "number" ? [{ x }] : []),
  roll: (amount: number, x?: number) => emit("roll", typeof x === "number" ? [clamp01(amount, 0), { x }] : [clamp01(amount, 0)]),
  reveal: () => emit("reveal"),
  done: () => emit("done"),
  // the old names
  whoosh: () => emit(LEGACY.whoosh),
  pop: (i = 0) => emit(LEGACY.pop, [i]),
  tick: () => emit(LEGACY.tick),
  plink: (v = 0.6) => emit(LEGACY.plink, [clamp01(v)]),
  chime: () => emit(LEGACY.chime),
  play: (values: number[]) => emit("play", [Array.isArray(values) ? values.slice(0, 64) : []]),
  speak: (text: string) => { emit("speak", [text]); try { const u = new SpeechSynthesisUtterance(text); u.rate = 1.02; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} },
};
export const onSound = (f: (on: boolean) => void) => { listeners.add(f); return () => listeners.delete(f); };

// Browsers keep a page silent until its first click, tap or key press, even with Sound on from a past visit (Neha, 11 Dec:
// "whenever I open the browser, the sound doesn't play"). soundLocked() says so; the first press anywhere unlocks the audio
// and tells onUnlock listeners (the cards in view replay their entry, so its sound plays with its motion).
const unlockers = new Set<() => void>();
let unlocked = typeof navigator === "undefined" || !!(navigator as any).userActivation?.hasBeenActive;
export const soundLocked = () => state.on && !unlocked;
export const onUnlock = (f: () => void) => { unlockers.add(f); return () => { unlockers.delete(f); }; };
if (typeof window !== "undefined" && typeof addEventListener === "function" && !unlocked) {
  const go = () => { if (unlocked) return; unlocked = true; if (state.on) ac()?.resume();
    ["pointerdown", "keydown", "touchend"].forEach((e) => removeEventListener(e, go, true)); unlockers.forEach((f) => f()); unlockers.clear(); listeners.forEach((f) => f(state.on)); };
  ["pointerdown", "keydown", "touchend"].forEach((e) => addEventListener(e, go, true));
}
