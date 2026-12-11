// Chartreuse theme generator and checker. Pure TypeScript, no dependencies, deterministic; runs in the browser and in Node.
// The CLI uses the same code as cli/themegen.mjs, emitted from this file by scripts/themes.ts (types stripped).
//
//   makeTheme({ brand: ["#hex", ...1-3], name, fonts?, tone? }) -> { soft: {dark, light}, bold: {dark, light}, css, report }
//   papersCss(), paperOverrides(theme): backgrounds (data-paper, data-pattern) and the theme's per-paper ink overrides
//   checkTheme({ soft: {dark, light}, bold: {dark, light} }) -> report of every check, in both tones and both modes
//
// Every theme has two tones, each in dark and light (four token sets). Bold: deeper, saturated inks, every fill >= 3:1 on
// the surface. Soft: lighter pastel fills (>= 2:1; they rely on filled shapes and dark labels) with a deeper line shade
// per ink (--cN-line, >= 3:1) that the core uses for strokes, thin bars and small dots. Soft's line shades are Bold's inks.
// Colour method (after the dataviz colour formula): distance is Euclidean OKLab x100 (ΔE); colour-vision deficiency is
// simulated with Machado, Oliveira & Fernandes (2009) at severity 1.0. Checked: neighbouring inks ΔE >= 8 under protan and
// deutan (6-8 would need a secondary encoding, so it fails here) and >= 15 under normal vision, for fills and for lines;
// fill and line contrast as above; text tokens >= 4.5:1 on every background. Tritan is simulated but not gated (Neha,
// 2026-12-02). Keep this file to erasable TypeScript (no enums, no namespaces).
// Secondary encoding (the ink preset): a theme may give inks a pattern fill (--cN-pattern: url(#cr-hatch-N) etc., the
// paint servers src/lib/lines.ts puts on the page) and a dash for their lines (--cN-dash). Then every pair of inks, not
// just neighbours, is checked: the same encoding needs ΔE >= 15 (normal) and >= 8 (protan, deutan); a different encoding
// needs ΔE >= 8 (LIMITS.encoded: the design language allows 6-8 only with a secondary encoding). Neighbour checks stay.
// Fonts belong to the tone (Neha, 2026-12-02): Soft = Inter (display optical size) / Hanken Grotesk / Geist Mono, Bold =
// Geist / Geist / Geist Mono; --f-hand = Shantell Sans (annotations only). A theme's own fonts override both tones.
// Highlighters: --cN-highlight is each line shade as a translucent #rrggbbaa wash; text (--fg) on it over the surface and
// the paper keeps >= 4.5:1.
// A seventh ink is optional (Neha, 2026-12-11: Iroshizuku keeps its old Ajisai periwinkle as c7 beside Kon-peki c1). A
// theme that sets --c7 gets every check on it too: c7 is c6's neighbour, and for colour-blind readers c1's too; c7 against
// c1 under normal vision is reported on its own ("seventh": a warning below ΔE 15, a failure below 8).
// A theme without it behaves as before: its file unsets --c7 (SEVENTH_RESET), so the core's var(--c7, var(--c1)) repeats
// c1 for a 7th series even when the page also loads Iroshizuku's tokens (chartreuse.css, the site's theme.css).

export type Mode = "dark" | "light";
export type Tone = "soft" | "bold";
export const TONES: Tone[] = ["soft", "bold"];
export const MODES: Mode[] = ["dark", "light"];
export const COLOR_TOKENS = ["paper", "surface", "raise", "fg", "fg-2", "muted", "grid", "line", "rest", "hl", "c1", "c2", "c3", "c4", "c5", "c6",
  "c1-line", "c2-line", "c3-line", "c4-line", "c5-line", "c6-line", "fail", "brand", "brand-ink", "brand-2"] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];
/** The tokens that change with the tone; everything else (paper, text, brand) is shared by both tones. */
export const TONE_TOKENS = ["c1", "c2", "c3", "c4", "c5", "c6", "c1-line", "c2-line", "c3-line", "c4-line", "c5-line", "c6-line", "tone", "f-display", "f-body", "f-mono", "f-hand"] as const;
/** Optional secondary encoding per ink: a pattern paint for fills and a dash for lines (both tones, both modes). */
export const ENCODING_TOKENS = ["c1-pattern", "c2-pattern", "c3-pattern", "c4-pattern", "c5-pattern", "c6-pattern", "c1-dash", "c2-dash", "c3-dash", "c4-dash", "c5-dash", "c6-dash"] as const;
/** Translucent highlighter per ink (#rrggbbaa), for annotations. */
export const HIGHLIGHT_TOKENS = ["c1-highlight", "c2-highlight", "c3-highlight", "c4-highlight", "c5-highlight", "c6-highlight", "c7-highlight"] as const;
/** The optional seventh ink: fill, line shade, highlighter. Only themes that set --c7 have them (iroshizuku does). */
export const SEVENTH = ["c7", "c7-line", "c7-highlight"] as const;
/** What a six-ink theme file ends with: --c7 unset above any theme or paper selector, so a 7th series repeats c1. */
export const SEVENTH_RESET = `:root:root:root:root:root { ${SEVENTH.map((k) => `--${k}: initial;`).join(" ")} }`;
/** Optional depth effects (docs/theme-format.md), per mode, honoured by the core (src/lib/lines.ts) only while set:
 *  --fx-glow "<blur px> <opacity>" on lines and small dots; --fx-gradient "<top lift> <base depth> <highlight opacity>"
 *  on big fills (vertical gradient from the ink, 1px top highlight on bars); --fx-shadow "<dy> <blur> <opacity>" under bars;
 *  --fx-panel a box-shadow list for cards (src/theme.css). */
export const FX_TOKENS = ["fx-glow", "fx-gradient", "fx-shadow", "fx-panel"] as const;
export type Fx = Partial<Record<(typeof FX_TOKENS)[number], string>>;
export const FONT_TOKENS = ["f-display", "f-body", "f-mono", "f-hand"] as const;
export type Tokens = Record<ColorToken, string> & { tone: Tone; grain: string; "f-display": string; "f-body": string; "f-mono": string; "f-hand"?: string; r: string }
  & Partial<Record<(typeof ENCODING_TOKENS)[number] | (typeof HIGHLIGHT_TOKENS)[number] | (typeof FX_TOKENS)[number] | (typeof SEVENTH)[number], string>>;
