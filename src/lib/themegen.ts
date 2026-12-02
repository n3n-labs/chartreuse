// Chartreuse theme generator and checker. Pure TypeScript, no dependencies, deterministic; runs in the browser and in Node.
// The CLI uses the same code as cli/themegen.mjs, emitted from this file by scripts/themes.ts (types stripped).
//
//   makeTheme({ brand: ["#hex", ...1-3], name, fonts? }) -> { dark, light, css, report }
//   checkTheme({ dark, light }) -> report of every check, in both modes
//
// Colour method (after the dataviz colour formula): distance is Euclidean OKLab x100 (ΔE); colour-vision deficiency is
// simulated with Machado, Oliveira & Fernandes (2009) at severity 1.0 (protan and deutan are checked; tritan is available
// but not gated, Neha 2026-12-02). A theme passes when, in dark and light: adjacent series inks are ΔE >= 8 under each (6-8 would need a secondary encoding, so it
// counts as a fail here) and ΔE >= 15 under normal vision; every ink is >= 3:1 against the surface; text tokens are
// >= 4.5:1 against every background they sit on. Keep this file to erasable TypeScript (no enums, no namespaces).

export type Mode = "dark" | "light";
export const COLOR_TOKENS = ["paper", "surface", "raise", "fg", "fg-2", "muted", "grid", "line", "rest", "hl", "c1", "c2", "c3", "c4", "c5", "c6", "fail", "brand", "brand-ink", "brand-2"] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];
export type Tokens = Record<ColorToken, string> & { grain: string; "f-display": string; "f-body": string; "f-mono": string; r: string };
export type Fonts = { display?: string; body?: string; mono?: string };
export type ThemeOptions = {
  brand: string[];               // 1-3 brand colours, "#rrggbb"; the first seeds the neutrals and the site chrome
  name: string;
  fonts?: Fonts;                 // Google Fonts family names; display falls back to body
  neutral?: { hue?: number; chroma?: number; darkShift?: number; lightShift?: number }; // tint of paper, surface, text
  inkChroma?: number;            // target OKLCH chroma of the inks that fill the brand's gaps (default 0.15)
  radius?: number;               // corner radius in px (default 18)
};
export type Check = { mode: Mode; id: string; label: string; value: number; need: number; level: "pass" | "warn" | "fail"; detail: string };
export type Report = { ok: boolean; checks: Check[]; worst: Record<Mode, { cvd: number; normal: number; inkContrast: number; text: number }> };
export type Theme = { name: string; dark: Tokens; light: Tokens; css: string; report: Report; imports: string[] };

export const LIMITS = { cvd: 8, normal: 15, ink: 3, text: 4.5 } as const;
const INKS = ["c1", "c2", "c3", "c4", "c5", "c6"] as const;

// ---------- colour conversions ----------
type V3 = [number, number, number];
export function parseHex(h: string): V3 {
  let s = String(h).trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(s)) throw new Error(`Not a hex colour: "${h}" (use #rrggbb)`);
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as V3;
}
export const isHex = (h: string) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(h).trim());
const s2l = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const l2s = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const toLin = (h: string) => parseHex(h).map(s2l) as V3;
const hx = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0");
const linToHex = (l: V3) => "#" + l.map((c) => hx(l2s(Math.max(0, Math.min(1, c))))).join("");

export function linToOklab([r, g, b]: V3): V3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function oklabToLin([L, a, b]: V3): V3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const oklab = (h: string) => linToOklab(toLin(h));
export function oklch(h: string): V3 { const [L, a, b] = oklab(h); return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360]; }
const lchToLin = (L: number, C: number, H: number) => oklabToLin([L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)]);
const inGamut = (l: V3) => l.every((c) => c >= -2e-4 && c <= 1 + 2e-4);
/** OKLCH to hex; chroma is reduced (hue and lightness kept) until the colour fits sRGB. */
export function fromOklch(L: number, C: number, H: number): string {
  L = Math.max(0, Math.min(1, L));
  if (inGamut(lchToLin(L, C, H))) return linToHex(lchToLin(L, C, H));
  let lo = 0, hi = C;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut(lchToLin(L, mid, H))) lo = mid; else hi = mid; }
  return linToHex(lchToLin(L, lo, H));
}

