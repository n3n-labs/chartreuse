// Site-wide look: a theme (src/themes/<name>.css), a tone (data-tone), a paper (data-paper) and a pattern (data-pattern),
// all independent and remembered per viewer. A theme's CSS goes in one <style id="cr-theme"> after the site's stylesheet;
// the tone, paper and pattern are attributes on <html> that every theme file and papers.css read.
import { useEffect, useState } from "react";
import "../themes/papers.css";
import { PAPERS, PATTERNS, toneDefaultPaper, type Tone, type Pattern } from "./themegen";

const RAW = import.meta.glob<string>("/src/themes/*.css", { query: "?raw", import: "default", eager: true });
const ORDER = ["iroshizuku", "newsprint", "mono", "neon", "sorbet", "blueprint"];
export const PRESET_CSS: Record<string, string> = Object.fromEntries(Object.entries(RAW).map(([p, css]) => [p.split("/").pop()!.replace(/\.css$/, ""), css]).filter(([n]) => n !== "papers"));
export const PRESETS = Object.keys(PRESET_CSS).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
export const DEFAULT_PRESET = "iroshizuku";
export const blurbOf = (name: string) => (PRESET_CSS[name]?.match(/chartreuse theme: [\w-]+ · ([^*]+?)\s*\*\//) || [])[1] ?? "";
export const TONE_INFO: Record<Tone, string> = { soft: "Lighter pastel fills; lines and small dots in a deeper shade of the same ink.", bold: "Deeper, saturated inks, every one at least 3:1 on the card." };

export type Look = { preset: string; tone: Tone; paper: string; pattern: Pattern };
const get = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const tone0: Tone = get("cr.tone") === "bold" ? "bold" : "soft";
let look: Look = {
  preset: PRESET_CSS[get("cr.preset")] ? get("cr.preset") : DEFAULT_PRESET,
  tone: tone0,
  paper: get("cr.paper") === "own" ? "" : PAPERS.some((p) => p.name === get("cr.paper")) ? get("cr.paper") : toneDefaultPaper(tone0), // "": the theme's own paper
  pattern: (PATTERNS as readonly string[]).includes(get("cr.pattern")) ? (get("cr.pattern") as Pattern) : "none",
};
const subs = new Set<(l: Look) => void>();
let version = 0; const vsubs = new Set<(v: number) => void>();
const bump = () => { version++; vsubs.forEach((f) => f(version)); };

/** Put this theme CSS on the page (null: back to the site's own Iroshizuku tokens). */
export function applyCss(css: string | null) {
  if (typeof document === "undefined") return;
  let el = document.getElementById("cr-theme") as HTMLStyleElement | null;
  if (!css) el?.remove();
  else { if (!el) { el = document.createElement("style"); el.id = "cr-theme"; } el.textContent = css; document.head.appendChild(el); }
  bump();
}
function applyAttrs() {
  if (typeof document === "undefined") return;
  const d = document.documentElement.dataset;
  d.tone = look.tone; d.pattern = look.pattern;
  if (look.paper) d.paper = look.paper; else delete d.paper;
}
export const getLook = () => look;
export const presetCss = (name: string) => (name === DEFAULT_PRESET ? null : PRESET_CSS[name]);
/** Change any part of the look, remember it and apply it. Choosing a tone also picks that tone's first paper. */
export function setLook(p: Partial<Look>) {
  const next = { ...look, ...p };
  if (p.tone && p.tone !== look.tone && !p.paper) next.paper = toneDefaultPaper(p.tone);
  const presetChanged = next.preset !== look.preset;
  look = next;
  put("cr.preset", look.preset); put("cr.tone", look.tone); put("cr.paper", look.paper || "own"); put("cr.pattern", look.pattern);
  applyAttrs();
  if (presetChanged) applyCss(presetCss(look.preset)); else bump();
  subs.forEach((f) => f(look));
}
export function useLook(): [Look, (p: Partial<Look>) => void] {
  const [l, setL] = useState(look);
  useEffect(() => { subs.add(setL); return () => { subs.delete(setL); }; }, []);
  return [l, setLook];
}
/** Changes whenever colours on the page change: key canvas charts on it so they redraw. */
export function useThemeVersion() {
  const [v, setV] = useState(version);
  useEffect(() => { vsubs.add(setV); return () => { vsubs.delete(setV); }; }, []);
  return v;
}
/** A preset's six fills for a tone and mode, read from its file (for swatches). */
export function inksOf(name: string, tone: Tone, mode: "dark" | "light"): string[] {
  const css = PRESET_CSS[name] || "", own = (css.match(/--tone:\s*(\w+)/) || [])[1] === "bold" ? "bold" : "soft";
  const pick = (re: RegExp) => css.match(re)?.[1] ?? "";
  const base = mode === "dark" ? pick(/(?:^|\n)\s*:root\s*\{([^}]*)\}/) : pick(/(?:^|\n):root\[data-theme="light"\]\s*\{([^}]*)\}/);
  const other = tone === own ? "" : mode === "dark" ? pick(new RegExp(`(?:^|\\n):root\\[data-tone="${tone}"\\]\\s*\\{([^}]*)\\}`)) : pick(new RegExp(`(?:^|\\n):root\\[data-tone="${tone}"\\]\\[data-theme="light"\\]\\s*\\{([^}]*)\\}`));
  return [1, 2, 3, 4, 5, 6].map((i) => (other + base).match(new RegExp(`--c${i}:\\s*([^;]+);`))?.[1].trim() ?? "transparent");
}
/** Is the page in dark mode right now (data-theme, else the system setting)? */
export function useDark() {
  const read = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : !matchMedia("(prefers-color-scheme: light)").matches; };
  const [d, setD] = useState(read);
  useEffect(() => { const mo = new MutationObserver(() => setD(read())); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = matchMedia("(prefers-color-scheme: light)"), on = () => setD(read()); mq.addEventListener("change", on);
    return () => { mo.disconnect(); mq.removeEventListener("change", on); }; }, []);
  return d;
}

// a link can carry a look: ?theme=neon&tone=bold&paper=cream&pattern=graph (applied, and remembered)
if (typeof location !== "undefined") {
  const q = new URLSearchParams(location.search), o: Partial<Look> = {};
  if (PRESET_CSS[q.get("theme") || ""]) o.preset = q.get("theme")!;
  if (q.get("tone") === "soft" || q.get("tone") === "bold") o.tone = q.get("tone") as Tone;
  if (q.has("paper") && (q.get("paper") === "own" || PAPERS.some((p) => p.name === q.get("paper")))) o.paper = q.get("paper") === "own" ? "" : q.get("paper")!;
  if ((PATTERNS as readonly string[]).includes(q.get("pattern") || "")) o.pattern = q.get("pattern") as Pattern;
  if (Object.keys(o).length) look = { ...look, ...(o.tone && !("paper" in o) ? { paper: toneDefaultPaper(o.tone) } : {}), ...o };
}
applyAttrs();
if (look.preset !== DEFAULT_PRESET) applyCss(presetCss(look.preset));
