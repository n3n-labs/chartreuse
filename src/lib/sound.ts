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
  // level and volume (a Studio look sets window.__crSoundLevel and __crSoundVolume): normal by default. At ambient (-12 dB)
  // the sounds peak around -30 to -42 dBFS, which phone and laptop speakers don't carry; the bus's soft clipper still keeps
  // stacked voices from clipping.
  // Neha, 15 Dec ("is the sound too low? I can't hear it well"): laptops get the normal level too. The quiet set already
  // plays an octave lower and 2 dB down, and at ambient on top of that its glass sat near -40 dBFS on laptop speakers.
  if (master) master.gain.value = levelGain(W().__crSoundLevel ?? "normal", W().__crSoundVolume);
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
  if (role === "step" && !Array.isArray(W().__crSoundLog)) return; // steps sound only in a rendered video (soundgate.ts recording)
  const now = performance.now(), theme = soundTheme(), w = W(), speed = +w.__crSoundSpeed || 1;
  if (!throttle.allow(role, theme, now, args, speed) || !rate.allow(role, now, speed)) return;
  const pick: string | undefined = w.__crSoundPick?.[role] || picks?.[role] || undefined;
  const log = w.__crSoundLog;
  if (Array.isArray(log)) log.push(pick ? { t: now, role, theme, args, pick } : { t: now, role, theme, args });
  if (!state.on || role === "speak") return; const c = ac(); if (!c || !out) return; if (c.state !== "running") c.resume?.().catch(() => {});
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
  set on(v: boolean) { state.on = v; if (v) wakeSound(); try { localStorage.setItem("cr.sound", v ? "1" : "0"); } catch {} listeners.forEach((f) => f(v)); },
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
// "whenever I open the browser, the sound doesn't play"). soundLocked() says so; a press unlocks the audio and tells onUnlock
// listeners (the cards in view replay their entry, so its sound plays with its motion).
// iPhone. Four things kept it silent, each handled here:
//  1. the unlock ran once, on pointerdown, which iOS doesn't count as a gesture for audio, then stopped listening. Now every
//     pointerup, touchend, click and key press tries again until the audio is actually running.
//  2. with Sound on from a past visit the context was made outside a gesture and nothing resumed it later (emit never did).
//  3. older iOS only unlocks on a sound started inside the gesture: a one-sample silent buffer is played there.
//  4. the ringer (silent) switch mutes Web Audio by default. Once the viewer has turned Sound on, the page asks for the playback
//     channel (navigator.audioSession, Safari 17+), so the switch doesn't swallow the sound she asked for.
// Backgrounding the tab leaves the context suspended or "interrupted": it resumes on return and on the next press.
const unlockers = new Set<() => void>();
let unlocked = typeof navigator === "undefined" || !!(navigator as any).userActivation?.hasBeenActive, tried = false;
const running = () => !!ctx && ctx.state === "running";
export const soundLocked = () => state.on && !(unlocked && (!ctx || running()));
/** sound is on and a press already tried to start it, yet the audio still isn't running: the page shows a "tap to hear" button */
export const soundStuck = () => state.on && tried && !!ctx && !running();
export const onUnlock = (f: () => void) => { unlockers.add(f); return () => { unlockers.delete(f); }; };
const tell = () => listeners.forEach((f) => f(state.on));
let watched: AudioContext | null = null;
/** start the audio from inside a press (also the "tap to hear" button); safe to call any time */
export function wakeSound() {
  if (!state.on) return;
  try { const s = (navigator as any).audioSession; if (s && s.type !== "playback") s.type = "playback"; } catch { /* not Safari 17+ */ }
  const c = ac(); if (!c) return;
  if (watched !== c) { watched = c; c.addEventListener?.("statechange", () => { if (running() && !unlocked) markUnlocked(); tell(); }); }
  if (!running()) {
    try { const b = c.createBuffer(1, 1, 22050), src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(0); } catch { /* fine */ }
    tried = true; const p = c.resume?.(); const after = () => { if (running()) markUnlocked(); tell(); };
    if (p && typeof p.then === "function") p.then(after, after); else after();
    setTimeout(after, 700); // iOS can leave resume() pending outside a real gesture: check again so the nudge can show
  } else if (!unlocked) markUnlocked();
}
function markUnlocked() { if (unlocked && !unlockers.size) return; unlocked = true; unlockers.forEach((f) => f()); unlockers.clear(); tell(); }
if (typeof window !== "undefined" && typeof addEventListener === "function") {
  const press = (e: Event) => { if (!state.on) { unlocked = true; return; } if (running() && unlocked) return; if ((e as PointerEvent).isPrimary === false) return; wakeSound(); };
  ["pointerup", "touchend", "click", "keydown"].forEach((e) => addEventListener(e, press, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && state.on && ctx && !running()) ctx.resume?.().then(tell, tell); });
}