export type ToneSets = Record<Tone, Record<Mode, Tokens>>;
export type Fonts = { display?: string; body?: string; mono?: string };
export type ThemeOptions = {
  brand: string[];               // 1-3 brand colours, "#rrggbb"; the first seeds the neutrals and the site chrome
  name: string;
  tone?: Tone;                   // the tone the file uses when the page sets no data-tone (default soft)
  fonts?: Fonts;                 // Google Fonts family names; display falls back to body
  neutral?: { hue?: number; chroma?: number; darkShift?: number; lightShift?: number }; // tint of paper, surface, text
  inkChroma?: number;            // target OKLCH chroma of Bold's inks that fill the brand's gaps (default 0.15)
  radius?: number;               // corner radius in px (default 18)
  fx?: Partial<Record<Mode, Fx>>; // optional depth effects per mode (FX_TOKENS); shared by both tones
};
export type Check = { tone: Tone; mode: Mode; id: string; label: string; value: number; need: number; level: "pass" | "warn" | "fail"; detail: string };
export type Worst = { cvd: number; normal: number; fill: number; line: number; text: number; pairs?: number; highlight?: number };
export type Report = { ok: boolean; checks: Check[]; worst: Record<string, Worst> }; // worst["soft light"] etc.
export type Theme = ToneSets & { name: string; tone: Tone; css: string; report: Report; imports: string[] };

export const LIMITS = { cvd: 8, normal: 15, bold: 3, soft: 2, line: 3, text: 4.5, encoded: 8 } as const;
const INKS = ["c1", "c2", "c3", "c4", "c5", "c6"] as const;
const LINES = ["c1-line", "c2-line", "c3-line", "c4-line", "c5-line", "c6-line"] as const;
type Ink = (typeof INKS)[number] | "c7";
/** The inks a token set has: c1-c6, and c7 when the theme sets it. */
export const inksOf = (t: Partial<Record<string, unknown>>): Ink[] => (t.c7 ? [...INKS, "c7"] : [...INKS]);
const lineOf = (k: Ink) => `${k}-line` as `${Ink}-line`;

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
/** A #rrggbbaa (or #rrggbb) colour laid over an opaque background, as #rrggbb (sRGB-space alpha blend, like browsers). */
export function over(top: string, bg: string): string {
  const s = String(top).trim().replace(/^#/, ""), a = s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1;
  const f = parseHex("#" + s.slice(0, 6)), b = parseHex(bg);
  return "#" + f.map((c, i) => hx(c * a + b[i] * (1 - a))).join("");
}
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
/** Every check for one token set (its tone is t.tone). Separation is checked on the fills and on the line shades. */
// --brand-text in src/theme.css: small brand text (links, counts). Light mode mixes the brand toward ink in oklab
// (color-mix(in oklab, brand 52%, #1a1714)) so a bright brand such as chartreuse stays readable; dark mode uses the brand.
export function brandText(brand: string, mode: Mode): string {
  if (mode !== "light") return brand;
  const a = oklab(brand), b = oklab("#1a1714");
  return linToHex(oklabToLin([0, 1, 2].map((i) => a[i] * 0.52 + b[i] * 0.48) as V3));
}

export function checkSet(t: Tokens, mode: Mode): Check[] {
  const out: Check[] = [], tone: Tone = t.tone === "bold" ? "bold" : "soft";
  const add = (id: string, label: string, value: number, need: number, detail: string) => out.push({ tone, mode, id, label, value: r2(value), need, level: value >= need ? "pass" : "fail", detail });
  const keys = inksOf(t), n = keys.length;
  const sets: [string, string[]][] = [["fills", keys.map((k) => t[k]!)], ["lines", keys.map((k) => t[lineOf(k)] || t[k]!)]];
  // neighbours: c1-c2 … c5-c6, and with a seventh ink c6-c7; for colour-blind readers also c7-c1 (both blues: c7 must
  // differ from c1 in lightness). c7-c1 under normal vision is reported on its own ("seventh"), a warning below ΔE 15.
  const nb: [number, number][] = [...Array(n - 1).keys()].map((i) => [i, i + 1]);
  const sep = (k?: Cvd) => { let worst = Infinity, at = "";
    for (const [name, inks] of sets) for (const [i, j] of k && n === 7 ? [...nb, [6, 0] as [number, number]] : nb) { const d = deltaE(inks[i], inks[j], k); if (d < worst) { worst = d; at = `c${i + 1}-c${j + 1} ${name}`; } }
    return [worst, at] as const; };
  for (const k of CVDS) { const [w, at] = sep(k); add(`cvd-${k}`, `Neighbouring inks apart (${k})`, w, LIMITS.cvd, `closest ${at}`); }
  const [nw, np] = sep();
  add("normal", "Neighbouring inks apart (normal vision)", nw, LIMITS.normal, `closest ${np}`);
  if (n === 7) { // the seventh ink against c1 (normal vision): below ΔE 15 is a warning, below the colour-blind floor (8) a failure
    const [f, l] = sets.map(([, inks]) => deltaE(inks[6], inks[0])), v = Math.min(f, l);
    out.push({ tone, mode, id: "seventh", label: "c7 apart from c1 (normal vision)", value: r2(v), need: LIMITS.normal, level: v >= LIMITS.normal ? "pass" : v >= LIMITS.cvd ? "warn" : "fail", detail: `c7-c1 ${f <= l ? "fills" : "lines"}; told apart by lightness` });
  }
  const low = (cs: string[], suffix: string) => { let w = Infinity, at = ""; cs.forEach((c, i) => { const v = contrast(c, t.surface); if (v < w) { w = v; at = `c${i + 1}${suffix}`; } }); return [w, at] as const; };
  const [fw, fp] = low(sets[0][1], "");
  add("fill-contrast", "Fills against the surface", fw, LIMITS[tone], `lowest ${fp}` + (tone === "soft" && fw < LIMITS.bold ? " (soft fills rely on filled shapes and dark labels)" : ""));
  const [lw, lp] = low(sets[1][1], "-line");
  add("line-contrast", "Lines and dots against the surface", lw, LIMITS.line, `lowest ${lp}`);
  const bgs = ["paper", "surface", "raise", "hl"] as const;
  let tw = Infinity, tp = "";
  for (const fg of ["fg", "fg-2", "muted"] as const) for (const bg of bgs) { const v = contrast(t[fg], t[bg]); if (v < tw) { tw = v; tp = `${fg} on ${bg}`; } }
  add("text-contrast", "Text against backgrounds", tw, LIMITS.text, `lowest ${tp}`);
  // secondary encoding: every pair, not just neighbours; a different pattern (fills) or dash (lines) relaxes the floor
  const enc = (i: number, kind: "pattern" | "dash") => { const v = (t as Record<string, string | undefined>)[`c${i + 1}-${kind}`]; return v && v !== "none" ? v : ""; };
  if (keys.some((_, i) => enc(i, "pattern") || enc(i, "dash"))) {
    let worst = Infinity, at = "", val = 0, need = 0;
    for (const [name, inks] of sets) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const kind = name === "fills" ? "pattern" : "dash", same = enc(i, kind) === enc(j, kind);
      for (const k of [undefined, ...CVDS]) {
        const d = deltaE(inks[i], inks[j], k), n = same ? (k ? LIMITS.cvd : LIMITS.normal) : LIMITS.encoded;
        if (d / n < worst) { worst = d / n; val = d; need = n; at = `c${i + 1}-c${j + 1} ${name}${k ? ` (${k})` : ""}${same ? "" : ` · told apart by ${kind}`}`; }
      }
    }
    out.push({ tone, mode, id: "pairs", label: "Any two inks apart (or by pattern/dash)", value: r2(val), need, level: val >= need ? "pass" : "fail", detail: `closest ${at}` });
  }
  if (HIGHLIGHT_TOKENS.some((k) => t[k])) {
    let hw = Infinity, hp = "";
    HIGHLIGHT_TOKENS.forEach((k, i) => { const h = t[k]; if (!h) return; for (const bg of ["surface", "paper"] as const) { const v = contrast(t.fg, over(h, t[bg])); if (v < hw) { hw = v; hp = `fg on c${i + 1}-highlight over ${bg}`; } } });
    add("highlight", "Text on highlighters", hw, LIMITS.text, `lowest ${hp}`);
  }
  const bt = brandText(t.brand, mode);
  add("brand-contrast", "Brand links against the page", Math.min(contrast(bt, t.paper), contrast(bt, t.surface)), LIMITS.text, mode === "light" ? "brand-text on paper and surface" : "brand on paper and surface");
  add("brand-ink", "Text on brand buttons", contrast(t["brand-ink"], t.brand), LIMITS.text, "brand-ink on brand");
  add("fail-contrast", "Error text against the surface", contrast(t.fail, t.surface), LIMITS.text, "fail on surface");
  return out;
}
/** Check all four sets. `lenient` lists check ids reported as warnings instead of failures (only for a legacy preset). */
export function checkTheme(th: ToneSets, lenient: string[] = []): Report {
  const checks = TONES.flatMap((tone) => MODES.flatMap((m) => checkSet({ ...th[tone][m], tone }, m)))
    .map((c) => (c.level === "fail" && lenient.includes(c.id) ? { ...c, level: "warn" as const } : c));
  const worst: Record<string, Worst> = {};
  for (const tone of TONES) for (const m of MODES) {
    const w = (f: (s: string) => boolean) => Math.min(...checks.filter((c) => c.tone === tone && c.mode === m && f(c.id)).map((c) => c.value));
    worst[`${tone} ${m}`] = { cvd: w((s) => s.startsWith("cvd-")), normal: w((s) => s === "normal"), fill: w((s) => s === "fill-contrast"), line: w((s) => s === "line-contrast"), text: w((s) => /text|brand|fail/.test(s)) };
    const has = (id: string) => checks.some((c) => c.tone === tone && c.mode === m && c.id === id);
    if (has("pairs")) worst[`${tone} ${m}`].pairs = w((s) => s === "pairs");
    if (has("highlight")) worst[`${tone} ${m}`].highlight = w((s) => s === "highlight");
  }
  return { ok: checks.every((c) => c.level !== "fail"), checks, worst };
}
/** Plain-text report, one line per check, for the CLI and the site. */
export function formatReport(r: Report): string {
  const mark = { pass: "pass", warn: "WARN", fail: "FAIL" };
  const lines = r.checks.map((c) => `${mark[c.level].padEnd(4)}  ${c.tone.padEnd(4)} ${c.mode.padEnd(5)}  ${c.label.padEnd(40)} ${String(c.value).padStart(6)} (needs ${c.need})  ${c.detail}`);
  const fails = r.checks.filter((c) => c.level === "fail").length, warns = r.checks.filter((c) => c.level === "warn").length;
  lines.push(fails ? `${fails} check${fails > 1 ? "s" : ""} failed.` : `All ${r.checks.length} checks pass${warns ? ` (${warns} warning${warns > 1 ? "s" : ""})` : ""}.`);
  return lines.join("\n");
}

