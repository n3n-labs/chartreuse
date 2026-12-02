// Build and check the ready-made themes. Every theme has two tones (Soft and Bold), each in dark and light.
//   src/themes/<name>.css    every preset; iroshizuku is hand-set below, the rest are generated from one seed palette each
//   public/themes/<name>.css the same files, served by the site (and fetched by the CLI when it runs outside the repo)
//   src/theme.css            its token region (between the tokens:start/end comments) is rewritten from iroshizuku
//   cli/themegen.mjs         src/lib/themegen.ts with its types stripped, so the plain-JS CLI can import it
// Fails (exit 1) if any preset fails a check. Iroshizuku keeps Neha's chosen brand green, whose light-mode contrast is
// short of 4.5:1, so for it those two checks are warnings.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import * as nodeModule from "node:module";
import { makeTheme, parseThemeCss, checkTheme, themeCss, fontImport, formatReport, paperOverrides, papersCss, PAPERS, type ThemeOptions, type Tokens, type ToneSets, type PaperRow } from "../src/lib/themegen.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "src", "themes"), PUB = join(ROOT, "public", "themes"), SITE_CSS = join(ROOT, "src", "theme.css");
export const LENIENT: Record<string, string[]> = { iroshizuku: ["brand-contrast", "brand-ink"] };

// Iroshizuku, hand-set (Neha): graphite dark, warm paper light. Soft light fills are her original pastels; their line
// shades, and Bold's light inks, are the same hues deepened to 3:1. Dark inks are already well over 3:1 and serve both tones.
const IRO_BASE = {
  dark: { paper: "#1a1714", surface: "#211d19", raise: "#2a2520", fg: "#ede6da", "fg-2": "#cfc6b8", muted: "#a39a8c", grid: "#2c2823", line: "#39322b", rest: "#4d463d", hl: "#29241f",
    fail: "#f08a86", brand: "#b5d44a", "brand-ink": "#1a1714", "brand-2": "#3fbfa6", grain: ".07" },
  light: { paper: "#f6f3ec", surface: "#fbf9f4", raise: "#fffdf8", fg: "#1f1c18", "fg-2": "#4a443c", muted: "#6f675c", grid: "#e3ddd0", line: "#d8d0c0", rest: "#d6cebf", hl: "#efe9dc",
    fail: "#b32a28", brand: "#5f8a14", "brand-ink": "#fbf9f4", "brand-2": "#037261", grain: ".045" },
};
const IRO_FONTS = { "f-display": '"Bricolage Grotesque", "Hanken Grotesk", system-ui, sans-serif', "f-body": '"Hanken Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif', "f-mono": '"Geist Mono", ui-monospace, Menlo, monospace', r: "18px" };
const IRO_INKS = {
  dark: ["#708ce8", "#d27831", "#0eaa91", "#9c7edd", "#b98a07", "#d56a8e"],
  softLight: ["#84a0f6", "#e38d4f", "#16bfa4", "#ad92ec", "#cb9d33", "#e680a1"],
  boldLight: ["#728de2", "#d07c3d", "#23a28c", "#9d82db", "#b68a1c", "#d67192"],
};
function iroSet(tone: "soft" | "bold", mode: "dark" | "light"): Tokens {
  const fills = mode === "dark" ? IRO_INKS.dark : tone === "soft" ? IRO_INKS.softLight : IRO_INKS.boldLight;
  const lines = mode === "dark" ? IRO_INKS.dark : IRO_INKS.boldLight;
  const t: Record<string, string> = { ...IRO_BASE[mode], ...IRO_FONTS, tone };
  fills.forEach((c, i) => { t[`c${i + 1}`] = c; t[`c${i + 1}-line`] = lines[i]; });
  return t as unknown as Tokens;
}
export function iroshizuku() {
  const sets: ToneSets = { soft: { dark: iroSet("soft", "dark"), light: iroSet("soft", "light") }, bold: { dark: iroSet("bold", "dark"), light: iroSet("bold", "light") } };
  const imports = [fontImport(["Bricolage Grotesque", "Hanken Grotesk", "Geist Mono"])];
  return themeCss({ ...sets, name: "iroshizuku", tone: "soft", imports, comment: "chartreuse theme: iroshizuku · The default: graphite dark, warm paper light, Iroshizuku inks." });
}

// One seed palette (and paper tint and type) per theme; makeTheme generates both tones from it and makes every set pass.
export const PRESETS: (ThemeOptions & { blurb: string })[] = [
  { name: "newsprint", blurb: "Warm newsprint, serif type, inky blue and oxide red.", brand: ["#1d4e89", "#b23a2a"], neutral: { hue: 85, chroma: 0.014 }, inkChroma: 0.11, radius: 4,
    fonts: { display: "Playfair Display", body: "Source Serif 4", mono: "IBM Plex Mono" } },
  { name: "mono", blurb: "Pure greys, monospaced headings, one signal orange.", brand: ["#ff5a1f"], neutral: { hue: 0, chroma: 0 }, inkChroma: 0.13, radius: 2,
    fonts: { display: "Space Mono", body: "IBM Plex Sans", mono: "Space Mono" } },
  { name: "neon", blurb: "Deep violet night with electric magenta, cyan and lime.", brand: ["#ff2bd6", "#00e5ff", "#c6ff00"], neutral: { hue: 290, chroma: 0.03, darkShift: -0.05 }, inkChroma: 0.2, radius: 14,
    fonts: { display: "Space Grotesk", body: "Space Grotesk", mono: "JetBrains Mono" } },
  { name: "sorbet", blurb: "Peach, lemon and mint on a warm cream, round and friendly.", brand: ["#ff8a65", "#f2c14e", "#4cbf8f"], neutral: { hue: 60, chroma: 0.014 }, inkChroma: 0.13, radius: 24,
    fonts: { display: "Nunito", body: "Nunito", mono: "DM Mono" } },
  { name: "blueprint", blurb: "Drafting-table blue paper, cyan lines, technical type.", brand: ["#4fc3f7"], neutral: { hue: 250, chroma: 0.045, darkShift: 0.02, lightShift: -0.01 }, inkChroma: 0.13, radius: 6,
    fonts: { display: "Archivo", body: "Archivo", mono: "DM Mono" } },
];

