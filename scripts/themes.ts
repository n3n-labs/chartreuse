// Build and check the ready-made themes. Every theme has two tones (Soft and Bold), each in dark and light.
//   src/themes/<name>.css    every preset; iroshizuku is hand-set below, the rest are generated from one seed palette each
//   public/themes/<name>.css the same files, served by the site (and fetched by the CLI when it runs outside the repo)
//   src/theme.css            its token region (between the tokens:start/end comments) is rewritten from iroshizuku
//   cli/themegen.mjs         src/lib/themegen.ts with its types stripped, so the plain-JS CLI can import it
// Fails (exit 1) if any preset fails a check. Iroshizuku uses the first ink (Kon-peki) for actions.
// small brand text uses --brand-text (theme.css), a darker mix that stays readable on paper.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as nodeModule from "node:module";
import { makeTheme, parseThemeCss, checkTheme, themeCss, fontImport, formatReport, paperOverrides, papersCss, fontTokens, themeFamilies, highlights, fromOklch, LIMITS, PAPERS, type ThemeOptions, type Tokens, type ToneSets, type PaperRow, type Fonts } from "../src/lib/themegen.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "src", "themes"), PUB = join(ROOT, "public", "themes"), SITE_CSS = join(ROOT, "src", "theme.css");
export const LENIENT: Record<string, string[]> = {};

// Iroshizuku, hand-set (Neha): graphite dark, warm paper light. Soft light fills are her original pastels; their line
// shades, and Bold's light inks, are the same hues deepened to 3:1. Dark inks are already well over 3:1 and serve both tones.
// c1 sits on Kon-peki's hue (OKLCH H 256, her favourite ink, true colour #2c66af) at each variant's own L and C;
// the light line shade is nudged L .660 -> .655 (#5a94e1 -> #5892df) to clear 3:1 on the surface.
// c7 is the old c1, the Ajisai-close periwinkle (dark #708ce8, Soft light #84a0f6, light line #728de2, OKLCH H 269), kept
// beside Kon-peki c1, a little darker than c1: OKLCH H ~271,
// C .14 dark / .13 light. Dark #576dc6 (L .56, both tones); Soft light fill #6a80d4 (L .62). The light line shade and Bold
// light fill #586cbf take the same hue and chroma at L .555: at the fill's L .62 the line sat too close to c1's line for
// colour-blind readers (c1's line deepens on cream), and .555 is the first step that clears ΔE 8 there. Papers, highlights
// follow from the generator. Colour-blind readers get ΔE >= 8 from c1 (checked); under normal vision c7-c1 is ΔE 8.7-10.6,
// short of 15, so the "seventh" check reports it as a warning (series 7 sits next to c6, which it clears in full).
// the brand is the real chartreuse in both modes (Neha, 11 Dec), never the first ink: a build used to turn it blue
const IRO_BRAND = "#b5d44a";
const IRO_BASE = {
  dark: { paper: "#1a1714", surface: "#211d19", raise: "#2a2520", fg: "#ede6da", "fg-2": "#cfc6b8", muted: "#a39a8c", grid: "#2c2823", line: "#39322b", rest: "#4d463d", hl: "#29241f",
    fail: "#f08a86", "brand-ink": "#1a1714", "brand-2": "#3fbfa6", grain: ".07" },
  light: { paper: "#f6f3ec", surface: "#fbf9f4", raise: "#fffdf8", fg: "#1f1c18", "fg-2": "#4a443c", muted: "#6f675c", grid: "#e3ddd0", line: "#d8d0c0", rest: "#d6cebf", hl: "#efe9dc",
    fail: "#b32a28", "brand-ink": "#1a1714", "brand-2": "#037261", grain: ".045" },
};
const IRO_INKS = {
  dark: ["#5493e6", "#d27831", "#0eaa91", "#9c7edd", "#b98a07", "#d56a8e", "#576dc6"],
  softLight: ["#6ca7f5", "#e38d4f", "#16bfa4", "#ad92ec", "#cb9d33", "#e680a1", "#6a80d4"],
  boldLight: ["#5892df", "#d07c3d", "#23a28c", "#9d82db", "#b68a1c", "#d67192", "#586cbf"],
};
function iroSet(tone: "soft" | "bold", mode: "dark" | "light"): Tokens {
  const fills = mode === "dark" ? IRO_INKS.dark : tone === "soft" ? IRO_INKS.softLight : IRO_INKS.boldLight;
  const lines = mode === "dark" ? IRO_INKS.dark : IRO_INKS.boldLight;
  const t: Record<string, string> = { ...IRO_BASE[mode], brand: IRO_BRAND, ...fontTokens(tone), r: "18px", tone };
  fills.forEach((c, i) => { t[`c${i + 1}`] = c; t[`c${i + 1}-line`] = lines[i]; });
  return { ...t, ...highlights(t as unknown as Tokens, mode) } as unknown as Tokens;
}
export function iroshizuku() {
  const sets: ToneSets = { soft: { dark: iroSet("soft", "dark"), light: iroSet("soft", "light") }, bold: { dark: iroSet("bold", "dark"), light: iroSet("bold", "light") } };
  const imports = [fontImport(themeFamilies())];
  return themeCss({ ...sets, name: "iroshizuku", tone: "soft", imports, comment: "chartreuse theme: iroshizuku · The default: graphite dark, warm paper light, Iroshizuku inks." });
}