// ---------- generation ----------
const NEUTRAL: Record<Mode, Record<"paper" | "surface" | "raise" | "grid" | "line" | "rest" | "hl" | "fg" | "fg-2" | "muted", number>> = {
  dark: { paper: 0.205, surface: 0.228, raise: 0.258, grid: 0.268, line: 0.305, rest: 0.405, hl: 0.252, fg: 0.935, "fg-2": 0.835, muted: 0.7 },
  light: { paper: 0.965, surface: 0.982, raise: 0.993, grid: 0.902, line: 0.862, rest: 0.855, hl: 0.935, fg: 0.225, "fg-2": 0.405, muted: 0.535 },
};

/** Move L away from the background(s) until contrast reaches `need`, keeping hue and chroma. */
function snapContrast(L: number, C: number, H: number, bgs: string[], need: number, dir: 1 | -1): string {
  let hex = fromOklch(L, C, H);
  for (let i = 0; i < 200 && Math.min(...bgs.map((b) => contrast(hex, b))) < need; i++) { L += dir * 0.005; hex = fromOklch(L, C, H); }
  return hex;
}

/** Each line shade (else ink) as a translucent highlighter, #rrggbbaa: ~30% in light mode, ~28% in dark, thinned until
 *  --fg on it, over the surface and the paper, keeps >= 4.5:1. */
export function highlights(t: Tokens, mode: Mode): Record<string, string> {
  const o: Record<string, string> = {};
  inksOf(t).forEach((k) => {
    const c = t[lineOf(k)] || t[k]!;
    let a = mode === "light" ? 0.3 : 0.28, h = "";
    for (; a >= 0.08; a -= 0.02) { h = c + hx(a); if (Math.min(contrast(t.fg, over(h, t.surface)), contrast(t.fg, over(h, t.paper))) >= LIMITS.text + 0.1) break; }
    o[`${k}-highlight`] = h;
  });
  return o;
}
/** The fonts of each tone (Neha, 2026-12-02), and the annotation hand. */
export const TONE_FONTS: Record<Tone, { display: string; body: string; mono: string }> = {
  soft: { display: "Inter", body: "Hanken Grotesk", mono: "Geist Mono" },
  bold: { display: "Geist", body: "Geist", mono: "Geist Mono" },
};
export const HAND_FONT = "Shantell Sans";

function neutrals(mode: Mode, hue: number, chroma: number, shift: number) {
  const n = NEUTRAL[mode], o: Record<string, string> = {};
  for (const k of ["paper", "surface", "raise", "grid", "line", "rest", "hl"] as const) o[k] = fromOklch(n[k] + shift, chroma, hue);
  const bgs = [o.paper, o.surface, o.raise, o.hl], dir = mode === "dark" ? 1 : -1;
  o.fg = snapContrast(n.fg, chroma * 0.8, hue, bgs, 12, dir);
  o["fg-2"] = snapContrast(n["fg-2"], chroma, hue, bgs, 7, dir);
  o.muted = snapContrast(n.muted + (mode === "dark" ? shift / 2 : 0), chroma * 1.3, hue, bgs, LIMITS.text + 0.15, dir);
  return o;
}
// Bold's lightness band per mode, and Soft's lighter one (contrast floors are enforced against the real surface)
const L_GRID: Record<Tone, Record<Mode, number[]>> = {
  bold: { dark: range(0.58, 0.82, 0.02), light: range(0.42, 0.68, 0.02) },
  soft: { dark: range(0.62, 0.9, 0.02), light: range(0.6, 0.84, 0.02) },
};
const MID: Record<Tone, Record<Mode, number>> = { bold: { dark: 0.68, light: 0.55 }, soft: { dark: 0.76, light: 0.74 } };
function range(a: number, b: number, s: number) { const o: number[] = []; for (let v = a; v <= b + 1e-9; v += s) o.push(Math.round(v * 1000) / 1000); return o; }
const MARGIN = 0.6; // keep generated values a little clear of each limit, so rounding to hex can't fail them

