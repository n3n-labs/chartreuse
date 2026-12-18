// Design tokens for agents (Neha, 11 Dec: "include the design token for iroshi color palette and other color palettes into
// the agents file so any agent can read it"). Read straight from the theme files (src/themes/<name>.css, which
// scripts/themes.ts writes), so they can't drift. Written by scripts/catalog.ts:
//   public/tokens.json                                 every theme: Soft and Bold tones, each in dark and light
//   public/tokens.md                                   the same as Markdown (llms-full.txt carries it too)
//   site-docs/src/content/docs/agents/design-tokens.md the docs page
//   skill/chartreuse/tokens.md                         beside the agent skill
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ORDER = ["iroshizuku", "ink", "newsprint", "mono", "neon", "nebula", "sorbet", "blueprint"];
const KEYS = ["paper", "surface", "raise", "fg", "fg-2", "muted", "grid", "line", "rest", "hl", "brand", "fail"] as const;
const ROLE: Record<string, string> = { paper: "page background", surface: "card background", raise: "raised card", fg: "text", "fg-2": "secondary text", muted: "labels and axes",
  grid: "grid lines", line: "rules and borders", rest: "muted marks (everything but the accent)", hl: "highlight band", brand: "brand accent", fail: "error" };
type Mode = { [k: string]: string | string[] };
export type ThemeTokens = { name: string; about: string; soft: { dark: Mode; light: Mode }; bold: { dark: Mode; light: Mode } };

function block(css: string, sel: string): Record<string, string> {
  const i = css.indexOf("\n" + sel + " {"); if (i < 0) return {};
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", i)), out: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
function mode(v: Record<string, string>): Mode {
  const o: Mode = {}; for (const k of KEYS) if (v[k]) o[k] = v[k];
  o.series = [1, 2, 3, 4, 5, 6, 7].map((i) => v[`c${i}`]).filter(Boolean); // 7: only themes with a seventh ink (iroshizuku)
  o.seriesLine = [1, 2, 3, 4, 5, 6, 7].filter((i) => v[`c${i}`]).map((i) => v[`c${i}-line`] ?? v[`c${i}`]);
  return o;
}
export function buildTokens(root: string): ThemeTokens[] {
  const dir = join(root, "src", "themes");
  const names = readdirSync(dir).filter((f) => f.endsWith(".css") && f !== "papers.css").map((f) => f.slice(0, -4))
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  return names.map((name) => {
    const css = "\n" + readFileSync(join(dir, name + ".css"), "utf8");
    const about = (css.match(/chartreuse theme: [\w-]+ · ([^*]+)\*\//)?.[1] ?? "").trim();
    const dark = block(css, ":root"), light = { ...dark, ...block(css, ':root[data-theme="light"]') };
    const bd = { ...dark, ...block(css, ':root[data-tone="bold"]') }, bl = { ...light, ...block(css, ':root[data-tone="bold"][data-theme="light"]') };
    return { name, about, soft: { dark: mode(dark), light: mode(light) }, bold: { dark: mode(bd), light: mode(bl) } };
  });
}

const RULES = [
  "Series colours go in this fixed order (series 1 is the first group). Plan for six (every theme has six); past six, fold the rest into \"Other\" in `rest`. A theme may add a seventh (iroshizuku does): series 7 then takes it, and in a six-colour theme it repeats series 1.",
  "One accent per chart: the mark that carries the message gets a series colour, everything else `rest`.",
  "Fills use `series`; lines and small dots use `seriesLine` (the same hue, deep enough for 3:1 contrast).",
  "No black or dark borders on shapes. If a filled shape needs an edge, use its own colour a shade or two darker (Chartreuse does `color-mix(in oklab, <fill> 80%, black)`), never the background colour or black.",
  "Flat: no 3D, no gradients on static marks; glow only on moving things that need attention.",
  "Soft is the default tone; Bold is the stronger set. Dark and light come from the reader's system unless the page sets data-theme.",
];

export function tokensMd(t: ThemeTokens[], head = "# Chartreuse design tokens"): string {
  const row = (k: string, m: { dark: Mode; light: Mode }) => `| ${k} | ${ROLE[k] ?? ""} | \`${m.dark[k]}\` | \`${m.light[k]}\` |`;
  const themes = t.map((th) => `## ${th.name}${th.name === "iroshizuku" ? " (the default)" : ""}\n${th.about}\n\n` + (["soft", "bold"] as const).map((tone) => {
    const m = th[tone];
    return `### ${th.name} · ${tone}\n\n| Series | Dark | Light | Dark line | Light line |\n|---|---|---|---|---|\n${(m.dark.series as string[]).map((c, i) => `| ${i + 1} | \`${c}\` | \`${(m.light.series as string[])[i]}\` | \`${(m.dark.seriesLine as string[])[i]}\` | \`${(m.light.seriesLine as string[])[i]}\` |`).join("\n")}\n\n| Token | Use | Dark | Light |\n|---|---|---|---|\n${KEYS.filter((k) => m.dark[k]).map((k) => row(k, m)).join("\n")}\n`;
  }).join("\n")).join("\n");
  return `${head}\n\nEvery colour of every Chartreuse theme, read from the theme files, so an agent can use them without opening the site. As JSON: [/tokens.json](/tokens.json). In a page, each is a CSS variable: \`--paper\`, \`--surface\`, \`--fg\`, … and series \`--c1\`…\`--c6\` (fills) and \`--c1-line\`…\`--c6-line\` (lines), plus \`--c7\` and \`--c7-line\` in themes with a seventh. Theme files: \`/themes/<name>.css\`.\n\n## Rules\n${RULES.map((r) => `- ${r}`).join("\n")}\n\n${themes}`;
}

export function writeTokens(root: string, pub: string) {
  const t = buildTokens(root);
  writeFileSync(join(pub, "tokens.json"), JSON.stringify({ name: "Chartreuse design tokens", default: "iroshizuku", rules: RULES, roles: ROLE, themes: t }, null, 2) + "\n");
  const md = tokensMd(t);
  writeFileSync(join(pub, "tokens.md"), md);
  writeFileSync(join(root, "skill", "chartreuse", "tokens.md"), md);
  writeFileSync(join(root, "plugins", "claude", "skills", "chartreuse", "tokens.md"), md); // the Claude-directory copy (scripts/sync-count.ts)
  writeFileSync(join(root, "plugins", "hermes", "skills", "chartreuse", "tokens.md"), md); // the Hermes-catalog copy (scripts/sync-count.ts)
  writeFileSync(join(root, "site-docs", "src", "content", "docs", "agents", "design-tokens.md"), `---\ntitle: Design tokens for agents\ndescription: Every Chartreuse colour palette (Iroshizuku and the other themes) as tokens, in Soft and Bold, dark and light, with the rules for using them.\n---\n\n<!-- generated by scripts/tokens.ts from src/themes/*.css: edit the themes, not this page -->\n\n` + md.replace(/^# .*\n\n/, ""));
  return t;
}