// Ink, hand-set: black and white, true ink on paper. No hue in any token (OKLCH chroma 0). Its own paper is neutral:
// light #f2f2f2 page, #fafafa card, #161616 text; dark #111111 page, #181818 card, #ededed text. Six grey levels, evenly
// spaced in OKLab lightness between the strongest (near-black on light, near-white on dark) and the weakest that still
// keeps the tone's floor on the hardest paper (cream), so no paper needs an override that would close the gaps:
//   level:   0 (strongest) 1 2 3 4 5 (weakest)
//   inks:    c1 = 0 solid, c2 = 3 solid, c3 = 5 solid, c4 = 1 hatch, c5 = 4 dots, c6 = 2 cross-hatch
// The three solids are >= 2 levels apart (ΔE >= 16, lightness alone); the patterned inks sit in the gaps and carry a
// pattern on fills and a dash on lines, so any two inks one level apart (ΔE ~8-9) differ in pattern too. Neighbours
// (c1-c2 … c5-c6) are all >= 2 levels apart, so the plain neighbour checks pass at full strength.
const INK_BAND: Record<"soft" | "bold", Record<"dark" | "light", [number, number]>> = {
  bold: { light: [0.2, 0.632], dark: [0.955, 0.54] },  // 3:1 on cream light needs L <= .641; on steel dark L >= .527
  soft: { light: [0.325, 0.743], dark: [0.87, 0.445] }, // 2:1 on cream light needs L <= .749; on steel dark L >= .430
};
const INK_LEVEL = [0, 3, 5, 1, 4, 2];
export const INK_ENCODING = { "c4-pattern": "url(#cr-hatch-4)", "c5-pattern": "url(#cr-dots-5)", "c6-pattern": "url(#cr-cross-6)", "c4-dash": "6 3", "c5-dash": "1.5 3", "c6-dash": "8 3 2 3" };
const INK_BASE = {
  dark: { paper: "#111111", surface: "#181818", raise: "#1f1f1f", fg: "#ededed", "fg-2": "#c4c4c4", muted: "#9a9a9a", grid: "#242424", line: "#2e2e2e", rest: "#454545", hl: "#222222",
    fail: "#f5f5f5", brand: "#ededed", "brand-ink": "#111111", "brand-2": "#b0b0b0", grain: ".07" },
  light: { paper: "#f2f2f2", surface: "#fafafa", raise: "#fdfdfd", fg: "#161616", "fg-2": "#3d3d3d", muted: "#636363", grid: "#e2e2e2", line: "#d4d4d4", rest: "#cdcdcd", hl: "#eaeaea",
    fail: "#161616", brand: "#161616", "brand-ink": "#fafafa", "brand-2": "#4a4a4a", grain: ".045" },
};
const INK_FONTS: Fonts = {};
const grey = (tone: "soft" | "bold", mode: "dark" | "light") => { const [a, b] = INK_BAND[tone][mode]; return INK_LEVEL.map((lv) => fromOklch(a + ((b - a) * lv) / 5, 0, 0)); };
function inkSet(tone: "soft" | "bold", mode: "dark" | "light"): Tokens {
  const fills = grey(tone, mode), lines = grey("bold", mode); // Soft's line shades are Bold's greys, as in every theme
  const t: Record<string, string> = { ...INK_BASE[mode], ...fontTokens(tone, INK_FONTS), r: "4px", tone, ...INK_ENCODING };
  fills.forEach((c, i) => { t[`c${i + 1}`] = c; t[`c${i + 1}-line`] = lines[i]; });
  return { ...t, ...highlights(t as unknown as Tokens, mode) } as unknown as Tokens;
}
export function ink() {
  const sets: ToneSets = { soft: { dark: inkSet("soft", "dark"), light: inkSet("soft", "light") }, bold: { dark: inkSet("bold", "dark"), light: inkSet("bold", "light") } };
  return themeCss({ ...sets, name: "ink", tone: "soft", imports: [fontImport(themeFamilies(INK_FONTS))], comment: "chartreuse theme: ink · Black and white: true ink on paper, greys in measured steps, patterns where grey runs out." });
}

