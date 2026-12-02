// `chartreuse theme`: write a theme file (docs/theme-format.md) and print its checks.
//   chartreuse theme --preset newsprint [--out chartreuse/themes/newsprint.css]                       free
//   chartreuse theme --from "#3366ff,#ff9933" [--font "Inter"] [--name brand] [--out path]          Pro (brand-theme builder)
//   chartreuse theme --list
// The builder shifts the inks until they pass the colour-blind and contrast checks, in dark and light. No server, no AI.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { makeTheme, parseThemeCss, checkTheme, formatReport, slug } from "./themegen.mjs";
import { hasPro, PRO_HELP, SITE } from "./pro.mjs";

const PRESETS = ["iroshizuku", "newsprint", "mono", "neon", "pastel", "blueprint"];
const LENIENT = { iroshizuku: ["brand-contrast", "brand-ink"] }; // the default keeps Neha's chosen light brand green
const HELP = `chartreuse theme --preset <${PRESETS.join("|")}> [--out path]
chartreuse theme --from "#hex,#hex" [--font "Google Font"] [--name brand] [--out path]   (Pro)
chartreuse theme --list`;

function opts(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith("--")) continue;
    const [k, v] = a.slice(2).split(/=(.*)/s);
    o[k] = v !== undefined ? v : argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  }
  return o;
}

async function presetCss(name) {
  const local = new URL(`../src/themes/${name}.css`, import.meta.url);
  if (existsSync(local)) return readFileSync(local, "utf8");
  const r = await fetch(`${SITE}/themes/${name}.css`);
  if (!r.ok) throw new Error(`Couldn't fetch the ${name} theme from ${SITE} (${r.status}).`);
  return r.text();
}

function write(out, css) {
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, css);
  console.log(`\nwrote ${out}\nUse it: import "./chartreuse/chartreuse.css"; then import "./${out.replace(/^\.\//, "")}";  (load it after chartreuse.css)`);
}

export async function theme(argv = []) {
  const o = opts(argv);
  if (o.list) { PRESETS.forEach((p) => console.log(p)); return; }
  if (o.preset) {
    const name = String(o.preset);
    if (!PRESETS.includes(name)) throw new Error(`No preset "${name}". Presets: ${PRESETS.join(", ")}.`);
    const css = await presetCss(name);
    console.log(`Theme ${name}\n` + formatReport(checkTheme(parseThemeCss(css), LENIENT[name] || [])));
    return write(typeof o.out === "string" ? o.out : join("chartreuse", "themes", `${name}.css`), css);
  }
  if (o.from) {
    if (!(await hasPro())) { console.error(`The brand-theme builder is part of Pro. Preview it free at ${SITE}/themes.\n${PRO_HELP}`); process.exitCode = 1; return; }
    const brand = String(o.from).split(",").map((s) => s.trim()).filter(Boolean);
    const name = slug(typeof o.name === "string" ? o.name : "brand");
    const font = typeof o.font === "string" ? o.font : undefined;
    const t = makeTheme({ brand, name, fonts: font ? { body: font, display: typeof o["display-font"] === "string" ? o["display-font"] : font } : undefined });
    console.log(`Theme ${name} from ${brand.join(", ")}\n  dark inks  ${[1, 2, 3, 4, 5, 6].map((i) => t.dark["c" + i]).join(" ")}\n  light inks ${[1, 2, 3, 4, 5, 6].map((i) => t.light["c" + i]).join(" ")}\n` + formatReport(t.report));
    if (!t.report.ok) process.exitCode = 1;
    return write(typeof o.out === "string" ? o.out : join("chartreuse", "themes", `${name}.css`), t.css);
  }
  console.log(HELP);
}

// run directly: node cli/theme.mjs --preset neon
if (import.meta.url === `file://${process.argv[1]}`) theme(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