type Pick = { hex: string; sw: Swatch };
const swCache = new Map<string, Swatch>();
const sw = (hex: string) => { let s = swCache.get(hex); if (!s) { s = swatch(hex); swCache.set(hex, s); } return s; };

/** Bold's six inks for both modes: same hue per slot, lightness per mode. Brand seeds keep their place (c1, c2, c3) and
 *  move as little as the checks allow; the other slots take the hues farthest from those already chosen. */
function boldInks(seeds: string[], surfaces: Record<Mode, string>, inkChroma: number): Record<Mode, Pick[]> {
  const chosen: Record<Mode, Pick[]> = { dark: [], light: [] };
  const hues = range(0, 355, 5);
  for (let slot = 0; slot < 6; slot++) {
    const seedLch = seeds[slot] ? oklch(seeds[slot]) : null, seedSw = seeds[slot] ? sw(seeds[slot]) : null;
    const hueSet = seedLch ? (seedLch[1] < 0.03 ? hues : [0, -4, 4, -8, 8, -12, 12, -18, 18, -25, 25].map((d) => (seedLch[2] + d + 360) % 360)) : hues;
    const C = seedLch ? Math.min(0.33, Math.max(0.1, seedLch[1])) : inkChroma;
    let best: { score: number; picks: Record<Mode, Pick> } | null = null;
    for (const H of hueSet) {
      const per: Partial<Record<Mode, { score: number; ok: boolean; pick: Pick }>> = {};
      for (const mode of MODES) {
        const prev = chosen[mode], last = prev[prev.length - 1];
        let top: { score: number; ok: boolean; pick: Pick } | null = null;
        for (const L of seedLch ? [seedLch[0], ...L_GRID.bold[mode]] : L_GRID.bold[mode]) { // a seed first tries its own lightness
          const hex = fromOklch(L, C, H), s = sw(hex);
          if (contrast(hex, surfaces[mode]) < LIMITS.bold + 0.3) continue; // headroom so other papers rarely need overrides
          const adjC = last ? cvdMin(s, last.sw) : 99, adjN = last ? d3v(s.lab, last.sw.lab) : 99;
          const all = prev.length ? Math.min(...prev.map((p) => d3v(s.lab, p.sw.lab))) : 99;
          const ok = adjC >= LIMITS.cvd + MARGIN && adjN >= LIMITS.normal + MARGIN && all >= 9;
          const score = seedSw ? (ok ? 1000 : 0) - d3v(s.lab, seedSw.lab) + Math.min(adjC / LIMITS.cvd, adjN / LIMITS.normal) * (ok ? 0 : 10)
            : (ok ? 1000 : 0) + Math.min(adjC / LIMITS.cvd, adjN / LIMITS.normal, all / 12, 2.2) * 10 - Math.abs(L - MID.bold[mode]) * 25;
          if (!top || score > top.score) top = { score, ok, pick: { hex, sw: s } };
        }
        if (top) per[mode] = top;
      }
      if (!per.dark || !per.light) continue;
      const score = per.dark.ok && per.light.ok ? 1000 + Math.min(per.dark.score, per.light.score) : Math.min(per.dark.score, per.light.score) - (per.dark.ok || per.light.ok ? 0 : 1000);
      if (!best || score > best.score) best = { score, picks: { dark: per.dark.pick, light: per.light.pick } };
    }
    if (!best) throw new Error("No ink fits this surface; the surface is too close to mid-grey.");
    chosen.dark.push(best.picks.dark); chosen.light.push(best.picks.light);
  }
  return chosen;
}

/** Soft's fills: Bold's hues, lighter and calmer, >= 2:1, still apart from their neighbours. A small beam search keeps
 *  the 12 best partial palettes, so one early pick can't strand a later slot. */
function softInks(bold: Record<Mode, Pick[]>, surfaces: Record<Mode, string>): Record<Mode, Pick[]> {
  const out: Record<Mode, Pick[]> = { dark: [], light: [] };
  for (const mode of MODES) {
    type Beam = { picks: Pick[]; score: number; fails: number };
    let beam: Beam[] = [{ picks: [], score: 0, fails: 0 }];
    for (let i = 0; i < 6; i++) {
      const [, bc, bh] = oklch(bold[mode][i].hex), C = Math.min(bc * 0.85, 0.14);
      const cands: { pick: Pick; cost: number }[] = [];
      for (const dh of [0, -5, 5, -10, 10, -16, 16]) for (const cf of [1, 1.25, 0.8]) for (const L of L_GRID.soft[mode]) {
        const hex = fromOklch(L, C * cf, (bh + dh + 360) % 360);
        if (contrast(hex, surfaces[mode]) < LIMITS.soft + 0.15) continue;
        cands.push({ pick: { hex, sw: sw(hex) }, cost: Math.abs(L - MID.soft[mode]) * 40 + Math.abs(dh) * 0.6 + Math.abs(cf - 1) * 8 });
      }
      const next: Beam[] = [];
      for (const st of beam) {
        const last = st.picks[st.picks.length - 1];
        for (const c of cands) {
          const adjC = last ? cvdMin(c.pick.sw, last.sw) : 99, adjN = last ? d3v(c.pick.sw.lab, last.sw.lab) : 99;
          const ok = adjC >= LIMITS.cvd + MARGIN && adjN >= LIMITS.normal + MARGIN;
          next.push({ picks: [...st.picks, c.pick], score: st.score - c.cost - (ok ? 0 : 50 - Math.min(adjC / LIMITS.cvd, adjN / LIMITS.normal) * 20), fails: st.fails + (ok ? 0 : 1) });
        }
      }
      next.sort((x, y) => x.fails - y.fails || y.score - x.score);
      beam = next.slice(0, 12);
    }
    out[mode] = beam[0]?.picks.length === 6 ? beam[0].picks : bold[mode];
  }
  return out;
}