// One seed palette (and paper tint) per theme; makeTheme generates both tones from it and makes every set pass. Fonts come
// from the tone (Soft: Inter display / Hanken Grotesk / Geist Mono; Bold: Geist / Geist / Geist Mono) except where the type
// is the theme's point and its blurb says so: newsprint (serif), mono (monospaced headings), blueprint (technical type).
export const PRESETS: (ThemeOptions & { blurb: string })[] = [
  { name: "newsprint", blurb: "Warm newsprint, serif type, inky blue and oxide red.", brand: ["#1d4e89", "#b23a2a"], neutral: { hue: 85, chroma: 0.014 }, inkChroma: 0.11, radius: 4,
    fonts: { display: "Playfair Display", body: "Source Serif 4", mono: "IBM Plex Mono" } },
  { name: "mono", blurb: "Pure greys, monospaced headings, one signal orange.", brand: ["#ff5a1f"], neutral: { hue: 0, chroma: 0 }, inkChroma: 0.13, radius: 2,
    fonts: { display: "Space Mono", body: "IBM Plex Sans", mono: "Space Mono" } },
  { name: "neon", blurb: "Deep violet night with electric magenta, cyan and lime.", brand: ["#ff2bd6", "#00e5ff", "#c6ff00"], neutral: { hue: 290, chroma: 0.03, darkShift: -0.05 }, inkChroma: 0.2, radius: 14 },
  { name: "nebula", blurb: "Indigo night HUD: violet, magenta and pink inks lit with a soft glow, gradient fills and gentle shadows.", brand: ["#8b5cf6", "#e040fb", "#ff4d9d"], neutral: { hue: 288, chroma: 0.04, darkShift: -0.045 }, inkChroma: 0.19, radius: 12,
    fx: { // depth from light, not perspective (docs/theme-format.md, src/lib/lines.ts)
      dark: { "fx-glow": "3 0.55", "fx-gradient": "0.26 0 0.6", "fx-shadow": "2 4 0.55", "fx-panel": "inset 0 0 0 1px #8b5cf63d, inset 0 0 28px -8px #a855f740, 0 10px 26px -16px #000000d9" },
      light: { "fx-glow": "2 0.3", "fx-gradient": "0.14 0.05 0.5", "fx-shadow": "1.5 3 0.2", "fx-panel": "inset 0 0 0 1px #7c3aed29, inset 0 0 22px -10px #a855f724, 0 8px 20px -14px #4c1d954d" } } },
  { name: "sorbet", blurb: "Peach, lemon and mint on a warm cream, round and friendly.", brand: ["#ff8a65", "#f2c14e", "#4cbf8f"], neutral: { hue: 60, chroma: 0.014 }, inkChroma: 0.13, radius: 24 },
  { name: "blueprint", blurb: "Drafting-table blue paper, cyan lines, technical type.", brand: ["#4fc3f7"], neutral: { hue: 250, chroma: 0.045, darkShift: 0.02, lightShift: -0.01 }, inkChroma: 0.13, radius: 6,
    fonts: { display: "Archivo", body: "Archivo", mono: "DM Mono" } },
];

