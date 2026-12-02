// Units audit for every chart: each chart drawn with its example data, then with every amount ×37 as "orders" (count), then
// ÷1000 (decimal). Passes when the rescaled charts show no "%" (unless a field must stay a percentage), no NaN, no errors, no
// mark pushed outside the drawing that wasn't outside with the example, and numeric axes that follow the data.
//   node qa/units/run.mjs [id ...]      (starts Vite on :5286 from this folder if nothing is listening there)
// Writes qa/units-audit.json. Exit 1 when any chart fails.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const ROOT = new URL("../../", import.meta.url).pathname, PORT = +(process.env.CR_UNITS_PORT || 5286), BASE = `http://127.0.0.1:${PORT}`;
const EXE = process.env.CR_CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const OUT = process.env.CR_UNITS_OUT || `${ROOT}qa/units-audit.json`;
const VARIANTS = ["x37", "tiny"];

// Exceptions, each with its reason (kept small; the audit file lists them).
const ALLOW = JSON.parse(readFileSync(new URL("./allow.json", import.meta.url), "utf8"));

const ALIAS = { tonnes: ["tonnes", "Mt", "Gt", "kt"], "million tonnes": ["million tonnes", "Mt", "Gt"], people: ["people", "persons"], years: ["years", "yrs", "yr"],
  USD: ["$", "US$", "USD", "dollars"], "billion USD": ["$", "USD", "dollars"], "USD per watt": ["$", "USD", "/W"], "USD per hour": ["$", "USD", "/h"], "°C": ["°C", "°"], "%": [],
  TWh: ["TWh", "GWh", "PWh"], "births per woman": ["births per woman", "children per woman", "per woman"], medals: ["medals", "medal"], prizes: ["prizes", "prize"], laureates: ["laureates"],
  "million km": ["million km", "km"], "million km²": ["million km²", "km²"], "km²": ["km²"], "km³": ["km³"], hectares: ["hectares", "ha"], magnitude: ["magnitude"] };
