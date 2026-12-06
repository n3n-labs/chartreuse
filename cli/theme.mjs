// `chartreuse theme`: write a theme file (docs/theme-format.md) and print its checks. Every theme has two tones, Soft and
// Bold, each in dark and light; papers (backgrounds) and patterns are separate and work with any theme.
//   chartreuse theme --preset newsprint [--tone soft|bold] [--paper warm|cream|frost|steel] [--pattern page-dots] [--out path]   free
//   chartreuse theme --from "#3366ff,#ff9933" [--tone soft|bold] [--font "Inter"] [--name brand] [--paper …] [--pattern …]          Pro
//   chartreuse theme --list
// --tone sets the tone the file uses when the page sets no data-tone (default soft). --paper bakes that paper into the file
// so it stands alone; --paper or --pattern also write papers.css next to it (data-paper / data-pattern on <html>).
// The builder shifts the inks until they pass the colour-blind and contrast checks. No server, no AI.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { makeTheme, parseThemeCss, checkTheme, themeCss, paperOverrides, papersCss, themeOnPaper, formatReport, slug, PAPERS, PATTERNS } from "./themegen.mjs";
import { hasPro, PRO_HELP, SITE } from "./pro.mjs";

const PRESETS = ["iroshizuku", "ink", "newsprint", "mono", "neon", "nebula", "sorbet", "blueprint"];
const LENIENT = { iroshizuku: ["brand-contrast", "brand-ink"] }; // the default keeps Neha's chosen light brand green
const HELP = `chartreuse theme --preset <${PRESETS.join("|")}> [--tone soft|bold] [--paper <${PAPERS.map((p) => p.name).join("|")}>] [--pattern <${PATTERNS.join("|")}>] [--out path]
chartreuse theme --from "#hex,#hex" [--tone soft|bold] [--font "Google Font"] [--name brand] [--paper …] [--pattern …] [--out path]   (Pro)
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
const str = (v) => (typeof v === "string" ? v : undefined);

async function presetCss(name) {
  const local = new URL(`../src/themes/${name}.css`, import.meta.url);
  if (existsSync(local)) return readFileSync(local, "utf8");
  const r = await fetch(`${SITE}/themes/${name}.css`).catch((e) => { throw new Error(`Couldn't reach ${SITE} for the ${name} theme (${e.cause?.code || e.message}). Is the Chartreuse site running there, or should CHARTREUSE_URL point elsewhere?`); });
  if (!r.ok) throw new Error(`Couldn't fetch the ${name} theme from ${SITE} (${r.status}).`);
  return r.text();
}

// Re-emit a parsed theme with the chosen default tone and paper, keeping its per-paper overrides.
function emit(th, { tone, paper, comment }) {
  const sets = paper ? themeOnPaper(th, paper) : { soft: th.soft, bold: th.bold };
  const out = { ...sets, name: th.name, tone, imports: th.imports };
  return themeCss({ ...out, comment: comment + (paper ? ` · on the ${paper} paper` : "") }) + (paper ? "" : paperOverrides(out).css);
}

function write(out, css, o) {
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, css);
  const extra = [];
  if (o.paper || o.pattern) { const pp = join(dirname(out), "papers.css"); writeFileSync(pp, papersCss()); extra.push(pp); }
  const attrs = [o.tone && o.tone !== "soft" ? `data-tone="${o.tone}"` : "", o.pattern && o.pattern !== "none" ? `data-pattern="${o.pattern}"` : ""].filter(Boolean).join(" ");
  console.log(`\nwrote ${[out, ...extra].join(", ")}\nUse it: import "./chartreuse/chartreuse.css"; then import "./${out.replace(/^\.\//, "")}";${extra.length ? ` then "./${extra[0]}";` : ""}  (after chartreuse.css)`);
  if (attrs) console.log(`Optional on <html>: ${attrs}  (data-tone="soft|bold", data-paper="${PAPERS.map((p) => p.name).join("|")}", data-pattern="${PATTERNS.join("|")}")`);
}

function check(o) {
  if (o.tone !== undefined && !["soft", "bold"].includes(o.tone)) throw new Error(`--tone is soft or bold.`);
  if (o.paper !== undefined && !PAPERS.some((p) => p.name === o.paper)) throw new Error(`No paper "${o.paper}". Papers: ${PAPERS.map((p) => p.name).join(", ")}.`);
  if (o.pattern !== undefined && !PATTERNS.includes(o.pattern)) throw new Error(`No pattern "${o.pattern}". Patterns: ${PATTERNS.join(", ")}.`);
}

export async function theme(argv = []) {
  const raw = opts(argv), o = { tone: str(raw.tone), paper: str(raw.paper), pattern: str(raw.pattern) };
  check(o);
  if (raw.list) { console.log(`themes: ${PRESETS.join(", ")}\ntones: soft, bold\npapers: ${PAPERS.map((p) => `${p.name} (${p.tone})`).join(", ")}\npatterns: ${PATTERNS.join(", ")}`); return; }
  if (raw.preset) {
    const name = String(raw.preset);
    if (!PRESETS.includes(name)) throw new Error(`No preset "${name}". Presets: ${PRESETS.join(", ")}.`);
    const th = parseThemeCss(await presetCss(name)), tone = o.tone || th.tone;
    const css = emit(th, { tone, paper: o.paper, comment: (await presetCss(name)).match(/chartreuse theme: [^*]*/)?.[0].trim() || `chartreuse theme: ${name}` });
    console.log(`Theme ${name} (${tone} by default)\n` + formatReport(checkTheme(parseThemeCss(css), LENIENT[name] || [])));
    return write(str(raw.out) || join("chartreuse", "themes", `${name}.css`), css, { ...o, tone });
  }
  if (raw.from) {
    if (!(await hasPro())) { console.error(`The brand-theme builder is part of Pro. Preview it free at ${SITE}/themes.\n${PRO_HELP}`); process.exitCode = 1; return; }
    const brand = String(raw.from).split(",").map((s) => s.trim()).filter(Boolean);
    const name = slug(str(raw.name) || "brand"), font = str(raw.font), tone = o.tone || "soft";
    const t = makeTheme({ brand, name, tone, fonts: font ? { body: font, display: str(raw["display-font"]) || font } : undefined });
    const css = o.paper ? emit(t, { tone, paper: o.paper, comment: `chartreuse theme: ${name} · from ${brand.join(", ")}` }) : t.css;
    const report = checkTheme(parseThemeCss(css));
    const row = (tn, m) => [1, 2, 3, 4, 5, 6].map((i) => t[tn][m]["c" + i]).join(" ");
    console.log(`Theme ${name} from ${brand.join(", ")} (${tone} by default)\n  soft dark  ${row("soft", "dark")}\n  soft light ${row("soft", "light")}\n  bold dark  ${row("bold", "dark")}\n  bold light ${row("bold", "light")}\n` + formatReport(report));
    if (!report.ok) process.exitCode = 1;
    return write(str(raw.out) || join("chartreuse", "themes", `${name}.css`), css, { ...o, tone });
  }
  console.log(HELP);
}

// run directly: node cli/theme.mjs --preset neon
if (import.meta.url === `file://${process.argv[1]}`) theme(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
