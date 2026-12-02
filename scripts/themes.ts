// Build and check the ready-made themes.
//   src/themes/<name>.css   every preset (iroshizuku copies src/theme.css's tokens; the rest come from makeTheme)
//   public/themes/<name>.css the same files, served by the site (and fetched by the CLI when it runs outside the repo)
//   cli/themegen.mjs         src/lib/themegen.ts with its types stripped, so the plain-JS CLI can import it
// Fails (exit 1) if any preset fails a check. Iroshizuku is the one exception: it keeps Neha's chosen inks, so its known
// shortfalls (light-mode brand contrast) are reported as warnings.
// The registry (scripts/registry.ts) adds src/themes/*.css to the core item, so `npx chartreuse add` installs them.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { makeTheme, parseThemeCss, checkTheme, themeCss, formatReport, fontImport, type ThemeOptions } from "../src/lib/themegen.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "src", "themes"), PUB = join(ROOT, "public", "themes");
export const IROSHIZUKU_LENIENT = ["brand-contrast", "brand-ink"];

// The presets: brand seeds, neutral tint and type give each its personality; the generator makes every one pass.
export const PRESETS: (ThemeOptions & { blurb: string })[] = [
  { name: "newsprint", blurb: "Warm newsprint, serif type, inky blue and oxide red.", brand: ["#1d4e89", "#b23a2a"], neutral: { hue: 85, chroma: 0.014 }, inkChroma: 0.11, radius: 4,
    fonts: { display: "Playfair Display", body: "Source Serif 4", mono: "IBM Plex Mono" } },
  { name: "mono", blurb: "Pure greys, monospaced headings, one signal orange.", brand: ["#ff5a1f"], neutral: { hue: 0, chroma: 0 }, inkChroma: 0.13, radius: 2,
    fonts: { display: "Space Mono", body: "IBM Plex Sans", mono: "Space Mono" } },
  { name: "neon", blurb: "Deep violet night with electric magenta, cyan and lime.", brand: ["#ff2bd6", "#00e5ff", "#c6ff00"], neutral: { hue: 290, chroma: 0.03, darkShift: -0.05 }, inkChroma: 0.2, radius: 14,
    fonts: { display: "Space Grotesk", body: "Space Grotesk", mono: "JetBrains Mono" } },
  { name: "pastel", blurb: "Soft rose and sky, round corners, friendly type.", brand: ["#f4a6c1", "#a8d8ea"], neutral: { hue: 350, chroma: 0.012 }, inkChroma: 0.1, radius: 24,
    fonts: { display: "Nunito", body: "Nunito", mono: "DM Mono" } },
  { name: "blueprint", blurb: "Drafting-table blue paper, cyan lines, technical type.", brand: ["#4fc3f7"], neutral: { hue: 250, chroma: 0.045, darkShift: 0.02, lightShift: -0.01 }, inkChroma: 0.13, radius: 6,
    fonts: { display: "Archivo", body: "Archivo", mono: "DM Mono" } },
];

export function iroshizuku() {
  const t = parseThemeCss(readFileSync(join(ROOT, "src", "theme.css"), "utf8"));
  const imports = [fontImport(["Bricolage Grotesque", "Hanken Grotesk", "Geist Mono"])];
  return { name: "iroshizuku", dark: t.dark, light: t.light, imports, css: themeCss({ name: "iroshizuku", dark: t.dark, light: t.light, imports, comment: "chartreuse theme: iroshizuku · the default: graphite dark, warm paper light, lighter Iroshizuku inks" }) };
}

function main() {
  mkdirSync(OUT, { recursive: true }); mkdirSync(PUB, { recursive: true });
  const files: Record<string, string> = { iroshizuku: iroshizuku().css };
  for (const p of PRESETS) { const t = makeTheme(p); files[t.name] = t.css.replace(/\/\* chartreuse theme: [^*]*\*\//, `/* chartreuse theme: ${t.name} · ${p.blurb} */`); }
  let bad = 0;
  for (const [name, css] of Object.entries(files)) {
    const back = parseThemeCss(css); // validate the file as written, not the object that made it
    const r = checkTheme(back, name === "iroshizuku" ? IROSHIZUKU_LENIENT : []);
    const warns = r.checks.filter((c) => c.level === "warn"), fails = r.checks.filter((c) => c.level === "fail");
    console.log(`${name.padEnd(11)} ${fails.length ? "FAIL" : "pass"}  worst ΔE cvd ${r.worst.dark.cvd}/${r.worst.light.cvd} · normal ${r.worst.dark.normal}/${r.worst.light.normal} · ink contrast ${r.worst.dark.inkContrast}/${r.worst.light.inkContrast} · text ${r.worst.dark.text}/${r.worst.light.text} (dark/light)${warns.length ? ` · warnings: ${warns.map((w) => `${w.mode} ${w.id} ${w.value}`).join(", ")}` : ""}`);
    if (fails.length) { bad++; console.log(formatReport(r)); }
    writeFileSync(join(OUT, `${name}.css`), css); writeFileSync(join(PUB, `${name}.css`), css);
  }
  for (const f of readdirSync(OUT)) if (f.endsWith(".css") && !files[f.slice(0, -4)]) console.log(`note: src/themes/${f} is not a preset any more`);
  writeFileSync(join(PUB, "index.json"), JSON.stringify({ default: "iroshizuku", themes: Object.keys(files).map((n) => ({ name: n, blurb: PRESETS.find((p) => p.name === n)?.blurb ?? "The default: graphite dark, warm paper light, Iroshizuku inks.", url: `/themes/${n}.css` })) }, null, 2));
  const ts = readFileSync(join(ROOT, "src", "lib", "themegen.ts"), "utf8");
  writeFileSync(join(ROOT, "cli", "themegen.mjs"), `// GENERATED by scripts/themes.ts from src/lib/themegen.ts (types stripped). Do not edit; run npm run themes.\n${stripTypeScriptTypes(ts)}`);
  console.log(`${Object.keys(files).length} themes in src/themes and public/themes · cli/themegen.mjs written`);
  if (bad) process.exit(1);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