function main() {
  mkdirSync(OUT, { recursive: true }); mkdirSync(PUB, { recursive: true });
  const files: Record<string, string> = { iroshizuku: iroshizuku() };
  for (const p of PRESETS) { const t = makeTheme(p); files[t.name] = t.css.replace(/\/\* chartreuse theme: [^*]*\*\//, `/* chartreuse theme: ${t.name} · ${p.blurb} */`); }
  const matrix: PaperRow[] = [];
  files.iroshizuku += paperOverrides(parseThemeCss(files.iroshizuku)).css; // makeTheme's css already carries its overrides
  for (const css of Object.values(files)) matrix.push(...paperOverrides(parseThemeCss(css)).rows);
  let bad = 0;
  for (const [name, css] of Object.entries(files)) {
    const r = checkTheme(parseThemeCss(css), LENIENT[name] || []); // check the file as written, not the object that made it
    const warns = r.checks.filter((c) => c.level === "warn"), fails = r.checks.filter((c) => c.level === "fail");
    console.log(`${name.padEnd(10)} ${fails.length ? "FAIL" : "pass"}  ` + Object.entries(r.worst).map(([k, w]) => `${k}: cvd ${w.cvd} normal ${w.normal} fill ${w.fill} line ${w.line} text ${w.text}`).join(" | ")
      + (warns.length ? `  · warnings: ${[...new Set(warns.map((w) => `${w.mode} ${w.id} ${w.value}`))].join(", ")}` : ""));
    if (fails.length) { bad++; console.log(formatReport(r)); }
    writeFileSync(join(OUT, `${name}.css`), css); writeFileSync(join(PUB, `${name}.css`), css);
  }
  writeFileSync(join(OUT, "papers.css"), papersCss()); writeFileSync(join(PUB, "papers.css"), papersCss());
  console.log("\ntheme × paper × tone × mode after overrides: min fill, min line, min CVD ΔE, normal ΔE, text");
  for (const r of matrix) if (r.line < 3 || r.fill < (r.tone === "bold" ? 3 : 2) || r.cvd < 8 || r.normal < 15 || r.text < 4.5) { bad++; console.log(`FAIL ${JSON.stringify(r)}`); }
  for (const t of Object.keys(files)) console.log(`${t.padEnd(10)} ` + PAPERS.map((p) => p.name + " " + ["soft", "bold"].map((tn) => ["light", "dark"].map((m) => { const r = matrix.find((x) => x.theme === t && x.paper === p.name && x.tone === tn && x.mode === m)!; return `${tn[0]}${m[0]} ${r.fill}/${r.line}/${r.text}`; }).join(" ")).join(" ")).join(" | "));
  for (const f of readdirSync(OUT)) if (f.endsWith(".css") && f !== "papers.css" && !files[f.slice(0, -4)]) console.log(`note: src/themes/${f} is not a preset any more; move it out`);
  writeFileSync(join(PUB, "index.json"), JSON.stringify({ default: "iroshizuku", tone: "soft", tones: ["soft", "bold"], themes: Object.keys(files).map((n) => ({ name: n, url: `/themes/${n}.css` })), papers: PAPERS.map((p) => ({ name: p.name, tone: p.tone, blurb: p.blurb })), papersUrl: "/themes/papers.css" }, null, 2));
  // the site's own tokens are Iroshizuku's: rewrite them between the markers in src/theme.css
  const site = readFileSync(SITE_CSS, "utf8"), a = "/* tokens:start", b = "/* tokens:end */";
  if (!site.includes(a) || !site.includes(b)) throw new Error("src/theme.css has no tokens:start / tokens:end markers");
  const body = files.iroshizuku.split("\n").filter((l) => !l.startsWith("@import") && !l.startsWith("/*")).join("\n").trim();
  writeFileSync(SITE_CSS, site.slice(0, site.indexOf(a)) + `${a} (generated by scripts/themes.ts from the iroshizuku preset: edit it there) */\n${body}\n` + site.slice(site.indexOf(b)));
  const ts = readFileSync(join(ROOT, "src", "lib", "themegen.ts"), "utf8");
  writeFileSync(join(ROOT, "cli", "themegen.mjs"), `// GENERATED by scripts/themes.ts from src/lib/themegen.ts (types stripped). Do not edit; run npm run themes.\n${(nodeModule as unknown as { stripTypeScriptTypes: (s: string) => string }).stripTypeScriptTypes(ts)}`);
  console.log(`${Object.keys(files).length} themes in src/themes and public/themes · src/theme.css tokens · cli/themegen.mjs`);
  if (bad) process.exit(1);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