function main() {
  mkdirSync(OUT, { recursive: true }); mkdirSync(PUB, { recursive: true });
  const files: Record<string, string> = { iroshizuku: iroshizuku(), ink: ink() };
  for (const p of PRESETS) { const t = makeTheme(p); files[t.name] = t.css.replace(/\/\* chartreuse theme: [^*]*\*\//, `/* chartreuse theme: ${t.name} · ${p.blurb} */`); }
  const matrix: PaperRow[] = [];
  for (const n of ["iroshizuku", "ink"]) files[n] += paperOverrides(parseThemeCss(files[n])).css; // makeTheme's css already carries its overrides
  for (const css of Object.values(files)) matrix.push(...paperOverrides(parseThemeCss(css)).rows);
  let bad = 0;
  for (const [name, css] of Object.entries(files)) {
    const r = checkTheme(parseThemeCss(css), LENIENT[name] || []); // check the file as written, not the object that made it
    const warns = r.checks.filter((c) => c.level === "warn"), fails = r.checks.filter((c) => c.level === "fail");
    console.log(`${name.padEnd(10)} ${fails.length ? "FAIL" : "pass"}  ` + Object.entries(r.worst).map(([k, w]) => `${k}: cvd ${w.cvd} normal ${w.normal} fill ${w.fill} line ${w.line} text ${w.text}${w.pairs != null ? ` pairs ${w.pairs}` : ""}${w.highlight != null ? ` hl ${w.highlight}` : ""}`).join(" | ")
      + (warns.length ? `  · warnings: ${[...new Set(warns.map((w) => `${w.mode} ${w.id} ${w.value}`))].join(", ")}` : ""));
    if (fails.length) { bad++; console.log(formatReport(r)); }
    writeFileSync(join(OUT, `${name}.css`), css); writeFileSync(join(PUB, `${name}.css`), css);
  }
  writeFileSync(join(OUT, "papers.css"), papersCss()); writeFileSync(join(PUB, "papers.css"), papersCss());
  console.log("\ntheme × paper × tone × mode after overrides: min fill, min line, min CVD ΔE, normal ΔE, text");
  for (const r of matrix) if (r.line < LIMITS.line || r.fill < LIMITS[r.tone] || r.cvd < LIMITS.cvd || r.normal < LIMITS.normal || r.text < LIMITS.text
    || (r.pairs != null && r.pairs < r.pairsNeed!) || (r.highlight != null && r.highlight < LIMITS.text)) { bad++; console.log(`FAIL ${JSON.stringify(r)}`); }
  for (const t of Object.keys(files)) console.log(`${t.padEnd(10)} ` + PAPERS.map((p) => p.name + " " + ["soft", "bold"].map((tn) => ["light", "dark"].map((m) => { const r = matrix.find((x) => x.theme === t && x.paper === p.name && x.tone === tn && x.mode === m)!; return `${tn[0]}${m[0]} ${r.fill}/${r.line}/${r.text}${r.pairs != null ? `/p${r.pairs}` : ""}`; }).join(" ")).join(" ")).join(" | "));
  for (const f of readdirSync(OUT)) if (f.endsWith(".css") && f !== "papers.css" && !files[f.slice(0, -4)]) console.log(`note: src/themes/${f} is not a preset any more; move it out`);
  writeFileSync(join(PUB, "index.json"), JSON.stringify({ default: "iroshizuku", tone: "soft", tones: ["soft", "bold"], themes: Object.keys(files).map((n) => ({ name: n, url: `/themes/${n}.css` })), papers: PAPERS.map((p) => ({ name: p.name, tone: p.tone, blurb: p.blurb })), papersUrl: "/themes/papers.css" }, null, 2));
  // the site's own tokens are Iroshizuku's: rewrite them between the markers in src/theme.css
  const site = readFileSync(SITE_CSS, "utf8"), a = "/* tokens:start", b = "/* tokens:end */";
  if (!site.includes(a) || !site.includes(b)) throw new Error("src/theme.css has no tokens:start / tokens:end markers");
  const body = files.iroshizuku.split("\n").filter((l) => !l.startsWith("@import") && !l.startsWith("/*")).join("\n").trim();
  writeFileSync(SITE_CSS, site.slice(0, site.indexOf(a)) + `${a} (generated by scripts/themes.ts from the iroshizuku preset: edit it there) */\n${body}\n` + site.slice(site.indexOf(b)));
  const ts = readFileSync(join(ROOT, "src", "lib", "themegen.ts"), "utf8");
  writeFileSync(join(ROOT, "cli", "themegen.mjs"), `// GENERATED by scripts/themes.ts from src/lib/themegen.ts (types stripped). Do not edit; run npm run themes.\n${(nodeModule as unknown as { stripTypeScriptTypes: (s: string) => string }).stripTypeScriptTypes(ts).replace(/[ \t]+$/gm, "")}`);
  console.log(`${Object.keys(files).length} themes in src/themes and public/themes · src/theme.css tokens · cli/themegen.mjs`);
  if (bad) process.exit(1);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
