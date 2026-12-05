// Grade one chart against the rules for adding a chart (.claude/skills/add-chart/SKILL.md): the contract, the code rules,
// data that isn't the example's, and renders at every size, with edge cases. Each check passes, warns or fails.
//   npm run grade -- <id> [--fast]        --fast: no renders (contract, code and data checks only, a few seconds)
// Writes qa/grades/<id>.md (the report and the PNGs to look at). Exit 1 when any check fails.
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, symlinkSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { loadAll } from "../scripts/catalog.ts";
import { adaptKeys, parseFieldFlags } from "../cli/fields.mjs";
import { checkData } from "../cli/validate.mjs";
import { FIELDS } from "./other-data.mjs";
const run = promisify(execFile);

const ROOT = new URL("..", import.meta.url).pathname, args = process.argv.slice(2), id = args.find((a) => !a.startsWith("--")), FAST = args.includes("--fast");
if (!id) { console.error("usage: npm run grade -- <chart-id> [--fast]"); process.exit(2); }
const fam = readdirSync(join(ROOT, "src/charts")).find((f) => existsSync(join(ROOT, "src/charts", f, id, "meta.json")));
if (!fam) { console.error(`No chart "${id}" in src/charts/<family>/`); process.exit(2); }
const DIR = join(ROOT, "src/charts", fam, id), meta = JSON.parse(readFileSync(join(DIR, "meta.json"), "utf8"));
const example = JSON.parse(readFileSync(join(DIR, "data.json"), "utf8")), src = readFileSync(join(DIR, "index.ts"), "utf8");
const results = []; // { area, check, level: "pass" | "warn" | "fail", note }
const put = (area, check, ok, note = "", level = "fail") => results.push({ area, check, level: ok ? "pass" : level, note: ok ? "" : note });
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const strings = (v, out = new Set(), d = 0) => { if (d > 8) return out; if (typeof v === "string") out.add(v); else if (Array.isArray(v)) v.slice(0, 500).forEach((x) => strings(x, out, d + 1)); else if (isObj(v)) Object.values(v).forEach((x) => strings(x, out, d + 1)); return out; };
const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/[^\n"'`]*$/gm, ""); // comments can name the example

// ---------- 1. the contract (npm run catalog's checks for this chart) and the copy ----------
const { problems } = loadAll(), mine = problems.filter((p) => p.id === `${fam}/${id}`);
put("contract", "meta.json passes the catalog's checks", !mine.length, mine.map((p) => p.problem).join("; "));
put("contract", "data.json under 150 KB", statSync(join(DIR, "data.json")).size < 150_000, `${Math.round(statSync(join(DIR, "data.json")).size / 1000)} KB`);
put("contract", "fetch.mjs records how data.json was made", existsSync(join(DIR, "fetch.mjs")), "add the script that fetched and shaped the data", "warn");
put("copy", "title states the finding, no exclamation mark", !/!/.test(meta.title ?? ""), meta.title);
put("copy", "title in sentence case", !/^(\S+\s+){2,}/.test(meta.title ?? "") || (meta.title.match(/\s[A-Z][a-z]+/g) ?? []).length <= 3, `"${meta.title}": capitalise the first word and names only`, "warn");
put("copy", "summary starts \"Use a … to/when …\"", /^Use \S.*?\b(to|when|for)\b/.test(meta.summary ?? ""), meta.summary);
put("copy", "howToRead is one sentence", (meta.howToRead ?? "").split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length <= 1, meta.howToRead, "warn");

// ---------- 2. the code ----------
const hex = code.match(/["'`]#[0-9a-fA-F]{3,8}\b/g);
put("code", "no hex colours (ctx.ink, ctx.rest, CSS tokens)", !hex, hex?.slice(0, 3).join(" "));
put("code", "font sizes with .style(\"font-size\"), not the attribute", !/\.attr\(\s*["']font-size["']/.test(code), "use .style(\"font-size\", …)");
const inks = [...code.matchAll(/ctx\.ink\(\s*(\d+)\s*\)/g)].map((m) => +m[1]);
put("code", "inks 0–5 only", inks.every((i) => i <= 5), `ctx.ink(${Math.max(...inks)})`);
// the example's own words and names written into the code: the chart then only works for the example
const exVals = [...strings(example)].filter((s) => s.length >= 3 && s.length <= 40 && /[A-Za-z]/.test(s) && !/^\d/.test(s));
const lits = new Set([...code.matchAll(/["'`]([^"'`\n$]{3,40})["'`](?!\s*:)/g)].map((m) => m[1])); // a short-name map's keys ("United States": "US") are fine
// a value the chart also lists in meta.hints is a documented fallback; one that names a key or column is a field name
const hinted = JSON.stringify(meta.hints ?? {}), keyNames = new Set((meta.fields || []).flatMap((f) => f.name.split(/[^\w]+/)));
const tied = exVals.filter((s) => lits.has(s) && !hinted.includes(JSON.stringify(s)) && !keyNames.has(s));
put("code", "no example values in the code (groups, names, categories)", !tied.length, `${tied.slice(0, 6).map((s) => `"${s}"`).join(", ")}${tied.length > 6 ? ` and ${tied.length - 6} more` : ""}: take them from the data, or meta.hints with a neutral fallback`);
const lists = [...code.matchAll(/\[\s*(["'][^"'\n]{1,30}["']\s*,\s*){2,}["'][^"'\n]{1,30}["']\s*\]/g)].map((m) => m[0]).filter((l) => !/["'](Jan|J|M|Mon|January|Su|S)["']/.test(l));
put("code", "no fixed lists of names (they belong to the data or hints)", !lists.length, lists.slice(0, 2).join("  "), "warn");
const fixed = [...code.matchAll(/\.duration\(\s*(\d+)\s*\)/g)].map((m) => +m[1]).filter((n) => n > 300);
put("code", "entry motion uses dur(ctx, ms) (reduced motion gets none)", !fixed.length, `.duration(${fixed[0]}): write .duration(dur(ctx, ${fixed[0]})); short hover feedback can stay fixed`, "warn");
const runs = /setInterval|requestAnimationFrame|d3\.timer|forceSimulation|new\s+Worker/.test(code);
put("code", "returns a cleanup when it starts timers or simulations", !runs || /return\s*\(\)\s*=>|return\s+stop\b|return\s+\(\)\s*\{|return\s+cleanup/.test(code), "return () => { … } that stops them (a one-shot frame needs none)", "warn");
put("code", "paths grow by tweening values, not path strings", !/ease(Back|Elastic)[\s\S]{0,80}\.attr\(\s*["']d["']\s*,\s*arc\b/.test(code), "an overshoot blends arc flags into invalid paths: .attrTween(\"d\", …) on the value (radial-clock)");
put("code", "no hard-coded year or date ranges in text", !/["'`][^"'`]*\b(1[89]\d\d|20\d\d)\s*(to|–|-)\s*(1[89]\d\d|20\d\d)\b/.test(code), "derive spans from the data", "warn");
put("code", "imports only packages, the library and its own folder", [...code.matchAll(/from\s+["']([^"']+)["']/g)].every((m) => !m[1].startsWith(".") || m[1].startsWith("./") || /\/lib\//.test(m[1])), "charts never import another chart's files; shared code goes in src/lib");

// ---------- 3. data that isn't the example's ----------
const SIMPLE = /^[A-Za-z_$][\w$]*(\[\])?(\.[A-Za-z_$][\w$]*(\[\])?)*$/;
put("data", "the example passes the --data checks", !checkData(structuredClone(example), example, meta).length, checkData(structuredClone(example), example, meta).join("; "));
const odd = (meta.fields || []).filter((f) => !SIMPLE.test(f.name) && !f.series);
put("data", "field names are paths the checks can follow (a.b, list[].c)", !odd.length, `${odd.map((f) => f.name).join(", ")}: those fields aren't checked; use paths, or mark keys-as-data fields "series"`, "warn");
const nosign = (meta.fields || []).filter((f) => f.type === "number" && !f.sign && !f.series && SIMPLE.test(f.name));
put("data", "number fields say whether they can go below zero", !nosign.length, `${nosign.map((f) => f.name).join(", ")}: add "sign": "non-negative" (sizes from zero) or "positive" (log scale) if the drawing can't show negatives, or leave unsigned if it can`, "warn");
// keys renamed: the mapper must find them again
const sk = new Set((meta.fields || []).filter((f) => f.series).map((f) => f.name.split(".").pop()));
const ren = (v) => (Array.isArray(v) ? v.map(ren) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [sk.has(k) ? k : `my_${k}`, ren(x)])) : v);
const canon = (v) => JSON.stringify(v, (k, x) => (isObj(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
const back = adaptKeys(ren(example), example, meta);
put("data", "your key names map back to the chart's", !back.problems.length && canon(back.data) === canon(example), back.problems.join("; ") || "renamed keys didn't map back", "warn");
const FIX = join(ROOT, "qa/other-data", `${id}.json`), fixture = existsSync(FIX) ? JSON.parse(readFileSync(FIX, "utf8")) : null;
put("data", "qa/other-data/<id>.json: data that isn't the example's", !!fixture, "add one: different names, a different number of groups/items/periods, one of the example's groups missing");
if (fixture) {
  const a = adaptKeys(fixture, example, meta, parseFieldFlags(FIELDS[id] ?? []));
  put("data", "the fixture passes key matching and the checks", !a.problems.length && !checkData(a.data, example, meta).length, [...a.problems, ...checkData(a.data, example, meta)].join("; "));
  const fv = [...strings(fixture)].filter((s) => s.length >= 3), shared = fv.filter((s) => exVals.includes(s));
  put("data", "the fixture's names differ from the example's", fv.length === 0 || shared.length / fv.length < 0.5, `${Math.round((shared.length / fv.length) * 100)}% of its words are the example's (fine for fixed geography, such as state codes)`, "warn");
}

// ---------- 4. renders: every size, a short video, the fixture with no hints, and edge cases ----------
const out = join(ROOT, "qa/grades", id); mkdirSync(out, { recursive: true }); let projDir = "";
if (!FAST) {
  const proj = mkdtempSync(join(tmpdir(), "cr-grade-")), cr = join(proj, "chartreuse"); mkdirSync(join(cr, "charts"), { recursive: true });
  for (const f of readdirSync(join(ROOT, "src/charts"))) for (const c of readdirSync(join(ROOT, "src/charts", f))) if (existsSync(join(ROOT, "src/charts", f, c, "meta.json"))) symlinkSync(join(ROOT, "src/charts", f, c), join(cr, "charts", c));
  projDir = proj; symlinkSync(join(ROOT, "src/lib"), join(cr, "lib")); symlinkSync(join(ROOT, "src/themes"), join(cr, "themes")); symlinkSync(join(ROOT, "src/theme.css"), join(cr, "chartreuse.css"));
  const render = async (name, extra, size = "1080x1920", format = "png") => {
    const file = join(out, `${name}.${format}`);
    try { const r = await run("node", [join(ROOT, "cli/chartreuse.mjs"), "render", id, "--dir", proj, "--format", format, "--size", size, "--out", file, ...extra], { env: { ...process.env, CHARTREUSE_TELEMETRY: "0" }, timeout: 150000 }); return { code: 0, log: r.stderr + r.stdout, file }; }
    catch (e) { return { code: e.code ?? 1, log: String(e.stderr || "") + String(e.stdout || "") + (e.killed ? " (timed out)" : ""), file }; } };
  const first = (s) => s.split("\n").filter((l) => l && !l.startsWith("note:") && !/^\s+\//.test(l)).slice(0, 2).join(" | ").slice(0, 240);
  const clean = (r) => r.code === 0 || /doesn't fit|can't match|couldn't draw: [A-Za-z]/.test(r.log) && !/page errors|didn't compute|TypeError|ReferenceError/.test(r.log);
  const dataFile = (name, d) => { const f = join(out, `${name}.json`); writeFileSync(f, JSON.stringify(d)); return f; };
  const mine = ["--title", "Grader check", "--how", "Synthetic data to test the chart", "--illustrative"];
  for (const [name, size] of [["example-portrait", "1080x1920"], ["example-landscape", "1920x1080"], ["example-phone-landscape", "844x390"], ["example-square", "1080x1080"]]) {
    const r = await render(name, [], size); put("renders", `example at ${size}`, r.code === 0, first(r.log)); }
  const v = await render("example-video", ["--seconds", "4", "--fps", "10", "--silent"], "1080x1920", "mp4");
  put("renders", "example as a 4 s video (the motion runs without errors)", v.code === 0, first(v.log));
  if (fixture) for (const [name, size] of [["other-portrait", "1080x1920"], ["other-phone-landscape", "844x390"]]) {
    const r = await render(name, ["--data", FIX, ...(FIELDS[id] ?? []).flatMap((f) => ["--field", f]), ...mine], size);
    put("renders", `other data at ${size}, no hints (neutral words read well)`, r.code === 0, first(r.log)); }
  // edge cases from the example: the main list cut to one item, emptied, grown, given long names, zeroed and negated
  const listPath = (d) => Array.isArray(d) ? [] : (() => { for (const [k, x] of Object.entries(d)) if (Array.isArray(x) && x.length && isObj(x[0])) return [k]; return null; })();
  const lp = listPath(example), withList = (fn) => { if (!lp) return null; if (!lp.length) return fn(structuredClone(example)); const d = structuredClone(example); d[lp[0]] = fn(d[lp[0]]); return d; };
  const mapStr = (v, fn) => Array.isArray(v) ? v.map((x) => mapStr(x, fn)) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapStr(x, fn)])) : typeof v === "string" && !/^\d/.test(v) && v.length < 60 ? fn(v) : v;
  const mapNum = (v, fn, key = "") => Array.isArray(v) ? v.map((x) => mapNum(x, fn, key)) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapNum(x, fn, k)])) : typeof v === "number" && !/year|lat|lon|date|id|index|rank/i.test(key) && !(v >= 1000 && v <= 2999 && Number.isInteger(v)) ? fn(v) : v;
  const edges = [
    ["one item", withList((l) => l.slice(0, 1)), "draws it, or refuses with a clear reason"],
    ["empty list", withList(() => []), "refuses: nothing to draw"],
    ["five times the items", withList((l) => Array.from({ length: Math.min(5, Math.ceil(60 / l.length)) }, (_, i) => mapStr(l, (s) => (i ? `${s} ${i + 1}` : s))).flat()), "folds, scales or says what's left out; no overlap off the frame"],
    ["long names", mapStr(example, (s) => `${s} with a much longer name than usual`), "wraps, clips or shortens names"],
    ["all zeros", mapNum(example, () => 0), "draws nothing misleading, or refuses"],
    ["negative values", mapNum(example, (x) => -Math.abs(x) - 1), "shows them below zero, or refuses (sign)"],
  ].filter(([, d]) => d);
  for (const [name, d, expect] of edges) {
    const slug = name.replace(/\W+/g, "-"), r = await render(`edge-${slug}`, ["--data", dataFile(`edge-${slug}`, d), ...mine]);
    put("edge cases", `${name}: ${expect}`, clean(r), `${r.code === 0 ? "" : `exit ${r.code}: `}${first(r.log)}`); }
  if (!lp) put("edge cases", "edge cases from a list of rows", true, "", "warn");
}

// ---------- report ----------
const n = (l) => results.filter((r) => r.level === l).length, pngs = existsSync(out) ? readdirSync(out).filter((f) => f.endsWith(".png")).sort() : [];
const md = `# ${id}: ${n("fail") ? `${n("fail")} failed` : "passes"}${n("warn") ? `, ${n("warn")} to look at` : ""}

${["contract", "copy", "code", "data", "renders", "edge cases"].map((area) => { const rs = results.filter((r) => r.area === area); return rs.length ? `## ${area}\n\n${rs.map((r) => `- ${r.level === "pass" ? "✓" : r.level === "warn" ? "△" : "✗"} ${r.check}${r.note ? `: ${r.note}` : ""}`).join("\n")}\n` : ""; }).join("\n")}
## Look at the renders yourself${FAST ? " (skipped: --fast)" : ""}

${pngs.map((f) => `- ${f}`).join("\n")}

For each PNG (or ask Jev, \`qa/jev.py\`): every label readable and none overlapping or cut off; the legend matches the data drawn; the
drawing fills its frame (no empty third); the other-data renders use neutral words, never the example's; edge cases show a clear
state, not a broken drawing. Then the phone and video checks in docs/mobile.md (\`qa/mobile-audit.mjs\`, \`qa/ratio-shots.mjs\`)${projDir ? `;
for their CR_PROJ, this run's project with every chart installed: ${projDir}` : ""}.
`;
writeFileSync(join(out, "report.md"), md);
console.log(md.split("## Look at")[0].trim());
console.log(`\nReport and renders: qa/grades/${id}/`);
process.exit(n("fail") ? 1 : 0);