function brandChrome(seed: string, mode: Mode, t: Record<string, string>) {
  const [L, C, H] = oklch(seed), bgs = [t.paper, t.surface];
  const dir = mode === "dark" ? 1 : -1;
  const brand = Math.min(...bgs.map((b) => contrast(seed, b))) >= LIMITS.text + 0.1 ? seed : snapContrast(L, C, H, bgs, LIMITS.text + 0.1, dir);
  const inks = [t.paper, t.fg, "#ffffff", "#111111"].map((c) => ({ c, v: contrast(c, brand) })).sort((a, b) => b.v - a.v);
  const ink = inks.find((x) => x.c === (mode === "dark" ? t.paper : t.surface) && x.v >= LIMITS.text + 0.1) ?? inks[0];
  return { brand, ink: ink.c };
}

const FALLBACK = { display: 'system-ui, sans-serif', body: 'system-ui, -apple-system, "Segoe UI", sans-serif', mono: 'ui-monospace, Menlo, monospace', hand: '"Comic Neue", "Segoe Print", system-ui, sans-serif' };
const fam = (name: string | undefined, fb: string) => (name ? `"${name.replace(/["\\]/g, "")}", ${fb}` : "");
/** A tone's font tokens, with the theme's own families (if any) in place of the tone's. */
export function fontTokens(tone: Tone, own: Fonts = {}): Record<(typeof FONT_TOKENS)[number], string> {
  const d = TONE_FONTS[tone];
  return { "f-display": fam(own.display || own.body || d.display, FALLBACK.display), "f-body": fam(own.body || d.body, FALLBACK.body), "f-mono": fam(own.mono || d.mono, FALLBACK.mono), "f-hand": fam(HAND_FONT, FALLBACK.hand) };
}
export const DEFAULT_FONTS = { display: fam(TONE_FONTS.soft.display, FALLBACK.display), body: fam(TONE_FONTS.soft.body, FALLBACK.body), mono: fam(TONE_FONTS.soft.mono, FALLBACK.mono) };
/** Every Google Fonts family a theme needs: both tones' (or the theme's own) plus the hand. */
export const themeFamilies = (own: Fonts = {}) => [...new Set(TONES.flatMap((t) => [own.display || own.body || TONE_FONTS[t].display, own.body || TONE_FONTS[t].body, own.mono || TONE_FONTS[t].mono]).concat(HAND_FONT))];
// Google Fonts axis specs (weights, and Inter's optical size so headings get the display cut); others by name only
const WEIGHTS: Record<string, string> = { "Inter": "opsz,wght@14..32,400..800", "Geist": "wght@400..800", "Shantell Sans": "wght@400..700", "Space Grotesk": "400;500;700", "Fraunces": "400;600;800", "IBM Plex Sans": "400;500;700", "IBM Plex Mono": "400;500;600", "Source Serif 4": "400;600;700", "Libre Franklin": "400;500;700;800", "DM Sans": "400;500;700", "DM Mono": "400;500", "Space Mono": "400;700", "Manrope": "400;500;700;800", "Work Sans": "400;500;700;800", "JetBrains Mono": "400;500;700", "Playfair Display": "400;700;800", "Nunito": "400;600;800", "Archivo": "400;500;700;800", "Bricolage Grotesque": "400;700;800", "Hanken Grotesk": "400;500;700", "Geist Mono": "400;500;600" };
/** The @import line for these Google Fonts families ("" for none). */
export function fontImport(names: string[]): string {
  const u = [...new Set(names.filter(Boolean))];
  if (!u.length) return "";
  const q = u.map((n) => "family=" + n.trim().replace(/ +/g, "+") + (WEIGHTS[n.trim()] ? `:${WEIGHTS[n.trim()].includes("@") ? "" : "wght@"}${WEIGHTS[n.trim()]}` : "")).join("&");
  return `@import url("https://fonts.googleapis.com/css2?${q}&display=swap");`;
}

/** Build a theme from 1-3 brand colours: both tones, each in dark and light. Throws on bad input; the report says whether
 *  every check passes. */
export function makeTheme(o: ThemeOptions): Theme {
  const brand = (o.brand || []).map((b) => String(b).trim()).filter(Boolean);
  if (brand.length < 1 || brand.length > 3) throw new Error("Give 1 to 3 brand colours, e.g. \"#3366ff,#ff9933\".");
  for (const b of brand) parseHex(b);
  const seeds = brand.map((b) => fromOklch(...oklch(b)));
  const [, C0, H0] = oklch(seeds[0]);
  const hue = o.neutral?.hue ?? H0, chroma = o.neutral?.chroma ?? (C0 < 0.03 ? 0 : Math.min(0.012, C0 * 0.12));
  const base: Record<Mode, Record<string, string>> = { dark: neutrals("dark", hue, chroma, o.neutral?.darkShift ?? 0), light: neutrals("light", hue, chroma, o.neutral?.lightShift ?? 0) };
  const surfaces = { dark: base.dark.surface, light: base.light.surface };
  const bold = boldInks(seeds, surfaces, o.inkChroma ?? 0.15), soft = softInks(bold, surfaces);
  const fonts = o.fonts || {};
  for (const mode of MODES) {
    const m = base[mode];
    m.fail = snapContrast(mode === "dark" ? 0.74 : 0.52, 0.16, 25, [m.surface, m.paper], LIMITS.text + 0.1, mode === "dark" ? 1 : -1);
    const b1 = brandChrome(seeds[0], mode, m); m.brand = b1.brand; m["brand-ink"] = b1.ink;
    m["brand-2"] = brandChrome(seeds[1] ?? fromOklch(oklch(seeds[0])[0], Math.max(0.1, C0), (H0 + 150) % 360), mode, m).brand;
    Object.assign(m, { grain: mode === "dark" ? ".07" : ".045", r: `${o.radius ?? 18}px` });
  }
  const set = (tone: Tone, mode: Mode, fills: Pick[]): Tokens => {
    const t = { ...base[mode], ...fontTokens(tone, fonts), tone, ...(o.fx?.[mode] || {}) } as Record<string, string>;
    fills.forEach((p, i) => { t[`c${i + 1}`] = p.hex; t[`c${i + 1}-line`] = bold[mode][i].hex; }); // lines are always Bold's inks
    return { ...t, ...highlights(t as unknown as Tokens, mode) } as unknown as Tokens;
  };
  const sets: ToneSets = { soft: { dark: set("soft", "dark", soft.dark), light: set("soft", "light", soft.light) }, bold: { dark: set("bold", "dark", bold.dark), light: set("bold", "light", bold.light) } };
  const imports = fontImport(themeFamilies(fonts));
  const name = slug(o.name || "brand"), tone = o.tone === "bold" ? "bold" : "soft";
  const report = checkTheme(sets);
  const comment = `chartreuse theme: ${name} · from ${brand.join(", ")}${fonts.body || fonts.display ? ` · fonts ${[fonts.display, fonts.body, fonts.mono].filter(Boolean).join(", ")}` : ""} · ${report.ok ? "all checks pass" : "some checks fail"}`;
  const th = { ...sets, name, tone: tone as Tone, imports: imports ? [imports] : [] };
  return { ...th, css: themeCss({ ...th, comment }) + paperOverrides(th).css, report }; // with its per-paper overrides
}
export const slug = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";

