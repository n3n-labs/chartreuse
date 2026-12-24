import type { ChartMeta, Sound } from "./types";
import { onSound, withPicks } from "./sound";
import type { Role } from "./soundsynth";

// One chart's sound: the house rule on top of the page-wide one (src/lib/sound.ts: steps silent, at most about 3 sounds a second).
//   - sounds while the chart draws itself again (Neha, 11 Dec: "all the charts used to have a sound when they were rendering"),
//     within the page-wide limit of about 3 a second
//   - silent inside a Play step or a slider step, except a reveal or done the step itself means (bar-race's crossing year);
//     reaching the last step settles once
//   - silent while a pointer drags, scrubs or brushes on a dense chart (many marks, or a canvas); the grab itself still sounds
//   - on its own (nobody pointing at or pressing in the card) a chart makes at most AUTO_MAX sounds in all, so looping and
//     continuously animated charts don't keep chiming; sounds within a moment of the reader's own hover, click or key always play
//     (Neha, 11 Dec: "the sound should only play a few times, or when the user is interacting with it")
//   - its own mute, remembered per chart (isMuted / setMuted below; the site's MuteButton, mount's cardSoundControl)
//   - meta.soundPicks: the chart's own voice for a single moment (e.g. data-weave's done is "paper-roll")
const ROLE_OF: Record<string, Role> = { appear: "appear", whoosh: "appear", highlight: "highlight", pop: "highlight", step: "step", tick: "step", land: "land", plink: "land",
  tap: "tap", roll: "roll", reveal: "reveal", done: "done", chime: "done", play: "play", speak: "speak" };
const MOMENT = new Set<Role>(["reveal", "done"]);
export const recording = () => typeof window !== "undefined" && Array.isArray((window as unknown as { __crSoundLog?: unknown }).__crSoundLog);
const DRAW_MAX = 2500, DENSE = 150, AUTO_MAX = 4, INTERACT_MS = 900;

// ---- per-chart mute (by chart id, remembered in localStorage) ----
const muteKey = (id: string) => `cr.mute.${id}`;
const muted = new Map<string, boolean>(), muteListeners = new Set<(id: string, on: boolean) => void>();
export function isMuted(id: string): boolean {
  if (!muted.has(id)) { let v = false; try { v = localStorage.getItem(muteKey(id)) === "1"; } catch { /* private window */ } muted.set(id, v); }
  return muted.get(id)!;
}
export function setMuted(id: string, v: boolean) {
  muted.set(id, v); try { if (v) localStorage.setItem(muteKey(id), "1"); else localStorage.removeItem(muteKey(id)); } catch {}
  muteListeners.forEach((f) => f(id, v));
}
export const onMute = (f: (id: string, on: boolean) => void) => { muteListeners.add(f); return () => { muteListeners.delete(f); }; };

export type CardSound = { sound: Sound; step: (steps: number, f: (i: number) => void) => (i: number) => void; entered(): void; settled(): void; stop(): void };