// ---------- contrast and colour-vision simulation ----------
const lum = (h: string) => { const [r, g, b] = toLin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG 2 contrast ratio, 1-21. */
export function contrast(a: string, b: string) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
export type Cvd = "protan" | "deutan" | "tritan";
/** The deficiencies the checks gate on. Tritan (blue-yellow, rare) is simulated but not checked (Neha, 2026-12-02). */
export const CVDS: Cvd[] = ["protan", "deutan"];
const MACHADO: Record<Cvd, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const simLin = (l: V3, k: Cvd): V3 => MACHADO[k].map((row) => Math.max(0, Math.min(1, row[0] * l[0] + row[1] * l[1] + row[2] * l[2]))) as V3;
/** The colour as a reader with this deficiency sees it (hex). */
export const simulate = (h: string, k: Cvd) => linToHex(simLin(toLin(h), k));
const d3v = (a: V3, b: V3) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** ΔE: Euclidean OKLab distance x100, under normal vision or a simulated deficiency. */
export function deltaE(a: string, b: string, k?: Cvd) { const la = toLin(a), lb = toLin(b); return d3v(linToOklab(k ? simLin(la, k) : la), linToOklab(k ? simLin(lb, k) : lb)); }

// a colour with everything the ink search needs, computed once
type Swatch = { hex: string; lab: V3; sim: Record<"protan" | "deutan", V3> };
const swatch = (hex: string): Swatch => { const l = toLin(hex); return { hex, lab: linToOklab(l), sim: { protan: linToOklab(simLin(l, "protan")), deutan: linToOklab(simLin(l, "deutan")) } }; };
const cvdMin = (a: Swatch, b: Swatch) => Math.min(d3v(a.sim.protan, b.sim.protan), d3v(a.sim.deutan, b.sim.deutan));

// ---------- checks ----------
const r2 = (v: number) => Math.round(v * 100) / 100;
/** Every check for one mode's tokens. */
export function checkMode(t: Tokens, mode: Mode): Check[] {
  const out: Check[] = [];
  const add = (id: string, label: string, value: number, need: number, detail: string) => out.push({ mode, id, label, value: r2(value), need, level: value >= need ? "pass" : "fail", detail });
  const inks = INKS.map((k) => t[k]);
  for (const k of CVDS) {
    let worst = Infinity, pair = "";
    for (let i = 0; i < 5; i++) { const d = deltaE(inks[i], inks[i + 1], k); if (d < worst) { worst = d; pair = `c${i + 1}-c${i + 2}`; } }
    add(`cvd-${k}`, `Neighbouring inks apart (${k})`, worst, LIMITS.cvd, `closest ${pair}`);
  }
  let nw = Infinity, np = "";
  for (let i = 0; i < 5; i++) { const d = deltaE(inks[i], inks[i + 1]); if (d < nw) { nw = d; np = `c${i + 1}-c${i + 2}`; } }
  add("normal", "Neighbouring inks apart (normal vision)", nw, LIMITS.normal, `closest ${np}`);
  let iw = Infinity, ip = "";
  inks.forEach((c, i) => { const v = contrast(c, t.surface); if (v < iw) { iw = v; ip = `c${i + 1}`; } });
  add("ink-contrast", "Inks against the surface", iw, LIMITS.ink, `lowest ${ip}`);
  const bgs = ["paper", "surface", "raise", "hl"] as const;
  let tw = Infinity, tp = "";
  for (const fg of ["fg", "fg-2", "muted"] as const) for (const bg of bgs) { const v = contrast(t[fg], t[bg]); if (v < tw) { tw = v; tp = `${fg} on ${bg}`; } }
  add("text-contrast", "Text against backgrounds", tw, LIMITS.text, `lowest ${tp}`);
  const bl = Math.min(contrast(t.brand, t.paper), contrast(t.brand, t.surface));
  add("brand-contrast", "Brand links against the page", bl, LIMITS.text, "brand on paper and surface");
  add("brand-ink", "Text on brand buttons", contrast(t["brand-ink"], t.brand), LIMITS.text, "brand-ink on brand");
  add("fail-contrast", "Error text against the surface", contrast(t.fail, t.surface), LIMITS.text, "fail on surface");
  return out;
}
/** Check both modes. `lenient` lists check ids reported as warnings instead of failures (only for a legacy preset). */
export function checkTheme(th: { dark: Tokens; light: Tokens }, lenient: string[] = []): Report {
  const checks = [...checkMode(th.dark, "dark"), ...checkMode(th.light, "light")].map((c) => (c.level === "fail" && lenient.some((l) => c.id === l || c.id.startsWith(l + "-")) ? { ...c, level: "warn" as const } : c));
  const w = (m: Mode, ids: (s: string) => boolean) => Math.min(...checks.filter((c) => c.mode === m && ids(c.id)).map((c) => c.value));
  const worst = Object.fromEntries((["dark", "light"] as Mode[]).map((m) => [m, { cvd: w(m, (s) => s.startsWith("cvd-")), normal: w(m, (s) => s === "normal"), inkContrast: w(m, (s) => s === "ink-contrast"), text: w(m, (s) => /text|brand|fail/.test(s)) }])) as Report["worst"];
  return { ok: checks.every((c) => c.level !== "fail"), checks, worst };
}
/** Plain-text report, one line per check, for the CLI and the site. */
export function formatReport(r: Report): string {
  const mark = { pass: "pass", warn: "WARN", fail: "FAIL" };
  const lines = r.checks.map((c) => `${mark[c.level].padEnd(4)}  ${c.mode.padEnd(5)}  ${c.label.padEnd(40)} ${String(c.value).padStart(6)} (needs ${c.need})  ${c.detail}`);
  const fails = r.checks.filter((c) => c.level === "fail").length, warns = r.checks.filter((c) => c.level === "warn").length;
  lines.push(fails ? `${fails} check${fails > 1 ? "s" : ""} failed.` : `All ${r.checks.length} checks pass${warns ? ` (${warns} warning${warns > 1 ? "s" : ""})` : ""}.`);
  return lines.join("\n");
}

// ---------- generation ----------
const NEUTRAL: Record<Mode, Record<"paper" | "surface" | "raise" | "grid" | "line" | "rest" | "hl" | "fg" | "fg-2" | "muted", number>> = {
  dark: { paper: 0.205, surface: 0.228, raise: 0.258, grid: 0.268, line: 0.305, rest: 0.405, hl: 0.252, fg: 0.935, "fg-2": 0.835, muted: 0.7 },
  light: { paper: 0.965, surface: 0.982, raise: 0.993, grid: 0.902, line: 0.862, rest: 0.855, hl: 0.935, fg: 0.225, "fg-2": 0.405, muted: 0.535 },
};
// series lightness the search may use, per mode (all ≥ 3:1 is enforced separately against the real surface)
const L_GRID: Record<Mode, number[]> = { dark: range(0.58, 0.82, 0.02), light: range(0.42, 0.68, 0.02) };
function range(a: number, b: number, s: number) { const o: number[] = []; for (let v = a; v <= b + 1e-9; v += s) o.push(Math.round(v * 1000) / 1000); return o; }
const MARGIN = 0.6; // keep generated values a little clear of each limit, so rounding to hex can't fail them

/** Move L away from the background(s) until contrast reaches `need`, keeping hue and chroma. */
function snapContrast(L: number, C: number, H: number, bgs: string[], need: number, dir: 1 | -1): string {
  let hex = fromOklch(L, C, H);
  for (let i = 0; i < 200 && Math.min(...bgs.map((b) => contrast(hex, b))) < need; i++) { L += dir * 0.005; hex = fromOklch(L, C, H); }
  return hex;
}

function neutrals(mode: Mode, hue: number, chroma: number, shift: number) {
  const n = NEUTRAL[mode], o: Record<string, string> = {};
  for (const k of ["paper", "surface", "raise", "grid", "line", "rest", "hl"] as const) o[k] = fromOklch(n[k] + shift, chroma, hue);
  const bgs = [o.paper, o.surface, o.raise, o.hl], dir = mode === "dark" ? 1 : -1;
  o.fg = snapContrast(n.fg, chroma * 0.8, hue, bgs, 12, dir);
  o["fg-2"] = snapContrast(n["fg-2"], chroma, hue, bgs, 7, dir);
  o.muted = snapContrast(n.muted + (mode === "dark" ? shift / 2 : 0), chroma * 1.3, hue, bgs, LIMITS.text + 0.15, dir);
  return o;
}

type Slot = { seed?: string };
type Pick = { hex: string; sw: Swatch };
/** Choose six inks for both modes at once: same hue per slot, lightness per mode. Brand seeds keep their place (c1, c2,
 *  c3) and move as little as the checks allow; the other slots take the hues farthest from those already chosen. */
function chooseInks(seeds: string[], surfaces: Record<Mode, string>, inkChroma: number) {
  const slots: Slot[] = [...seeds.map((s) => ({ seed: s })), ...Array(6 - seeds.length).fill({})].slice(0, 6);
  const chosen: Record<Mode, Pick[]> = { dark: [], light: [] };
  const cache = new Map<string, Swatch>();
  const sw = (hex: string) => { let s = cache.get(hex); if (!s) { s = swatch(hex); cache.set(hex, s); } return s; };
  const hues = range(0, 355, 5);
  for (const slot of slots) {
    const seedLch = slot.seed ? oklch(slot.seed) : null;
    const seedSw = slot.seed ? sw(slot.seed) : null;
    const hueSet = seedLch ? (seedLch[1] < 0.03 ? hues : [0, -4, 4, -8, 8, -12, 12, -18, 18, -25, 25].map((d) => (seedLch[2] + d + 360) % 360)) : hues;
    const C = seedLch ? Math.min(0.33, Math.max(0.1, seedLch[1])) : inkChroma;
    let best: { score: number; picks: Record<Mode, Pick> } | null = null;
    for (const H of hueSet) {
      const per: Partial<Record<Mode, { score: number; ok: boolean; pick: Pick }>> = {};
      for (const mode of ["dark", "light"] as Mode[]) {
        const prev = chosen[mode];
        let top: { score: number; ok: boolean; pick: Pick } | null = null;
        for (const L of seedLch ? [seedLch[0], ...L_GRID[mode]] : L_GRID[mode]) { // a seed first tries its own lightness
          const hex = fromOklch(L, C, H), s = sw(hex);
          if (contrast(hex, surfaces[mode]) < LIMITS.ink + 0.05) continue;
          const last = prev[prev.length - 1];
          const adjC = last ? cvdMin(s, last.sw) : 99, adjN = last ? d3v(s.lab, last.sw.lab) : 99;
          const all = prev.length ? Math.min(...prev.map((p) => d3v(s.lab, p.sw.lab))) : 99;
          const ok = adjC >= LIMITS.cvd + MARGIN && adjN >= LIMITS.normal + MARGIN && all >= 9;
          // seeds: stay close to the brand colour; free slots: be as different as possible from everything chosen,
          // preferring the middle of the lightness band (calmer than the extremes)
          const mid = mode === "dark" ? 0.68 : 0.55;
          const score = seedSw ? (ok ? 1000 : 0) - d3v(s.lab, seedSw.lab) + Math.min(adjC / LIMITS.cvd, adjN / LIMITS.normal) * (ok ? 0 : 10)
            : (ok ? 1000 : 0) + Math.min(adjC / LIMITS.cvd, adjN / LIMITS.normal, all / 12, 2.2) * 10 - Math.abs(L - mid) * 25;
          if (!top || score > top.score) top = { score, ok, pick: { hex, sw: s } };
        }
        if (top) per[mode] = top;
      }
      if (!per.dark || !per.light) continue;
      const score = per.dark.ok && per.light.ok ? 2000 + Math.min(per.dark.score, per.light.score) - 1000 : Math.min(per.dark.score, per.light.score) - (per.dark.ok || per.light.ok ? 0 : 1000);
      if (!best || score > best.score) best = { score, picks: { dark: per.dark.pick, light: per.light.pick } };
    }
    if (!best) throw new Error("No ink fits this surface; the surface is too close to mid-grey.");
    chosen.dark.push(best.picks.dark); chosen.light.push(best.picks.light);
  }
  return { dark: chosen.dark.map((p) => p.hex), light: chosen.light.map((p) => p.hex) };
}

function brandChrome(seed: string, mode: Mode, t: Record<string, string>) {
  const [L, C, H] = oklch(seed), bgs = [t.paper, t.surface];
  const dir = mode === "dark" ? 1 : -1;
  const brand = Math.min(...bgs.map((b) => contrast(seed, b))) >= LIMITS.text + 0.1 ? seed : snapContrast(L, C, H, bgs, LIMITS.text + 0.1, dir);
  const inks = [t.paper, t.fg, "#ffffff", "#111111"].map((c) => ({ c, v: contrast(c, brand) })).sort((a, b) => b.v - a.v);
  const ink = inks.find((x) => x.c === (mode === "dark" ? t.paper : t.surface) && x.v >= LIMITS.text + 0.1) ?? inks[0];
  return { brand, ink: ink.c };
}

const FALLBACK = { display: 'system-ui, sans-serif', body: 'system-ui, -apple-system, "Segoe UI", sans-serif', mono: 'ui-monospace, Menlo, monospace' };
const fam = (name: string | undefined, fb: string) => (name ? `"${name.replace(/["\\]/g, "")}", ${fb}` : "");
export const DEFAULT_FONTS = { display: '"Bricolage Grotesque", "Hanken Grotesk", system-ui, sans-serif', body: '"Hanken Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif', mono: '"Geist Mono", ui-monospace, Menlo, monospace' };
// Google Fonts that need explicit weights to get bold; everything else is asked for by name only (always valid)
const WEIGHTS: Record<string, string> = { "Inter": "400;500;700;800", "Space Grotesk": "400;500;700", "Fraunces": "400;600;800", "IBM Plex Sans": "400;500;700", "IBM Plex Mono": "400;500;600", "Source Serif 4": "400;600;700", "Libre Franklin": "400;500;700;800", "DM Sans": "400;500;700", "DM Mono": "400;500", "Space Mono": "400;700", "Manrope": "400;500;700;800", "Work Sans": "400;500;700;800", "JetBrains Mono": "400;500;700", "Playfair Display": "400;700;800", "Nunito": "400;600;800", "Archivo": "400;500;700;800", "Bricolage Grotesque": "400;700;800", "Hanken Grotesk": "400;500;700", "Geist Mono": "400;500;600" };
/** The @import line for these Google Fonts families ("" for none). */
export function fontImport(names: string[]): string {
  const u = [...new Set(names.filter(Boolean))];
  if (!u.length) return "";
  const q = u.map((n) => "family=" + n.trim().replace(/ +/g, "+") + (WEIGHTS[n.trim()] ? `:wght@${WEIGHTS[n.trim()]}` : "")).join("&");
  return `@import url("https://fonts.googleapis.com/css2?${q}&display=swap");`;
}

/** Build a dark and a light theme from 1-3 brand colours. Throws on bad input; the report says whether every check passes. */
export function makeTheme(o: ThemeOptions): Theme {
  const brand = (o.brand || []).map((b) => String(b).trim()).filter(Boolean);
  if (brand.length < 1 || brand.length > 3) throw new Error("Give 1 to 3 brand colours, e.g. \"#3366ff,#ff9933\".");
  for (const b of brand) parseHex(b);
  const seeds = brand.map((b) => fromOklch(...oklch(b)));
  const [, C0, H0] = oklch(seeds[0]);
  const hue = o.neutral?.hue ?? H0, chroma = o.neutral?.chroma ?? (C0 < 0.03 ? 0 : Math.min(0.012, C0 * 0.12));
  const t: Record<Mode, Record<string, string>> = { dark: neutrals("dark", hue, chroma, o.neutral?.darkShift ?? 0), light: neutrals("light", hue, chroma, o.neutral?.lightShift ?? 0) };
  const inks = chooseInks(seeds, { dark: t.dark.surface, light: t.light.surface }, o.inkChroma ?? 0.15);
  const fonts = o.fonts || {};
  const f = { display: fam(fonts.display || fonts.body, FALLBACK.display) || DEFAULT_FONTS.display, body: fam(fonts.body, FALLBACK.body) || DEFAULT_FONTS.body, mono: fam(fonts.mono, FALLBACK.mono) || DEFAULT_FONTS.mono };
  const out = {} as Record<Mode, Tokens>;
  for (const mode of ["dark", "light"] as Mode[]) {
    const m = t[mode];
    inks[mode].forEach((c, i) => (m[`c${i + 1}`] = c));
    m.fail = snapContrast(mode === "dark" ? 0.74 : 0.52, 0.16, 25, [m.surface, m.paper], LIMITS.text + 0.1, mode === "dark" ? 1 : -1);
    const b1 = brandChrome(seeds[0], mode, m); m.brand = b1.brand; m["brand-ink"] = b1.ink;
    m["brand-2"] = brandChrome(seeds[1] ?? fromOklch(oklch(seeds[0])[0], Math.max(0.1, C0), (H0 + 150) % 360), mode, m).brand;
    out[mode] = { ...(m as Record<ColorToken, string>), grain: mode === "dark" ? ".07" : ".045", "f-display": f.display, "f-body": f.body, "f-mono": f.mono, r: `${o.radius ?? 18}px` };
  }
  const imports = fontImport([fonts.display || "", fonts.body || "", fonts.mono || ""]);
  const name = slug(o.name || "brand");
  const report = checkTheme({ dark: out.dark, light: out.light });
  const comment = `chartreuse theme: ${name} · from ${brand.join(", ")}${fonts.body || fonts.display ? ` · fonts ${[fonts.display, fonts.body, fonts.mono].filter(Boolean).join(", ")}` : ""} · ${report.ok ? "all checks pass" : "some checks fail"}`;
  return { name, dark: out.dark, light: out.light, imports: imports ? [imports] : [], css: themeCss({ name, dark: out.dark, light: out.light, imports: imports ? [imports] : [], comment }), report };
}
export const slug = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";

// ---------- the theme file (docs/theme-format.md) ----------
const decls = (t: Tokens, mode: Mode, full: boolean) => {
  const c = (ks: readonly string[]) => ks.map((k) => `--${k}: ${(t as Record<string, string>)[k]};`).join(" ");
  const lines = [c(["paper", "surface", "raise", "fg", "fg-2", "muted", "grid", "line", "rest", "hl"]), c(["c1", "c2", "c3", "c4", "c5", "c6", "fail"]), c(["brand", "brand-ink", "brand-2", "grain"])];
  if (full) lines.push(c(["f-display", "f-body", "f-mono"]));
  lines.push(`${full ? `--r: ${t.r}; ` : ""}color-scheme: ${mode};`);
  return lines;
};
/** The CSS text of a theme. `scope` (e.g. ".preview") writes the same tokens for one element instead of :root. */
export function themeCss(th: { name: string; dark: Tokens; light: Tokens; imports?: string[]; comment?: string }, scope = ""): string {
  const s = scope ? ` ${scope}` : "";
  const root = scope ? scope : ":root";
  const light = decls(th.light, "light", false);
  return [...(th.imports || []), `/* ${th.comment || `chartreuse theme: ${th.name}`} */`,
    `${root} {`, ...decls(th.dark, "dark", true).map((l) => "  " + l), "}",
    `@media (prefers-color-scheme: light) { :root:not([data-theme="dark"])${s} {`, ...light.map((l) => "  " + l), "} }",
    `:root[data-theme="light"]${s} {`, ...light.map((l) => "  " + l), "}", ""].join("\n");
}
/** Read a theme file back into tokens: the first :root block (dark) and the :root[data-theme="light"] block (light). */
export function parseThemeCss(css: string): { dark: Tokens; light: Tokens; imports: string[]; name: string } {
  const body = (re: RegExp) => { const m = css.match(re); if (!m) throw new Error(`Theme file is missing ${re.source}`); return m[1]; };
  const vars = (s: string) => Object.fromEntries([...s.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const dark = vars(body(/(?:^|\n)\s*:root\s*\{([^}]*)\}/));
  const light = { ...dark, ...vars(body(/:root\[data-theme="light"\]\s*\{([^}]*)\}/)) };
  const imports = [...css.matchAll(/^@import[^\n]*;/gm)].map((m) => m[0]);
  const name = (css.match(/chartreuse theme: ([\w-]+)/) || [, "theme"])[1] as string;
  for (const t of [dark, light]) for (const k of [...COLOR_TOKENS.filter((k) => k !== "brand-2"), "f-display", "f-body", "f-mono", "r"]) if (!(k in t)) throw new Error(`Theme ${name} is missing --${k}`);
  return { dark: dark as Tokens, light: light as Tokens, imports, name };
}