// ---------- the theme file (docs/theme-format.md) ----------
const BASE_ORDER = [["paper", "surface", "raise", "fg", "fg-2", "muted", "grid", "line", "rest", "hl"], ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "fail"],
  ["c1-line", "c2-line", "c3-line", "c4-line", "c5-line", "c6-line", "c7-line"], ["brand", "brand-ink", "brand-2", "grain", "tone"]];
const decl = (t: Tokens, ks: readonly string[]) => ks.filter((k) => (t as Record<string, string>)[k] != null).map((k) => `--${k}: ${(t as Record<string, string>)[k]};`).join(" ");
const has = (t: Tokens, ks: readonly string[]) => ks.some((k) => (t as Record<string, string>)[k] != null);
const block = (sel: string, lines: string[], media = false) => media
  ? [`@media (prefers-color-scheme: light) { ${sel} {`, ...lines.map((l) => "  " + l), "} }"] : [`${sel} {`, ...lines.map((l) => "  " + l), "}"];
/** The CSS text of a theme: the default tone in :root (dark) and the light blocks, the other tone under data-tone. */
export function themeCss(th: ToneSets & { name: string; tone?: Tone; imports?: string[]; comment?: string }): string {
  const tone: Tone = th.tone === "bold" ? "bold" : "soft", other: Tone = tone === "soft" ? "bold" : "soft";
  const d = th[tone].dark, l = th[tone].light, od = th[other].dark, ol = th[other].light;
  const hl = (t: Tokens) => (has(t, HIGHLIGHT_TOKENS) ? [decl(t, HIGHLIGHT_TOKENS)] : []);
  const fx = (t: Tokens) => (has(t, FX_TOKENS) ? [decl(t, FX_TOKENS)] : []);
  const light = [...BASE_ORDER.map((ks) => decl(l, ks)), ...hl(l), ...fx(l), "color-scheme: light;"];
  const tl = (t: Tokens) => [decl(t, ["c1", "c2", "c3", "c4", "c5", "c6", "c7"]), decl(t, ["c1-line", "c2-line", "c3-line", "c4-line", "c5-line", "c6-line", "c7-line"]), ...hl(t), decl(t, [...FONT_TOKENS, "tone"])];
  const seven = TONES.some((tn) => MODES.some((m) => th[tn][m].c7));
  const encoded = has(d, ENCODING_TOKENS);
  return [...(th.imports || []), `/* ${th.comment || `chartreuse theme: ${th.name}`} */`, `/* tone: ${tone} by default; data-tone="${other}" on <html> switches to ${other}. Lines and small dots use --cN-line.${encoded ? " Fills with --cN-pattern and lines with --cN-dash get them from the core (src/lib/lines.ts)." : ""}${has(d, FX_TOKENS) ? " Depth effects (--fx-*) come from the core (src/lib/lines.ts) and src/theme.css." : ""} */`,
    ...block(":root", [...BASE_ORDER.map((ks) => decl(d, ks)), ...hl(d), ...(encoded ? [decl(d, ENCODING_TOKENS)] : []), ...fx(d), decl(d, FONT_TOKENS), `--r: ${d.r}; color-scheme: dark;`]),
    ...block(':root:not([data-theme="dark"])', light, true),
    ...block(':root[data-theme="light"]', light),
    ...block(`:root[data-tone="${other}"]`, tl(od)),
    ...block(`:root[data-tone="${other}"]:not([data-theme="dark"])`, tl(ol), true),
    ...block(`:root[data-tone="${other}"][data-theme="light"]`, tl(ol)),
    ...(seven ? [] : ["/* six inks: --c7 unset, so a 7th series repeats c1 even over Iroshizuku's seven (chartreuse.css) */", SEVENTH_RESET]), ""].join("\n");
}
/** Read a theme file back into its four token sets. Files without line shades fall back to the inks; files without a
 *  second tone use the same inks for both. */
export function parseThemeCss(css: string): ToneSets & { name: string; tone: Tone; imports: string[] } {
  const vars = (s: string | undefined) => Object.fromEntries([...(s || "").matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]).filter(([, v]) => v !== "initial"));
  const find = (re: RegExp) => css.match(re)?.[1];
  const darkRaw = find(/(?:^|\n)\s*:root\s*\{([^}]*)\}/);
  if (!darkRaw) throw new Error("Theme file is missing its :root { … } block");
  const dark = vars(darkRaw), light = { ...dark, ...vars(find(/:root\[data-theme="light"\]\s*\{([^}]*)\}/)) };
  const tone: Tone = dark.tone === "bold" ? "bold" : "soft", other: Tone = tone === "soft" ? "bold" : "soft";
  const od = { ...dark, ...vars(find(new RegExp(`:root\\[data-tone="${other}"\\]\\s*\\{([^}]*)\\}`))), tone: other };
  const ol = { ...light, ...vars(find(new RegExp(`:root\\[data-tone="${other}"\\]\\[data-theme="light"\\]\\s*\\{([^}]*)\\}`))), tone: other };
  const name = (css.match(/chartreuse theme: ([\w-]+)/) || [, "theme"])[1] as string;
  const fix = (t: Record<string, string>, tn: Tone) => {
    for (const k of [...COLOR_TOKENS.filter((k) => k !== "brand-2" && !k.endsWith("-line")), "f-display", "f-body", "f-mono", "r"]) if (!(k in t)) throw new Error(`Theme ${name} is missing --${k}`);
    inksOf(t).forEach((k) => { if (!t[`${k}-line`]) t[`${k}-line`] = t[k]; });
    t.tone = tn; return t as unknown as Tokens;
  };
  const sets = { [tone]: { dark: fix(dark, tone), light: fix(light, tone) }, [other]: { dark: fix(od, other), light: fix(ol, other) } } as ToneSets;
  return { ...sets, name, tone, imports: [...css.matchAll(/^@import[^\n]*;/gm)].map((m) => m[0]) };
}

// ---------- backgrounds: papers and patterns (independent of the colour theme) ----------
// A paper is a light + dark pair of page tokens and text tokens, set with data-paper on <html>; any theme works on any
// paper. A pattern (data-pattern) is drawn with CSS backgrounds, never inside a chart. Themes carry per-paper overrides of
// their line shades (and fills, where a tone's floor needs it) so lines stay >= 3:1 on every paper.
export const PAPER_TOKENS = ["paper", "surface", "raise", "grid", "line", "rest", "hl", "fg", "fg-2", "muted"] as const;
export const PATTERN_TOKENS = ["pattern-dot", "pattern-grid"] as const;
export type PaperTokens = Record<(typeof PAPER_TOKENS)[number] | (typeof PATTERN_TOKENS)[number], string>;
export type Paper = { name: string; label: string; tone: Tone; blurb: string; dark: PaperTokens; light: PaperTokens };
export const PATTERNS = ["none", "page-dots", "card-dots", "graph"] as const;
export type Pattern = (typeof PATTERNS)[number];