export function cardSound(base: Sound, viz: HTMLElement, meta: ChartMeta, reduced: boolean): CardSound {
  let lastMoment = -1e9, lastTouch = -1e9, auto = 0, stepping = false, dragging = false, dense = false, dead = false, timer = 0;
  const endDraw = () => { clearTimeout(timer); };
  if (reduced) timer = window.setTimeout(endDraw, 300); // reduced motion: no entry motion to wait for
  const ok = (role: Role) => {
    if (dead || isMuted(meta.id)) return false;
    if (role === "speak") return true; // reading aloud is not a sound effect
    // a rendered video (chartreuse render records every sound into window.__crSoundLog): nobody hovers, clicks or steps, so the
    // steps, the closing moment and every auto sound play, only paced by the page's ~3 a second. The site keeps the rules below.
    if (recording()) return true;
    if (role === "step") return false;
    if (role === "done" && !meta.soundPicks?.done) return false; // no closing "done" (Neha, 11 Dec: "Done is not good"), unless it is the chart's own motion sound
    if (stepping) { // notes or a pluck per step are a step's sound too; a moment the step means plays, at most every 2.5 s
      if (!MOMENT.has(role) || performance.now() - lastMoment < 2500) return false; lastMoment = performance.now(); return true; }
    if (dragging && dense) return false;
    if (performance.now() - lastTouch > INTERACT_MS && !(meta.physics?.length && (role === "land" || role === "roll")) && ++auto > AUTO_MAX) return false; // physics: every impact is its falling sound // on its own: only a few sounds in all
    return true;
  };
  const picks = meta.soundPicks;
  const sound = Object.create(base) as Sound;
  for (const k of Object.keys(ROLE_OF)) {
    const role = ROLE_OF[k], f = (base as any)[k] as (...a: unknown[]) => void;
    Object.defineProperty(sound, k, { value: (...a: unknown[]) => { if (ok(role)) { if (picks) withPicks(picks, () => f.apply(base, a)); else f.apply(base, a); } } });
  }
  // pointer drags anywhere in the card (the drawing, its sliders): dense charts go quiet until the pointer lifts
  const root = (viz.closest(".cr-card, .cr-frame") as HTMLElement | null) ?? viz.parentElement ?? viz;
  let x0 = 0, y0 = 0, down = false;
  const touch = () => { lastTouch = performance.now(); };
  root.addEventListener("pointermove", touch, true); root.addEventListener("click", touch, true); root.addEventListener("keydown", touch, true);
  const pd = (e: PointerEvent) => { touch(); down = true; x0 = e.clientX; y0 = e.clientY; };
  const token = {}; (viz as any).__crGate = token; // a newer chart in the same place (a replay) retires this one's listeners
  const pm = (e: PointerEvent) => { if ((viz as any).__crGate !== token || !viz.isConnected) return stop(); if (!down || dragging || Math.hypot(e.clientX - x0, e.clientY - y0) < 4) return; dragging = true;
    dense = !!viz.querySelector("canvas") || viz.querySelectorAll("circle, rect, path, line, polygon, ellipse").length > DENSE; };
  const pu = () => { down = false; dragging = false; };
  root.addEventListener("pointerdown", pd, true); addEventListener("pointermove", pm, true); addEventListener("pointerup", pu, true); addEventListener("pointercancel", pu, true);
  let last = -1;
  function stop() { dead = true; clearTimeout(timer); root.removeEventListener("pointerdown", pd, true); root.removeEventListener("pointermove", touch, true); root.removeEventListener("click", touch, true); root.removeEventListener("keydown", touch, true); removeEventListener("pointermove", pm, true); removeEventListener("pointerup", pu, true); removeEventListener("pointercancel", pu, true); }
  return {
    sound,
    // a Play or slider step: what it sounds is dropped (steps are silent); the last step settles once
    step: (steps, f) => (i) => { stepping = true; try { f(i); } finally { stepping = false; }
      if (i === steps - 1 && steps > 1 && last !== i) sound.done(); last = i; },
    entered() { if (!reduced) { clearTimeout(timer); timer = window.setTimeout(endDraw, DRAW_MAX); } },
    settled() { endDraw(); },
    stop,
  };
}

// mount's mute (the site's cards use src/components/MuteButton.tsx, same look): a small speaker button with its own style,
// shown only while the page's sound is on. Put it anywhere; it needs only the chart's id and name.
const STYLE = `.cr-snd{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;border-radius:999px;border:1px solid var(--line,#8884);background:transparent;color:var(--muted,#888);cursor:pointer}
.cr-snd:hover,.cr-snd[aria-pressed=true]{color:var(--fg,#000)}.cr-snd svg{width:16px;height:16px}.cr-snd[hidden]{display:none}`;
export const MUTE_ICON = { on: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>', off: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 5 6m0-6-5 6"/>' };
export const muteStyle = () => { if (typeof document !== "undefined" && !document.getElementById("cr-snd-style")) { const s = document.createElement("style"); s.id = "cr-snd-style"; s.textContent = STYLE; document.head.appendChild(s); } };
export const muteLabel = (m: boolean, name: string) => (m ? `Unmute ${name}` : `Mute ${name}`);
export function cardSoundControl(id: string, name: string, base: Sound): { el: HTMLButtonElement; stop: () => void } {
  muteStyle();
  const b = document.createElement("button"); b.type = "button"; b.className = "cr-snd";
  const paint = () => { const m = isMuted(id); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m ? MUTE_ICON.off : MUTE_ICON.on}</svg>`;
    b.setAttribute("aria-pressed", String(m)); b.setAttribute("aria-label", muteLabel(m, name)); b.title = muteLabel(m, name); };
  b.onclick = () => setMuted(id, !isMuted(id));
  b.hidden = !base.on; paint();
  const a = onSound((on) => { b.hidden = !on; }), z = onMute((i) => { if (i === id) paint(); });
  return { el: b, stop: () => { a(); z(); } };
}