const up = async () => { try { return (await fetch(`${BASE}/qa/units/index.html`)).ok; } catch { return false; } };
let vite = null;
if (!(await up())) {
  vite = spawn(`${ROOT}node_modules/.bin/vite`, ["--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}
const catalog = JSON.parse(readFileSync(`${ROOT}public/catalog.json`, "utf8")).charts.map((c) => c.id);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : catalog;

export function parseNum(s) {
  s = String(s).replace(/[−–]/g, "-").replace(/,/g, "").replace(/ /g, " ");
  const m = s.match(/-?\d*\.?\d+(?:e[+-]?\d+)?/i); if (!m) return null;
  let v = +m[0]; const after = s.slice(m.index + m[0].length).trim();
  const mult = /^(trillion|T\b)/.test(after) ? 1e12 : /^(billion|bn\b|B\b|G\b)/.test(after) ? 1e9 : /^(million|M\b|m\b(?!²|³|\/))/.test(after) && !/^m\b\s*$/.test(after) ? 1e6 : /^(thousand|k\b)/.test(after) ? 1e3 : 1;
  return v * mult;
}
const yearish = (ts) => ts.length > 1 && ts.every((t) => /^\s*'?\d{2,4}\s*$/.test(t) && (+t >= 1000 && +t <= 2200 || /^'\d\d$/.test(t.trim())));

function judge(id, base, runs) {
  const allow = ALLOW[id] || {}, problems = [];
  const baseOver = new Set(base.over.map((o) => o.replace(/\d+px$|at -?\d+,-?\d+$/, "")));
  for (const r of runs) {
    const v = r.variant, P = (s) => problems.push(`${v}: ${s}`);
    if (r.error) { P(r.error); continue; }
    const errs = r.errors.filter((e) => !/fonts\.g|net::ERR|Failed to load resource/.test(e)); if (errs.length) P(`errors: ${errs.slice(0, 2).join(" | ")}`);
    const bad = r.texts.filter((t) => /NaN|Infinity|undefined|null/.test(t)); if (bad.length) P(`bad text: ${bad.slice(0, 3).join(" | ")}`);
    if (!r.percentFields.length) { const pct = r.texts.filter((t) => /\d\s*%/.test(t) && !(allow.percentText || []).some((a) => t.includes(a)));
      if (pct.length) P(`"%" shown: ${[...new Set(pct)].slice(0, 4).join(" | ")}`); }
    // the example's unit words, typed into the chart (text that quotes the meta's own words is fine: it comes from meta)
    const words = r.exampleUnits.flatMap((u) => ALIAS[u] || [u]).filter((w) => w.length >= 2 || w === "$");
    const typed = r.texts.filter((t) => words.some((w) => new RegExp(`(?<![A-Za-z])${w.replace(/[.*+?^${}()|[\]\\$]/g, "\\$&")}(?![A-Za-z])`).test(t)) && !r.metaText.includes(t) && !(allow.unitText || []).some((a) => t.includes(a)));
    if (v === "x37" && typed.length) P(`example's unit shown: ${[...new Set(typed)].slice(0, 4).join(" | ")}`);
    const newOver = r.over.filter((o) => !baseOver.has(o.replace(/\d+px$|at -?\d+,-?\d+$/, "")));
    if (newOver.length && !allow.overflow) P(`outside the drawing: ${newOver.slice(0, 3).join(" | ")}${newOver.length > 3 ? ` (+${newOver.length - 3})` : ""}`);
    if (!allow.axes) base.axes.forEach((bt, i) => { const vt = r.axes[i]; if (!vt || yearish(bt)) return;
      const bn = bt.map(parseNum).filter((x) => x != null), vn = vt.map(parseNum).filter((x) => x != null);
      if (bn.length < 2 || vn.length < 2) return;
      const bm = Math.max(...bn.map(Math.abs)), vm = Math.max(...vn.map(Math.abs)); if (!bm) return;
      const ratio = vm / bm;
      if (v === "x37" ? ratio < 5 : ratio > 0.2) P(`axis ${i} didn't follow the data (max tick ${bt.at(-1)} → ${vt.at(-1)})`); });
  }
  return problems;
}

const browser = await chromium.launch({ executablePath: EXE });
const results = {}; let next = 0;
async function worker() {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" });
  let page = await ctx.newPage(); await page.goto(`${BASE}/qa/units/index.html`); await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  while (next < ids.length) { const id = ids[next++]; const runs = [];
    for (const v of ["base", ...VARIANTS]) {
      try { runs.push(await Promise.race([page.evaluate(([i, x]) => window.__audit(i, x), [id, v]), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 20000))])); }
      catch (e) { runs.push({ id, variant: v, error: String(e.message).slice(0, 200) });
        await page.close().catch(() => {}); page = await ctx.newPage(); await page.goto(`${BASE}/qa/units/index.html`); await page.waitForFunction(() => window.__ready); }
    }
    const [base, ...rest] = runs;
    const problems = base.error ? [`base: ${base.error}`] : judge(id, base, rest);
    results[id] = { pass: !problems.length, problems, ...(ALLOW[id] ? { allowed: ALLOW[id] } : {}) };
    process.stdout.write(problems.length ? "F" : ".");
  }
  await ctx.close();
}
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close(); if (vite) vite.kill();
const failed = Object.entries(results).filter(([, r]) => !r.pass);
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
const full = process.argv.slice(2).length === 0;
const report = { date: new Date().toISOString().slice(0, 10), charts: Object.keys(results).length, pass: Object.keys(results).length - failed.length, fail: failed.length,
  variants: { x37: "every amount ×37, unit \"orders\", format count", tiny: "every amount ÷1000, unit \"orders\", format decimal" },
  ...(prev?.before ? { before: prev.before } : {}),
  results: Object.fromEntries(Object.entries(results).sort()) };
if (full) writeFileSync(OUT, JSON.stringify(report, null, 1) + "\n");
console.log(`\nunits audit: ${report.pass}/${report.charts} pass${failed.length ? `\n` + failed.map(([id, r]) => `  ${id}: ${r.problems.join("; ")}`).join("\n") : ""}`);
if (failed.length) process.exitCode = 1;