const WARM_LIGHT = { paper: "#f6f3ec", surface: "#fbf9f4", raise: "#fffdf8", grid: "#e3ddd0", line: "#d8d0c0", rest: "#d6cebf", hl: "#efe9dc", fg: "#1f1c18", "fg-2": "#4a443c", muted: "#6f675c" };
const GRAPHITE = { paper: "#1a1714", surface: "#211d19", raise: "#2a2520", grid: "#2c2823", line: "#39322b", rest: "#4d463d", hl: "#29241f", fg: "#ede6da", "fg-2": "#cfc6b8", muted: "#a39a8c" };
/** Fill in a paper's missing tokens from its page, card and text colours (same steps as the warm paper). */
function derivePaper(mode: Mode, given: Partial<PaperTokens>): PaperTokens {
  const g = { ...given } as Record<string, string>;
  const [pl, , ph] = oklch(g.paper), pc = Math.min(0.03, oklch(g.paper)[1]);
  const at = (dl: number) => fromOklch(pl + dl, pc * (mode === "dark" ? 1.1 : 1.6), ph);
  const d = mode === "dark" ? { surface: 0.024, raise: 0.055, grid: 0.065, line: 0.1, rest: 0.2, hl: 0.047 } : { surface: 0.017, raise: 0.028, grid: -0.063, line: -0.103, rest: -0.11, hl: -0.03 };
  for (const [k, v] of Object.entries(d)) if (!g[k]) g[k] = at(v);
  if (!g["fg-2"]) { const [fl, fc, fh] = oklch(g.fg), [ml] = oklch(g.muted); g["fg-2"] = fromOklch(fl + (ml - fl) * 0.4, fc, fh); }
  // text keeps >= 4.5:1 on every background it sits on
  const bgs = [g.paper, g.surface, g.raise, g.hl], dir = mode === "dark" ? 1 : -1;
  for (const k of ["fg", "fg-2", "muted"]) { const [L, C, H] = oklch(g[k]); if (Math.min(...bgs.map((b) => contrast(g[k], b))) < LIMITS.text + 0.05) g[k] = snapContrast(L, C, H, bgs, LIMITS.text + 0.1, dir); }
  // pattern colours (Midori-style): dots a quiet tint of the text colour; the graph grid a faint grey-blue, ~1.25:1
  const [sl] = oklch(g.surface), [, , th] = oklch(g.fg), step = (need: number, C: number, H: number) => snapContrast(sl, C, H, [g.surface], need, dir);
  g["pattern-dot"] ||= step(mode === "dark" ? 1.35 : 1.3, 0.012, th);
  g["pattern-grid"] ||= step(1.25, 0.014, 195);
  return g as PaperTokens;
}
export const PAPERS: Paper[] = [
  // Soft (warm) backgrounds
  { name: "warm", label: "Warm", tone: "soft", blurb: "Warm paper by day, graphite by night. The default.", light: derivePaper("light", WARM_LIGHT), dark: derivePaper("dark", GRAPHITE) },
  { name: "cream", label: "Cream", tone: "soft", blurb: "Notebook cream with carbon text (Midori-matched); amber dusk at night.",
    light: derivePaper("light", { paper: "#f2ecdd", surface: "#f7f2e6", fg: "#1d1b18", muted: "#6b6255", "pattern-dot": "#d4d4c6", "pattern-grid": "#d6dcd6" }),
    dark: derivePaper("dark", { paper: "#16130d", surface: "#211c13", raise: "#2a2418", fg: "#f1e4c4", muted: "#b5a682", "pattern-dot": "#3a372c", "pattern-grid": "#343b37" }) },
  // Bold (cold) backgrounds
  { name: "frost", label: "Frost", tone: "bold", blurb: "Cool white by day, slate by night.", light: derivePaper("light", { paper: "#f3f5f8", surface: "#ffffff", fg: "#0e1217", muted: "#5b6470", "pattern-dot": "#d5dbe3" }),
    dark: derivePaper("dark", { paper: "#0e1115", surface: "#161a20", fg: "#e9edf2", muted: "#98a2ae", "pattern-dot": "#262c35" }) },
  { name: "steel", label: "Steel", tone: "bold", blurb: "Steel grey-blue by day, deep-sea navy (Shin-kai) by night.", light: derivePaper("light", { paper: "#e9edf2", surface: "#f6f8fb", fg: "#101722", muted: "#55606e", "pattern-dot": "#cfd6df" }),
    dark: derivePaper("dark", { paper: "#101722", surface: "#18212f", fg: "#e6ebf2", muted: "#94a1ab", "pattern-dot": "#26324a" }) },
];
/** The background a tone starts on (Soft: warm, Bold: frost); any paper can still be picked. */
export const toneDefaultPaper = (tone: Tone) => PAPERS.find((p) => p.tone === tone)!.name;

/** Midori graph paper: one 14px tile with a horizontal and a vertical 1px segment that stop 1.75px short of each crossing,
 *  so the squares never touch. Literal colour (a data URI can't read CSS variables). */
export const gridTile = (color: string, cell = 14, gap = 1.75) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${cell}' height='${cell}' shape-rendering='crispEdges'><path d='M${gap} .5H${cell - gap}M.5 ${gap}V${cell - gap}' stroke='${color}' stroke-width='1' fill='none'/></svg>`)}")`;
const LIGHT_SEL = (s: string) => [`@media (prefers-color-scheme: light) { :root${s}:not([data-theme="dark"]) {`, `:root${s}[data-theme="light"] {`];
const DARK_SEL = (s: string) => [`@media (prefers-color-scheme: dark) { :root${s}:not([data-theme="light"]) {`, `:root${s}[data-theme="dark"] {`];
const twice = (sels: string[], body: string) => [sels[0], `  ${body}`, "} }", sels[1], `  ${body}`, "}"]; // multi-line: scripts/registry.ts reads blocks line by line
/** papers.css: every paper's tokens per mode, the pattern dot colours, and the pattern rules. */
export function papersCss(): string {
  const out = ["/* Chartreuse backgrounds: data-paper=\"" + PAPERS.map((p) => p.name).join("|") + "\" and data-pattern=\"" + PATTERNS.join("|") + "\" on <html>. Load after the theme. */"];
  for (const p of PAPERS) {
    const decl = (t: PaperTokens) => [...PAPER_TOKENS, ...PATTERN_TOKENS].map((k) => `--${k}: ${(t as Record<string, string>)[k]};`).join(" ") + ` --pattern-grid-tile: ${gridTile(t["pattern-grid"])};`;
    out.push(`/* ${p.name}: ${p.blurb} */`, `:root[data-paper="${p.name}"] {`, `  ${decl(p.dark)}`, "}", ...twice(LIGHT_SEL(`[data-paper="${p.name}"]`), decl(p.light)));
  }
  out.push(
    `/* patterns: drawn with CSS backgrounds, never inside a chart; dots ~1.1px every 16px; graph squares 14px whose lines stop short of each crossing */`,
    `:root { --pattern-dot: color-mix(in oklab, var(--fg) 14%, var(--surface)); --pattern-grid: color-mix(in oklab, var(--fg) 12%, var(--surface)); }`,
    `:root[data-pattern="page-dots"] body { background-image: radial-gradient(circle, var(--pattern-dot) 0 1.1px, transparent 1.4px); background-size: 16px 16px; }`,
    `:root[data-pattern="card-dots"] .cr-card, :root[data-pattern="card-dots"] .cr-frame { background-image: radial-gradient(circle, var(--pattern-dot) 0 1.1px, transparent 1.4px); background-size: 16px 16px; }`,
    `:root[data-pattern="graph"] .cr-card, :root[data-pattern="graph"] .cr-frame { background-image: linear-gradient(var(--pattern-grid) 1px, transparent 1px), linear-gradient(90deg, var(--pattern-grid) 1px, transparent 1px); background-size: 14px 14px; }`,
    `:root[data-pattern="graph"][data-paper] .cr-card, :root[data-pattern="graph"][data-paper] .cr-frame { background-image: var(--pattern-grid-tile); background-size: auto; }`, "");
  return out.join("\n");
}

export type PaperRow = { theme: string; paper: string; tone: Tone; mode: Mode; fill: number; line: number; cvd: number; normal: number; text: number; pairs?: number; pairsNeed?: number; highlight?: number };
/** One token set moved onto a paper: the paper's page and text tokens, and inks deepened (or lightened in dark) only as
 *  far as the paper needs: lines >= 3:1, fills at the tone's floor. `inks` holds just the ink tokens. */
export function onPaper(t: Tokens, paper: Paper, mode: Mode): { tokens: Tokens; inks: Record<string, string>; changed: boolean } {
  const surf = paper[mode].surface, dir = mode === "dark" ? 1 : -1, floor = t.tone === "bold" ? LIMITS.bold : LIMITS.soft;
  const inks: Record<string, string> = {}; let changed = false;
  inksOf(t).forEach((k) => {
    let fill = t[k]!, line = t[lineOf(k)] || fill;
    if (contrast(fill, surf) < floor) { const [L, C, H] = oklch(fill); fill = snapContrast(L, C, H, [surf], floor + 0.05, dir); }
    if (contrast(line, surf) < LIMITS.line) { const [L, C, H] = oklch(line); line = snapContrast(L, C, H, [surf], LIMITS.line + 0.05, dir); }
    if (fill !== t[k] || line !== (t[lineOf(k)] || t[k])) changed = true;
    inks[k] = fill; inks[lineOf(k)] = line;
  });
  // brand and error colours: re-snapped only where they passed on the theme's own page and fail on this paper
  const pg = [paper[mode].paper, paper[mode].surface], was = (c: string) => Math.min(contrast(c, t.paper), contrast(c, t.surface)) >= LIMITS.text;
  for (const k of ["brand", "brand-2", "fail"] as const) if (t[k] && was(t[k]) && Math.min(...pg.map((b) => contrast(t[k], b))) < LIMITS.text) {
    const [L, C, H] = oklch(t[k]); inks[k] = snapContrast(L, C, H, pg, LIMITS.text + 0.1, dir); changed = true;
    if (k === "brand" && contrast(t["brand-ink"], inks.brand) < LIMITS.text) inks["brand-ink"] = [paper[mode].surface, paper[mode].fg, "#ffffff", "#111111"].sort((a, b) => contrast(b, inks.brand) - contrast(a, inks.brand))[0];
  }
  const own: Record<string, string> = {};
  for (const k of PAPER_TOKENS) own[k] = paper[mode][k];
  const moved = { ...t, ...own, ...inks } as Tokens;
  if (has(t, HIGHLIGHT_TOKENS)) for (const [k, v] of Object.entries(highlights(moved, mode))) if (v !== (t as Record<string, string>)[k]) { inks[k] = v; (moved as Record<string, string>)[k] = v; changed = true; }
  return { tokens: moved, inks, changed };
}
/** Per-paper overrides for a theme, so its line shades stay >= 3:1 (and fills at the tone's floor) on every paper; and
 *  the matrix of what each combination measures after the overrides. */
export function paperOverrides(th: ToneSets & { name: string; tone?: Tone }): { css: string; rows: PaperRow[] } {
  const def: Tone = th.tone === "bold" ? "bold" : "soft", other: Tone = def === "soft" ? "bold" : "soft";
  const css: string[] = [], rows: PaperRow[] = [];
  for (const p of PAPERS) for (const mode of MODES) {
    const moved = Object.fromEntries(TONES.map((tone) => [tone, onPaper({ ...th[tone][mode], tone }, p, mode)])) as Record<Tone, ReturnType<typeof onPaper>>;
    for (const tone of TONES) {
      const cs = checkSet(moved[tone].tokens, mode), v = (id: string) => cs.find((c) => c.id === id)!.value;
      const pr = cs.find((c) => c.id === "pairs"), hc = cs.find((c) => c.id === "highlight");
      rows.push({ theme: th.name, paper: p.name, tone, mode, fill: v("fill-contrast"), line: v("line-contrast"), cvd: Math.min(v("cvd-protan"), v("cvd-deutan")), normal: v("normal"), text: v("text-contrast"),
        ...(pr ? { pairs: pr.value, pairsNeed: pr.need } : {}), ...(hc ? { highlight: hc.value } : {}) });
    }
    if (!TONES.some((tone) => moved[tone].changed)) continue;
    for (const tone of [def, other]) {
      const sel = `[data-paper="${p.name}"]${tone === other ? `[data-tone="${other}"]` : ""}`;
      css.push(...twice(mode === "light" ? LIGHT_SEL(sel) : DARK_SEL(sel), Object.entries(moved[tone].inks).map(([k, v]) => `--${k}: ${v};`).join(" ")));
    }
  }
  return { css: css.length ? `/* line shades (and fills where the tone needs it) kept readable on each paper */\n${css.join("\n")}\n` : "", rows };
}
/** A theme's four sets moved onto one paper (the CLI's --paper: the file then stands alone on that paper). */
export function themeOnPaper(th: ToneSets, paperName: string): ToneSets {
  const p = PAPERS.find((x) => x.name === paperName); if (!p) throw new Error(`No paper "${paperName}". Papers: ${PAPERS.map((x) => x.name).join(", ")}.`);
  return Object.fromEntries(TONES.map((tone) => [tone, Object.fromEntries(MODES.map((m) => [m, onPaper({ ...th[tone][m], tone }, p, m).tokens]))])) as ToneSets;
}
