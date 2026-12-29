// `npx chartreuse render <id>`: a chart from your project (chartreuse/charts/<id>/) as an MP4, GIF or PNG, made on your machine.
// How: esbuild bundles the chart with mount() into a page, headless Chromium (playwright-core) opens it on a virtual clock
// (performance.now, Date, requestAnimationFrame, timers and CSS animations all follow it), the recorder advances the clock
// one frame at a time and screenshots each frame, and ffmpeg (ffmpeg-static) joins them into an H.264 MP4 (or a looping GIF). The sound
// track: every sound the chart makes is recorded on that clock and synthesised offline with the site's voices (soundtrack.mjs).
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, readdirSync, statSync, rmSync, renameSync } from "node:fs";
import { join, resolve, dirname, extname, basename } from "node:path";
import { tmpdir } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hasSynth, synthEntry, startLog, addSoundTrack, LEVELS } from "./soundtrack.mjs";
import { FASTER, GIF_MAX, effectiveSpeed, estimate, sizeWarning, videoSeconds } from "./estimate.mjs";
import { checkData, dataError, shapeFor } from "./validate.mjs";
import { adaptKeys, parseFieldFlags } from "./fields.mjs";
import { starNote } from "./star.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), PKG_ROOT = resolve(HERE, "..");
const SIZES = { "1080x1920": [1080, 1920], "1080x1350": [1080, 1350], "1920x1080": [1920, 1080], "1080x1080": [1080, 1080] };
const DPR = 1.5;               // landscape and square: 1080 px wide = 720 CSS px, wide enough for the charts' 600-unit viewBox
const PHONE = 390;             // portrait (9:16, 4:5): laid out at a phone's CSS width, the same narrow layout a phone shows (docs/mobile.md)
// landscape: at most DPR, and at least a phone's 390 CSS px of height, so 844x390 lays out like a phone turned sideways (not 563x260)
const dprFor = (W, H) => (H > W ? W / PHONE : Math.min(DPR, Math.max(1, H / PHONE)));
const SIDE = 1.9;              // frames this much wider than tall (844x390, 1500x600): the title sits in a column left of the drawing
const TICK = 1000 / 60;        // the page runs at 60 Hz like a real screen (physics that step once per frame keep their speed)
const HOLD = 1500, MIN_MS = 2000;
// a GIF over 5 MB (GIF_MAX) is re-encoded once at 800 wide, then once at 12 fps, then once sped up to fit

// GIF: two-pass ffmpeg (palettegen on the frame differences, then paletteuse with sierra2_4a dithering), loops forever
function ffmpegRun(bin, args) {
  return new Promise((res, rej) => { const p = spawn(bin, ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "ignore", "pipe"] }); let e = ""; p.stderr.on("data", (d) => (e += d));
    p.on("error", () => rej(new Error("ffmpeg not found. It comes with Chartreuse (ffmpeg-static); reinstall with: npm i ffmpeg-static"))); p.on("close", (c) => (c ? rej(new Error(`ffmpeg failed: ${e.trim()}`)) : res())); });
}
async function encodeGif({ bin, frames, dir, fps, W, H, out }) {
  const tries = [[Math.min(1080, W), fps], [Math.min(800, W), fps], [Math.min(800, W), Math.min(12, fps)]];
  const palette = join(dir, "palette.png"); let n = 0, last;
  for (const [w, f] of tries) {
    n++;
    const vf = `${f < fps ? `fps=${f},` : ""}scale=${w}:-2:flags=lanczos`, input = ["-framerate", String(fps), "-i", join(frames, "f%05d.png")];
    await ffmpegRun(bin, [...input, "-vf", `${vf},palettegen=stats_mode=diff`, palette]);
    await ffmpegRun(bin, [...input, "-i", palette, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, "-loop", "0", "-an", out]);
    last = { w, h: Math.round(w * H / W / 2) * 2, fps: f, bytes: statSync(out).size, tries: n };
    if (last.bytes <= GIF_MAX) break;
  }
  if (last.bytes > GIF_MAX) { // still over: speed it up enough to fit (frames dropped evenly, the chart plays faster), once
    const k = Math.ceil((last.bytes / GIF_MAX) ** 1.45 * 1.05 * 10) / 10, // fewer frames each carry more change: size falls about as k^0.7 (bar-race, measured)
      [w, f] = tries[tries.length - 1], input = ["-framerate", String(fps), "-i", join(frames, "f%05d.png")];
    const vf = `setpts=PTS/${k},fps=${f},scale=${w}:-2:flags=lanczos`;
    await ffmpegRun(bin, [...input, "-vf", `${vf},palettegen=stats_mode=diff`, palette]);
    await ffmpegRun(bin, [...input, "-i", palette, "-lavfi", `${vf}[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle`, "-loop", "0", "-an", out]);
    last = { ...last, bytes: statSync(out).size, tries: n + 1, speedup: k };
    console.error(`note: sped up ${k}× to fit ${GIF_MAX / 1e6} MB (use --format mp4 to keep normal speed)`);
  }
  if (last.bytes > GIF_MAX) console.error(`note: the GIF is still over ${GIF_MAX / 1e6} MB at ${last.w} wide and ${last.fps} fps; pass --seconds, --speed or a smaller --size to shorten it, or use --format mp4.`);
  return last;
}

export const HELP = `chartreuse render <id> [options]     a chart as an MP4, GIF or PNG, made on your machine from chartreuse/charts/<id>/

  --data rows.csv|rows.json  your rows, same fields as chartreuse/charts/<id>/data.json (CSV for charts whose data is a list of rows, and for race and line charts: name,2000,2001,... or year,name,value)
  --source "text"            with --data: the credit line for your data (default "Source: your data")
  --no-source                with --data: no credit line (the example's own source always stays credited)
  --title "text"             with --data: your title, written as the finding ("Lattes outsell everything 2 to 1"). Without it, your data gets no title (never the example's)
  --how "text"               with --data: the one-line "how to read it" under the title
  --illustrative             with --data: the data was made up (e.g. by an agent); credits it as "Illustrative data, generated by AI, not real"
  --field chart=yours        your data's key for one of the chart's (repeatable): --field gw=capacity, --field countries[].mt=co2.
                             Keys can have any names: ones the chart doesn't know pair up with its own by kind and order (a
                             year with a year, text with text); when that's a guess, render asks for --field
  --hint key=value           a word or constant the chart takes from meta.hints (repeatable): --hint noun=people,
                             --hint 'groups=["North","South"]'. With --data, render lists the hints that still hold the example's words
  --label field=text         your words for a field (its description: axis titles, tooltips), repeatable: --label gdp="income per person"
  --unit field=text          your data's unit for a number field, as readers see it ("orders", "people", "USD", "%"); repeat per field
  --format field=kind        (with "=") how that field's numbers print: count, decimal, percent, currency or compact; repeat per field
                             (scales, ticks and labels follow your data; units default to the example's, see meta.json fields)
  --format mp4|gif|png       default mp4 (H.264, 30 fps, with sound: AAC 48 kHz, normal: about -18 LUFS, loud enough to hear on a phone)
                             gif: silent, loops forever, 15 fps, 1080 wide (keeps the aspect ratio); over 5 MB it is
                             re-encoded once at 800 wide, then once at 12 fps, then sped up just enough to fit (it says by how much);
                             Play steps, --speed and the look still apply. Long charts get a size warning before rendering.
  --silent                   MP4 without a sound track
  --sound-level ambient|soft|normal   how loud the sound track is: about -30, -24 or -18 LUFS (default normal; ambient sits under a voice-over)
  --sound-volume 0-1         a volume on top of the level (default 1; 0.5 is 6 dB quieter, 0 silent)
  --speed N                  0.25-3: chart time against video time (2 = twice as fast, half as long; sounds follow); default: automatic,
                             from the chart's Play steps, so a video lands around 8-15 s (a short chart stays at 1×), or the look's
  --faster 1|1.5|2|3         on top of the speed (the Studio's Faster control); default 1 or the look's
  --sound-theme quiet|bold   the sound set (default: follows the tone: bold = glass and click, quiet = the same an octave lower)
  --size WxH                 output pixels, both even, 200-4096: 1080x1920 (default, 9:16), 1080x1350, 1080x1080, 1920x1080, 1500x600
  --look look.json           a Studio look (https://chartreuse.dev/docs/reference/look-format/): type sizes and weights, fonts, frame, speed, and the theme,
                             tone, paper, pattern, mode, size and sound; flags you give override it. Make one: chartreuse studio <id>
  --physics key=value        physics charts (repeatable): gravity=0.2-3 (×), restitution=0-1 (bounciness), friction=0-1,
                             drag=0-1, size=0.5-2 (×), count=0.25-2 (×), seed=N (same seed, same video); over the look's.
                             A chart reads only the keys its meta.physics lists (get_chart shows them)
  --callout at=text          one callout (repeatable, at most 2): an arrow draws itself to the point named by \`at\` (a mark's label, a
                             data value like 2024 or India, or a row index), then the note fades in. {label} and {value} quote
                             the mark: --callout "2024={label}: {value}, the warmest". Write it from your data. none: no callout
  --callout-style label|arrow|ring   pins the style of every --callout given (left out: chosen from the mark, https://chartreuse.dev/docs/guides/callouts/)
  --callout-report file      writes what each drawn callout placed, as JSON in page (CSS) px: its style, the note's box, the mark's
                             box, the arrow's tip, the rings, and the geometry checks (the note's overlap with any other text,
                             with its mark, the tip's distance to the mark, the label's distance from it); qa/callout-jev.py reads it
  --underline words[=ink]    a hand-drawn underline under those words of the title, in theme colour ink 0-5 (default 0);
                             none: no underline. Both replace the chart's own (meta.annotations) and the look's \`addons\`
  --seconds N                video length; default: until the motion settles (Play steps run through first) plus 1.5 s
  --at S                     PNG: the frame at S seconds instead of the settled final frame
  --cover                    MP4: the first frame is the finished chart (the cover a feed shows), then the motion plays
  --theme file.css|name      a theme in the Chartreuse theme format, or chartreuse/themes/<name>.css
  --mode dark|light          default dark
  --tone soft|bold           the theme's tone (default: the theme's own, soft for the built-ins)
  --paper warm|cream|frost|steel   background (needs chartreuse/themes/papers.css, installed with the core)
  --pattern none|page-dots|card-dots|graph   dot grid or Midori-style graph behind the chart
  --no-title                 the chart only, without its title and how-to-read line
  --no-mark                  leave off the small "Made with Chartreuse" mark
  --no-play                  don't step through the chart's Play steps in the video
  --fps N                    default 30 (GIF 15)
  --offline                  no network at all. Every ready-made theme's fonts ship with Chartreuse (Latin), so renders
                             look the same offline; a font you name yourself comes from a Fontsource package in your
                             project (npm i -D @fontsource-variable/<font>), else Google Fonts (never with --offline)
Browser: any Chrome, Edge or Chromium already installed is used. CHROME=/path/to/chrome (or the .app folder on a Mac) picks one.
  --dir path                 the project folder that holds chartreuse/ (default: here, then ./src: where add --dir src puts it)
  --out file                 default <id>.mp4, <id>.gif or <id>.png
Every render credits its data, small, bottom-left: the example's source (CC BY and similar licences ask for it), or yours.
Renders carry a small "Made with Chartreuse" mark, bottom-right; --no-mark leaves it off.
Exit 1 when --data doesn't fit the chart (empty or null, a missing field, text where a number goes, a value below zero for a
size, see meta.fields[].sign), or when the chart drew with page errors or printed NaN/undefined (the file is kept to look at).`;

const die = (m) => { const e = new Error(m); e.quiet = true; throw e; };
const parseWxH = (s) => { const m = String(s).match(/^(\d+)x(\d+)$/), w = +m?.[1], h = +m?.[2]; return m && w >= 200 && h >= 200 && w <= 4096 && h <= 4096 && w % 2 === 0 && h % 2 === 0 ? [w, h] : null; };

// --look: read and check the file with the project's own chartreuse/lib/look.ts (the code the page applies it with)
async function lookLib(lib, flag = "--look") {
  const src = join(lib, "look.ts");
  if (!existsSync(src) || !readFileSync(join(lib, "mount.ts"), "utf8").includes("applyLook")) die(`${flag} needs a newer core (chartreuse/lib/look.ts). Update it: npx chartreuse add <chart> --overwrite`);
  let esbuild; try { esbuild = await import("esbuild"); } catch { die("chartreuse render needs esbuild: npm i -D esbuild"); }
  const r = await esbuild.build({ entryPoints: [src], bundle: true, write: false, format: "esm", platform: "neutral", logLevel: "silent" });
  return import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
}
async function loadLook(file, lib) {
  const p = resolve(file); if (!existsSync(p)) die(`No look file at ${p}`);
  let json; try { json = JSON.parse(readFileSync(p, "utf8")); } catch (e) { die(`${file} is not valid JSON: ${e.message}`); }
  const { validateLook } = await lookLib(lib);
  const { look, errors } = validateLook(json);
  if (errors.length) die(`${file} has ${errors.length === 1 ? "a problem" : `${errors.length} problems`}:\n  ${errors.join("\n  ")}\nThe format is at https://chartreuse.dev/docs/reference/look-format/; the Studio makes valid ones (chartreuse studio <id>).`);
  return look;
}

function parse(argv) {
  const o = { _: [] }, bool = new Set(["no-title", "no-play", "no-source", "illustrative", "help", "keep", "silent", "no-mark", "offline", "cover"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith("--")) { o._.push(a); continue; }
    let [k, v] = a.slice(2).split(/=(.*)/s); if (v === undefined && !bool.has(k)) v = argv[++i];
    if (k === "unit" || k === "field" || k === "hint" || k === "label" || k === "physics" || k === "callout" || k === "underline" || (k === "format" && /=/.test(v ?? ""))) (o[k === "format" ? "fieldFormat" : k] ??= []).push(v ?? ""); else o[k] = v ?? true;
  }
  return o;
}

/** The keys of a "years plus one series per item" example, or undefined when the example has another shape. */
export function seriesShape(example) {
  if (!example || Array.isArray(example) || !Array.isArray(example.years) || !example.years.every((y) => typeof y === "number")) return;
  const lists = Object.keys(example).filter((k) => k !== "years");
  if (lists.length !== 1 || !Array.isArray(example[lists[0]]) || !example[lists[0]].length) return;
  const first = example[lists[0]][0], ks = Object.keys(first || {});
  const name = ks.find((k) => typeof first[k] === "string"), values = ks.find((k) => Array.isArray(first[k]) && first[k].length === example.years.length && first[k].every((v) => typeof v === "number"));
  if (ks.length !== 2 || !name || !values) return;
  return { list: lists[0], name, values };
}

/** CSV rows (wide: name, 2000, 2001 ...; long: year, name, value) to { years, <list>: [{ <name>, <values> }] }. */
export function pivotSeries(rows, { list, name, values }, file = "data", id = "this chart") {
  const cols = rows.columns, num = (v) => v !== "" && v != null && !Number.isNaN(+v);
  const yearCols = cols.slice(1).filter((c) => /^\d{3,4}$/.test(c.trim()));
  let years, items = new Map(), gaps = 0;
  if (cols.length > 2 && yearCols.length === cols.length - 1) { // wide
    years = yearCols.map(Number);
    for (const r of rows) items.set(r[cols[0]], yearCols.map((c) => (num(r[c]) ? +r[c] : (gaps++, 0))));
  } else if (cols.length === 3) { // long
    const numeric = cols.filter((c) => rows.every((r) => num(r[c])));
    const label = cols.find((c) => !numeric.includes(c));
    const time = numeric.find((c) => /year|date|time|period/i.test(c)) ?? numeric.slice().sort((a, b) => new Set(rows.map((r) => r[a])).size - new Set(rows.map((r) => r[b])).size)[0];
    const value = numeric.find((c) => c !== time);
    if (!label || !time || !value) die(`${file}: as CSV, ${id} takes either name, 2000, 2001, ... (one row per item) or year, name, value (one row per item and year).`);
    years = [...new Set(rows.map((r) => +r[time]))].sort((a, b) => a - b);
    const at = new Map(years.map((y, i) => [y, i]));
    for (const r of rows) { const k = r[label]; if (!items.has(k)) items.set(k, years.map(() => null)); items.get(k)[at.get(+r[time])] = +r[value]; }
    for (const v of items.values()) v.forEach((x, i) => { if (x == null) { v[i] = 0; gaps++; } });
  } else die(`${file}: as CSV, ${id} takes either name, 2000, 2001, ... (one row per item) or year, name, value (one row per item and year).`);
  if (years.length < 2 || items.size < 2) die(`${file}: ${id} needs at least 2 items and 2 years; found ${items.size} and ${years.length}.`);
  if (gaps) process.stderr.write(`${file}: ${gaps} missing value${gaps === 1 ? "" : "s"} drawn as 0.\n`);
  return { years, [list]: [...items].map(([k, v]) => ({ [name]: k, [values]: v })) };
}

// --data: JSON as is; CSV as rows typed by meta.fields (number and year columns become numbers)
async function loadData(file, meta, example, root) {
  const p = resolve(file); if (!existsSync(p)) die(`No data file at ${p}`);
  const text = readFileSync(p, "utf8");
  if (/\.json$/i.test(p)) { try { return JSON.parse(text); } catch (e) { die(`${file} is not valid JSON: ${e.message}`); } }
  // a second shape that is one list of rows (sankey's links: source, target, value) takes CSV whose columns cover it
  const listShape = !Array.isArray(example) && (meta.shapes || []).find((s) => s.when.length === 1 && (s.fields || []).some((f) => f.name.startsWith(`${s.when[0]}[].`)));
  if (listShape) { const { csvParse, tsvParse } = await importD3(root), rows = (/\.tsv$/i.test(p) ? tsvParse : csvParse)(text.replace(/^\uFEFF/, ""));
    const need = listShape.fields.filter((f) => f.name.startsWith(`${listShape.when[0]}[].`) && !f.optional).map((f) => f.name.split(".").pop());
    const miss = need.filter((k) => !rows.columns.includes(k));
    if (miss.length) die(`${file}: as CSV, ${meta.id} takes ${listShape.when[0]} with columns ${need.join(", ")}; missing ${miss.join(", ")}.`);
    const num = (v) => v !== "" && !Number.isNaN(+v), numeric = new Set(rows.columns.filter((k) => rows.some((r) => r[k] !== "") && rows.every((r) => r[k] === "" || num(r[k]))));
    return { [listShape.when[0]]: rows.map((r) => Object.fromEntries(rows.columns.map((k) => [k, numeric.has(k) && num(r[k]) ? +r[k] : r[k]]))) }; }
  // a time series per item ({ years: [...], <list>: [{ <name>, <values>: [one per year] }] }, e.g. bar-race): CSV either
  // wide (name, 2000, 2001, ...) or long (year, name, value), pivoted into that shape
  const series = seriesShape(example);
  if (series) { const { csvParse, tsvParse } = await importD3(root);
    return pivotSeries((/\.tsv$/i.test(p) ? tsvParse : csvParse)(text.replace(/^\uFEFF/, "")), series, file, meta.id); }
  if (!Array.isArray(example)) die(`${meta.id}'s data isn't a flat list of rows (see chartreuse/charts/${meta.id}/data.json), so CSV can't fill it. Pass --data rows.json in that shape.`);
  const { csvParse, tsvParse } = await importD3(root);
  const rows = (/\.tsv$/i.test(p) ? tsvParse : csvParse)(text.replace(/^﻿/, ""));
  // columns may have any names (cli/fields.mjs maps them): a column is numeric when the chart's same-named field is, or
  // when every value in it is a number
  const types = Object.fromEntries((meta.fields || []).map((f) => [f.name, f.type]));
  const num = (v) => v !== "" && !Number.isNaN(+v);
  const numeric = new Set(rows.columns.filter((k) => types[k] === "number" || types[k] === "year" || typeof example[0]?.[k] === "number" || (rows.some((r) => r[k] !== "") && rows.every((r) => r[k] === "" || num(r[k])))));
  return rows.map((r) => { const o = {}; for (const k of rows.columns) { const v = r[k]; o[k] = numeric.has(k) && num(v) ? +v : v; } return o; });
}

// --unit field=text / --format field=kind: the units of your data, set on meta.fields (the chart reads them; see src/lib/fmt.ts)
export const FORMATS = ["percent", "count", "decimal", "currency", "compact"];
export function unitFields(meta, o, data) {
  const units = o.unit || [], formats = o.fieldFormat || [];
  if ((units.length || formats.length) && !o.data) die("--unit and --format are for your own data (--data); the example keeps its units.");
  const nums = (meta.fields || []).filter((f) => f.type === "number");
  const find = (name, flag) => { let f = nums.find((x) => x.name === name) || nums.find((x) => x.name.replace(/\[[^\]]*\]/g, "").split(".").pop() === name);
    const tmpl = nums.find((x) => x.series); // your own series key, on a chart that keeps your key names
    if (!f && tmpl && Array.isArray(data) && data.some((r) => r && typeof r[name] === "number")) { f = out.get(name) || { ...tmpl, name }; if (!extra.includes(name)) extra.push(name); }
    if (!f) die(`--${flag} ${name}=…: ${meta.id} has no number field "${name}". Its number fields: ${nums.map((x) => `${x.name} (${x.unit || "no unit"})`).join(", ") || "none"}`); return f; };
  const kv = (s, flag) => { const m = String(s).match(/^([^=]+)=(.*)$/s); if (!m || !m[2].trim()) die(`--${flag} takes field=value, e.g. --${flag} ${nums[0]?.name ?? "share"}=${flag === "unit" ? "orders" : "count"}`); return [m[1].trim(), m[2].trim()]; };
  const out = new Map(), extra = []; // extra: your own series keys that --label named
  for (const s of units) { const [n, u] = kv(s, "unit"); const f = find(n, "unit"); out.set(f.name, { ...(out.get(f.name) || f), unit: u, ...(u === "%" ? { format: "percent" } : f.format === "percent" ? { format: "decimal" } : {}) }); }
  for (const s of formats) { const [n, k] = kv(s, "format"); if (!FORMATS.includes(k)) die(`--format ${n}=${k}: the format is one of ${FORMATS.join(", ")}`); const f = find(n, "format"); out.set(f.name, { ...(out.get(f.name) || f), format: k }); }
  // --label field=text: the field's description, which charts use for axis titles and tooltips
  for (const s of o.label || []) { if (!o.data) die("--label is for your own data (--data); the example keeps its own words.");
    const m = String(s).match(/^([^=]+)=(.+)$/s); if (!m) die(`--label takes field=text, e.g. --label ${meta.fields?.[0]?.name ?? "value"}="weekly orders"`);
    const n = m[1].trim(); let f = (meta.fields || []).find((x) => x.name === n || x.name.replace(/\[[^\]]*\]/g, "").split(".").pop() === n);
    // your own series key (a chart that draws one side or line per key keeps your key names): label it the same way
    const tmpl = (meta.fields || []).find((x) => x.series);
    if (!f && tmpl && Array.isArray(data) && data.some((r) => r && typeof r[n] === "number")) { f = { ...tmpl, name: n }; extra.push(n); }
    if (!f) die(`--label ${n}=…: ${meta.id} has no field "${n}". Its fields: ${(meta.fields || []).map((x) => x.name).join(", ")}`);
    // a series field (one per side or line: face-off's india and china) is also that series' name on the chart; with no --unit
    // of its own, the example's unit ("people") goes too, so the example's words don't leak into yours
    const unitSet = units.some((u) => String(u).split("=")[0].trim() === n), prev = out.get(f.name) || f;
    out.set(f.name, { ...prev, description: m[2].trim(), ...(f.series ? { label: m[2].trim(), ...(unitSet ? {} : { unit: "" }) } : {}) }); }
  // --unit changes how numbers print, not the field's words: say so when the example's description (axis titles, tooltips) still names the old unit
  const labelled = new Set((o.label || []).map((l) => String(l).split("=")[0].trim())), told = new Set();
  for (const f of out.values()) { const was = nums.find((x) => x.name === f.name);
    if (was && f.unit !== was.unit && was.unit && was.description?.includes(was.unit) && !labelled.has(f.name) && !labelled.has(f.name.replace(/\[[^\]]*\]/g, "").split(".").pop())) {
      told.add(f.name); console.error(`note: --unit ${f.name}=${f.unit} sets how its numbers print ("${f.unit}" in tooltips), but its description still says "${was.description.slice(0, 50)}" (axis titles and tooltips). Set yours: --label ${f.name}="…"`); } }
  for (const f of out.values()) if (f.percentOnly && f.format !== "percent") die(`${meta.id} only works for shares of a whole: "${f.name}" must stay a percentage (0–100). Pick another chart for ${f.unit}: npx chartreuse mcp → suggest_charts, or see llms.txt.`);
  if (data && !out.size && !shapeFor(data, null, meta)) { const keep = nums.filter((f) => !f.fixed && !/^[a-z]/i.test(f.unit || "")); if (keep.length) console.error(`note: your data keeps the example's units: ${keep.map((f) => `${f.name}="${f.unit}"${f.format ? ` (${f.format})` : ""}`).join(", ")}. If yours differ, pass --unit ${keep[0].name}=… (and --format ${keep[0].name}=count|decimal|percent|currency|compact).`); }
  if (data && !(o.label || []).length && !shapeFor(data, null, meta)) { const d = (meta.fields || []).filter((f) => f.type === "number" && !f.series && !f.fixed && f.description && !told.has(f.name));
    if (d.length) console.error(`note: the example's field descriptions are left off for your data (${d.slice(0, 3).map((f) => `${f.name}="${f.description.slice(0, 30)}"`).join(", ")}${d.length > 3 ? ", …" : ""}); name yours for axis titles and tooltips with --label ${d[0].name}="…"`); }
  // your data never wears the example's words: a number field you didn't --label loses the example's description (axis
  // titles fall back to the unit word), so "meat available for consumption" doesn't head a chart of your numbers
  if (data && o.data && !shapeFor(data, null, meta)) for (const f of nums) if (!f.fixed && f.description && !labelled.has(f.name) && !labelled.has(f.name.replace(/\[[^\]]*\]/g, "").split(".").pop()) && !out.get(f.name)?.label)
    out.set(f.name, { ...(out.get(f.name) || f), description: "" });
  // nor the example's unit word ("kg" under a chart of AI firms): a word unit you didn't set with --unit is dropped too;
  // symbol units (%, $) stay, since they also set how the numbers print
  const unitGiven = new Set(units.map((u) => String(u).split("=")[0].trim()));
  if (data && o.data && !shapeFor(data, null, meta)) for (const f of nums) if (!f.fixed && /^[a-z]/i.test(f.unit || "") && !unitGiven.has(f.name) && !unitGiven.has(f.name.replace(/\[[^\]]*\]/g, "").split(".").pop()))
    { out.set(f.name, { ...(out.get(f.name) || f), unit: "" }); console.error(`note: the example's unit "${f.unit}" (${f.name}) is left off for your data; set yours with --unit ${f.name}=…`); }
  return out.size ? [...meta.fields.map((f) => out.get(f.name) || f), ...extra.map((n) => out.get(n))] : null;
}

function themeCss(arg, root) {
  if (!arg) return "";
  const asFile = resolve(arg);
  if (existsSync(asFile) && statSync(asFile).isFile()) return readFileSync(asFile, "utf8");
  const preset = join(root, "chartreuse", "themes", `${arg.replace(/\.css$/, "")}.css`);
  if (existsSync(preset)) return readFileSync(preset, "utf8");
  const dir = join(root, "chartreuse", "themes"), have = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => f.slice(0, -4)) : [];
  die(`No theme "${arg}": not a file, and no chartreuse/themes/${arg}.css.${have.length ? ` Presets here: ${have.join(", ")}.` : ""}`);
}

// Where a project's chartreuse/ folder can be: the folder `add` wrote to (--dir), then here, then src/ (npx chartreuse add --dir src).
export function chartRoots(dir, cwd = process.cwd()) {
  const list = [dir, ".", "src"].filter((d) => d != null && d !== true).map((d) => resolve(cwd, String(d)));
  return [...new Set(list)];
}
export function findRoot(id, dir, cwd = process.cwd()) {
  const roots = chartRoots(dir, cwd);
  return { root: roots.find((r) => existsSync(join(r, "chartreuse", "charts", id, "index.ts"))), searched: roots.map((r) => join(r, "chartreuse", "charts")) };
}

// A package is "there" when node_modules/<pkg> exists in the project (or any folder above it) or in Chartreuse's own folder.
export function hasPackage(name, root) {
  for (const s of [resolve(root), PKG_ROOT]) for (let d = s; ; d = dirname(d)) { if (existsSync(join(d, "node_modules", name, "package.json"))) return true; if (dirname(d) === d) break; }
  return false;
}
// the bare packages a chart's source imports (d3, topojson-client …), read from its files and the core's
function chartPackages(...dirs) {
  const found = new Set(), re = /(?:from\s+|import\s*\(\s*|import\s+)["']([^."'\/][^"']*)["']/g;
  const walk = (d) => { let names; try { names = readdirSync(d); } catch { return; }
    for (const n of names) { const f = join(d, n), st = statSync(f); if (st.isDirectory()) walk(f);
      else if (/\.(ts|tsx|js|mjs)$/.test(n)) for (const m of readFileSync(f, "utf8").matchAll(re)) { const sp = m[1].split("/"); found.add(m[1].startsWith("@") ? sp.slice(0, 2).join("/") : sp[0]); } } };
  dirs.forEach(walk); return [...found].filter((x) => !x.startsWith("node:"));
}
// d3's CSV parser, found in the project first (npx runs this file from its cache, which has no d3)
async function importD3(root) {
  for (const base of [join(root, "package.json"), join(PKG_ROOT, "package.json")]) { try { return await import(pathToFileURL(createRequire(base).resolve("d3")).href); } catch {} }
  return import("d3");
}

function findFfmpeg(root) {
  for (const base of [join(root, "package.json"), join(PKG_ROOT, "package.json")]) {
    try { const p = createRequire(base)("ffmpeg-static"); if (p && existsSync(p)) return p; } catch {}
  }
  return "ffmpeg"; // on PATH, if it is there; checked when it starts
}

// CHROME (or CHROME_PATH, PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH): a browser already on the machine, used before anything else.
// A macOS .app folder is fine (its binary inside is found). When it is set and won't start, render says why and stops,
// rather than quietly falling back to (or asking you to download) another browser.
export function chromePath(env = process.env) {
  let p = env.CHROME || env.CHROME_PATH || env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH; if (!p) return null;
  p = resolve(p.replace(/^~(?=\/)/, env.HOME || "~"));
  if (/\.app\/?$/.test(p) && existsSync(join(p, "Contents", "MacOS"))) { const bins = readdirSync(join(p, "Contents", "MacOS")); const name = p.replace(/\/$/, "").split("/").pop().replace(/\.app$/, ""); p = join(p, "Contents", "MacOS", bins.includes(name) ? name : bins[0]); }
  return p;
}
async function launch(pw) {
  const own = chromePath();
  if (own) { if (!existsSync(own)) die(`CHROME points at ${own}, which doesn't exist. Set it to the browser's program, e.g. CHROME="/Applications/Google Chrome.app"`);
    try { return await pw.chromium.launch({ headless: true, executablePath: own, args: ["--no-sandbox"] }); } catch (e) { die(`The browser at ${own} (CHROME) wouldn't start: ${String(e.message).split("\n")[0]}`); } }
  const tries = [{}, { channel: "chrome" }, { channel: "chromium" }, { channel: "msedge" }];
  for (const t of tries) { try { return await pw.chromium.launch({ headless: true, ...t }); } catch {} }
  die("No Chrome, Edge or Chromium found for rendering. Fix: set CHROME=/path/to/chrome (any Chrome or Chromium already installed), or npx playwright-core install chromium-headless-shell");
}

// Runs in the page before anything else: a clock that only the recorder moves.
const CLOCK = () => {
  let now = 0, seq = 0, ran = 0; const epoch = Date.now(), RealDate = Date;
  const timers = new Map(), rafs = new Map();
  performance.now = () => now;
  class VDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(epoch + now); } static now() { return epoch + now; } }
  window.Date = VDate;
  let seed = 0x9e3779b9; Math.random = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const add = (fn, ms, args, every) => { const id = ++seq; if (typeof fn === "function") timers.set(id, { id, fn, args, at: now + Math.max(0, +ms || 0), every }); return id; };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, null);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, Math.max(1, +ms || 0));
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { const id = ++seq; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };
  // the chart frame's "scrolled into view" observer: report everything visible on the clock's first tick (deterministic onEnter)
  const RealIO = window.IntersectionObserver;
  window.IntersectionObserver = class { constructor(cb, opt) { if (opt && opt.root) return new RealIO(cb, opt); this.cb = cb; this.els = new Set(); }
    observe(el) { this.els.add(el); add(() => { if (this.els.has(el)) { const r = el.getBoundingClientRect(); this.cb([{ target: el, isIntersecting: true, intersectionRatio: 1, boundingClientRect: r, intersectionRect: r, rootBounds: null, time: now }], this); } }, 0, [], null); }
    unobserve(el) { this.els.delete(el); } disconnect() { this.els.clear(); } takeRecords() { return []; } };
  const run = (f, ...a) => { try { f(...a); } catch (e) { console.error(e && e.stack || String(e)); } };
  window.__crClock = {
    get now() { return now; },
    tick(ms) {
      const target = now + ms; let guard = 0;
      for (;;) { let next = null; for (const t of timers.values()) if (t.at <= target && (!next || t.at < next.at || (t.at === next.at && t.id < next.id))) next = t;
        if (!next || ++guard > 20000) break; now = Math.max(now, next.at); if (next.every != null) next.at = now + next.every; else timers.delete(next.id); run(next.fn, ...next.args); }
      now = target;
      let anim = 0; // CSS transitions/animations and element.animate(): paused, and moved to the clock's time
      for (const a of document.getAnimations()) { if (a.__t0 == null) { a.__t0 = now - ms; a.pause(); } a.currentTime = now - a.__t0;
        const end = a.effect && a.effect.getComputedTiming().endTime; if (!(a.currentTime >= end)) anim++; }
      const cbs = [...rafs.values()]; rafs.clear(); ran = cbs.length; cbs.forEach((f) => run(f, now));
      let soon = 0; for (const t of timers.values()) if (t.every == null && t.at <= now + 3000) soon++;
      return { busy: ran > 0 || anim > 0 || soon > 0, raf: ran, anim, soon };
    },
  };
};

// Fonts without the network. A render loads the theme's fonts from Google Fonts by default; where that host is blocked (CI,
// sandboxes, offline) the frame falls back to system fonts after a few seconds. Fontsource packages in the project (or next
// to the CLI) are inlined as @font-face instead, so the real fonts draw with no network at all:
//   npm i -D @fontsource-variable/inter @fontsource-variable/hanken-grotesk @fontsource-variable/geist @fontsource-variable/geist-mono @fontsource-variable/shantell-sans
// The families are the ones the stylesheet and theme name in --f-display, --f-body, --f-mono and --f-hand.
const FONT_VARS = /--f-(?:display|body|mono|hand)\s*:\s*["']?([^"',;]+)/g;
export const fontFamilies = (...css) => [...new Set(css.flatMap((c) => [...String(c || "").matchAll(FONT_VARS)].map((m) => m[1].trim())))];
export const fontPackage = (fam) => `@fontsource-variable/${fam.toLowerCase().replace(/\s+/g, "-")}`;
function fontDir(slug, roots) {
  for (const r of roots) for (let d = resolve(r); ; d = dirname(d)) {
    for (const p of [`@fontsource-variable/${slug}`, `@fontsource/${slug}`]) { const f = join(d, "node_modules", p, "files"); if (existsSync(f)) return f; }
    if (dirname(d) === d) break;
  }
  return null;
}
// the site's own fonts ship with the CLI (cli/fonts, Latin, OFL): a render needs no Fontsource package and no network for them
const BUNDLED = { "Inter": ["inter-v21", "400 800"], "Hanken Grotesk": ["hanken-grotesk-v12", "400 700"], "Geist": ["geist-v5", "400 800"], "Geist Mono": ["geist-mono-v6", "400 600"], "Shantell Sans": ["shantell-sans-v13", "400 700"] };
function bundledFace(fam) {
  const b = BUNDLED[fam], f = b && join(HERE, "fonts", `${b[0]}-latin.woff2`); if (!f || !existsSync(f)) return null;
  return `@font-face { font-family: "${fam}"; font-style: normal; font-weight: ${b[1]}; font-display: block; src: url(data:font/woff2;base64,${readFileSync(f).toString("base64")}) format("woff2"); }`;
}
/** @font-face rules (Latin, inlined as data: URLs) for every family found in a Fontsource package, else in the fonts that ship
 *  with the CLI; the rest are `missing`. */
export function localFonts(families, roots) {
  const faces = [], missing = [];
  for (const fam of families) {
    const slug = fam.toLowerCase().replace(/\s+/g, "-");
    // a Fontsource package in the project wins; then the theme fonts that ship in cli/fonts under Fontsource names
    // (Archivo, Playfair Display, IBM Plex, Source Serif 4, DM Mono, Space Mono); then the site's own five (BUNDLED)
    const shipped = join(HERE, "fonts"), dir = fontDir(slug, roots) || (existsSync(shipped) && readdirSync(shipped).some((n) => n.startsWith(`${slug}-latin-`)) ? shipped : null);
    if (!dir) { const b = bundledFace(fam); if (b) faces.push(b); else missing.push(fam); continue; }
    const files = readdirSync(dir).filter((n) => n.startsWith(`${slug}-latin-`) && n.endsWith(".woff2")), n0 = faces.length;
    const face = (file, style, weight) => `@font-face { font-family: "${fam}"; font-style: ${style}; font-weight: ${weight}; font-display: block; src: url(data:font/woff2;base64,${readFileSync(join(dir, file)).toString("base64")}) format("woff2"); }`;
    for (const style of ["normal", "italic"]) {
      const v = ["opsz", "wght", "standard", "full"].map((a) => `${slug}-latin-${a}-${style}.woff2`).find((n) => files.includes(n)); // variable: one file, every weight
      if (v) { faces.push(face(v, style, "100 900")); continue; }
      for (const n of files) { const m = n.match(new RegExp(`^${slug}-latin-(\\d{3})-${style}\\.woff2$`)); if (m) faces.push(face(n, style, m[1])); } // static: one per weight
    }
    if (faces.length === n0) missing.push(fam);
  }
  return { css: faces.join("\n"), missing };
}
const GOOGLE = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Hanken+Grotesk:wght@400;500;600;700&family=Geist:wght@400..800&family=Geist+Mono:wght@400;500;600&family=Shantell+Sans:wght@400..700&display=block">';
const noImports = (css) => String(css || "").replace(/@import\s+url\(["']?https?:[^)]*\)[^;]*;/g, "");

function pageHtml({ css, theme, papers, attrs, mode, w, h, js, mark, credit, z = 1, dpr = DPR, titled = true, fonts = { css: "", google: true } }) {
  // z: the frame's own sizes (title, padding, credit) shrink with a higher DPR so they keep the same size in the video
  const portrait = h > w, sq = h === w, q = (v) => +(v * z).toFixed(2);
  const T = q(portrait ? 34 : sq ? 28 : 30), S = q(portrait ? 13.6 : 12), /* subtitle: 0.8x body */ P = q(portrait ? 40 : 32);
  // portrait (docs/mobile.md): the chart comes first. Title at most 2 lines, 60 px at 1080 wide, shrunk to fit down to 44 px
  // (a 3rd line only past that); subtitle at most 2 lines at body size; the source wraps to 2 lines, the mark sits under it
  const W = w * dpr, TCAP = +(W * 0.0556 / dpr).toFixed(2), TMIN = +(W * 0.0407 / dpr).toFixed(2);
  // blank space (docs/mobile.md): the content starts at the top, outer padding 4.5% of the shorter side, the footer pinned
  // to the bottom; the drawing gets the rest (ctx.height)
  const PP = +(0.045 * Math.min(w, h)).toFixed(2);
  const spaceCss = `
#chart.cr-frame { padding: ${PP}px ${PP}px ${PP + q(mark || credit ? 26 : 0)}px; justify-content: flex-start; }
#chart .cr-cite { left: ${PP}px; bottom: ${q(11)}px; } .cr-mark { right: ${PP}px; }`;
  // a wide strip: stacking title over drawing leaves the drawing a sliver of height, so the title takes a left column (32%),
  // the credit sits under it, the drawing fills the right column at full height (sizes in CSS px, as on a phone)
  const side = titled && w / h >= SIDE, clamp = (n) => `display: -webkit-box; -webkit-line-clamp: ${n}; -webkit-box-orient: vertical; overflow: hidden;`;
  const sideCss = `
#chart.cr-frame { display: grid; grid-template-columns: minmax(0, 32%) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); column-gap: ${PP}px; row-gap: 0; align-items: center; padding: ${PP}px ${PP}px ${PP + (mark ? 16 : 0)}px; }
#chart .cr-head { grid-column: 1; grid-row: 1; align-self: center; padding-bottom: ${credit ? 40 : 0}px; }
#chart .cr-viz { grid-column: 2; grid-row: 1; align-self: center; justify-self: center; }
#chart .cr-title { font-size: 22px; line-height: 1.15; ${clamp(5)} }
#chart .cr-sub { font-size: 12px; line-height: 1.35; ${clamp(4)} }
#chart .cr-cite { left: ${PP}px; bottom: ${PP * 0.6}px; max-width: calc((100% - ${3 * PP}px) * 0.32); font-size: 11px; }
#chart .cr-cite-btn { align-items: flex-start; } #chart .cr-cite-txt { white-space: normal; text-overflow: clip; ${clamp(3)} }
.cr-mark { right: ${PP}px; bottom: ${PP * 0.45}px; font-size: 11px; }`;
  const portraitCss = !portrait ? (side ? sideCss : spaceCss) : `
#chart.cr-frame { padding: ${PP}px ${PP}px ${PP + q(56)}px; gap: ${q(18)}px; justify-content: flex-start; }
#chart .cr-viz { margin-block: auto; } /* a drawing that doesn't fill ctx.height sits mid-frame, not in the top half (docs/mobile.md) */
#chart .cr-title { font-size: ${TCAP}px; line-height: 1.12; }
#chart .cr-sub { font-size: 12px; color: var(--fg-2); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
#chart .cr-cite { left: ${PP}px; bottom: ${mark ? q(34) : q(12)}px; max-width: calc(100% - ${2 * PP}px); }
#chart .cr-cite-btn { align-items: flex-start; } #chart .cr-cite-dot { margin-top: ${q(5)}px; }
#chart .cr-cite-txt { white-space: normal; text-overflow: clip; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.cr-mark { left: ${PP}px; right: auto; bottom: ${q(12)}px; }`;
  return `<!doctype html><html data-theme="${mode}"${attrs}><head><meta charset="utf-8"><meta name="viewport" content="width=${w}">
${fonts.google ? GOOGLE : ""}${fonts.css ? `<style>${fonts.css}</style>` : ""}
<style>${fonts.google ? css : noImports(css)}</style>${theme ? `<style>${fonts.google ? theme : noImports(theme)}</style>` : ""}${papers ? `<style>${papers}</style>` : ""}
<style>
html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: var(--surface); }
body::after { display: none; }
.cr-touch-hint { display: none; } /* "drag a bubble..." prompts mean nothing in a video or an image */
#chart.cr-frame { position: absolute; inset: 0; border: 0; border-radius: 0; margin: 0; padding: ${P}px ${P}px ${q((portrait ? 40 : 32) + (mark || credit ? 22 : 0))}px; gap: ${q(portrait ? 28 : 18)}px; justify-content: center; }
#chart .cr-head { display: flex; flex-direction: column; gap: ${q(8)}px; }
#chart .cr-title { font-size: ${T}px; line-height: 1.15; margin: 0; }
#chart .cr-sub { font-size: ${S}px; line-height: 1.4; color: var(--fg-2); }
#chart .cr-viz { flex: none; overflow: visible; align-self: center; width: 100%; max-width: 100%; }
#chart .cr-viz > svg { min-width: 0 !important; }
#chart .cr-ctl, #chart .cr-detail, #chart .cr-bar, #chart .cr-table, #chart .cr-cite-card, .cr-tip { display: none !important; }
#chart .cr-cite { position: absolute; left: ${q(16)}px; bottom: ${q(11)}px; max-width: calc(100% - ${q(mark ? 204 : 32)}px); min-height: 0; font: 500 ${q(12)}px/1.25 var(--f-body); }
#chart .cr-cite-btn { padding: 0; gap: ${q(6)}px; } #chart .cr-cite-dot { width: ${q(7)}px; height: ${q(7)}px; }
.cr-mark { position: absolute; right: ${q(16)}px; bottom: ${q(12)}px; font: 600 ${q(13)}px/1 var(--f-body); color: var(--muted); display: flex; align-items: center; gap: ${q(6)}px; letter-spacing: .01em; z-index: 5; }
.cr-mark i { width: ${q(8)}px; height: ${q(8)}px; border-radius: 50%; background: var(--brand); }${portraitCss}
</style><script>window.__crTitleFit = ${portrait ? JSON.stringify({ cap: TCAP, min: TMIN }) : "null"}; window.__crSide = ${side};</script></head><body><div id="chart"></div>${mark ? `<div class="cr-mark"><i></i>Made with Chartreuse</div>` : ""}
<script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
}

// the bundle's entry: mount the chart when the recorder says so (after fonts), then fit it to the frame
const entry = (lib, chart, autoplay, title, look = false) => `
import { mount } from ${JSON.stringify(join(lib, "mount"))};${look ? `
import { loadLookFonts } from ${JSON.stringify(join(lib, "look"))};
window.__crLookFonts = () => loadLookFonts(window.__crLook);` : ""}
import render from ${JSON.stringify(join(chart, "index"))};
import meta from ${JSON.stringify(join(chart, "meta.json"))};
import example from ${JSON.stringify(join(chart, "data.json"))};
let release; const gate = new Promise((r) => (release = r));
window.__crPlay = (every) => { window.__crEvery = every; release(); }; window.__crPlayed = false;
// portrait: shrink the title until it fits 2 lines, from the cap down to the floor (past that it may take a 3rd line)
const fitTitle = (el) => { const f = window.__crTitleFit, t = el.querySelector(".cr-title"); if (!f || !t) return;
  for (let s = f.cap; s >= f.min - 0.01; s -= 0.25) { t.style.fontSize = s + "px"; if (t.offsetHeight <= s * 1.12 * 2 + 2) return; } t.style.fontSize = f.min + "px"; };
const space = (el) => { const head = el.querySelector(".cr-head"), cs = getComputedStyle(el);
  return el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (head && !window.__crSide ? head.offsetHeight + parseFloat(cs.rowGap || "0") : 0); };
window.__crStart = () => {
  const el = document.getElementById("chart");
  mount(el, render, { meta: { ...meta, ...(window.__crMetaPatch || {}) }, data: window.__crData ?? example, title: ${title}, source: window.__crSource === undefined ? meta.source : window.__crSource,
    ${look ? `look: window.__crLook, lookOpts: { dpr: window.devicePixelRatio, video: true },` : ""} physics: window.__crPhysics, addons: window.__crAddons,
    autoplay: ${autoplay} ? { after: () => gate, get every() { return window.__crEvery; }, onDone: () => { window.__crPlayed = true; } } : undefined,
    height: () => { fitTitle(el); return space(el); } }); // the drawing may fill the height left (ctx.height)
  const avail = space(el), viz = el.querySelector(".cr-viz");
  // charts scale with their width (viewBox svg, aspect-ratio canvas): narrow the chart until it fits the height left
  const full = viz.clientWidth; let k = 1;
  // a part that doesn't scale (a callout's caption under the drawing) makes each step fall a little short: aim 2 px under and
  // take up to 8 steps, so it lands instead of falling through to the zoom below (NEHA-168: waffle at 1080x1350)
  for (let i = 0; i < 8 && viz.scrollHeight > avail + 1; i++) { k *= (avail - 2) / viz.scrollHeight; viz.style.width = Math.floor(full * k) + "px"; }
  // the source line sits over the frame's bottom padding; one that wraps to more lines rises into the drawing's space: keep
  // the drawing (and a callout's caption under it) above it
  const cite = el.querySelector(".cr-cite"), over = () => cite && !cite.hidden && !window.__crSide ? viz.getBoundingClientRect().bottom - (cite.getBoundingClientRect().top - 6) : 0;
  for (let i = 0; i < 4 && over() > 1; i++) { const hgt = viz.getBoundingClientRect().height; k *= Math.max(0.5, (hgt - over()) / hgt); viz.style.width = Math.floor(full * k) + "px"; }
  // HTML text in the drawing only grows taller when narrowed: if narrowing didn't fit it, scale it down whole instead
  if (viz.scrollHeight > avail + 1) { viz.style.width = ""; k = Math.max(0.45, avail / viz.scrollHeight); viz.style.zoom = String(k); }
  return { steps: +(el.dataset.steps || 0), scale: k, err: el.querySelector(".cr-err")?.textContent || "" };
};`;

// --callout-report: measured in the page once the frame has settled, from the records addons.ts leaves on each drawing
// (el.__crCallouts). Every box is in page (CSS) px from the frame's top-left; × dpr gives the PNG's pixels.
// text: the note against every other visible text on the frame (svg text, the title, legends, the credit), never the chart's
// own overlaps; overlap is the depth of the worst intersection (the smaller of its width and height)
export const CALLOUT_RULES = { textOverlap: 2, tipToMark: 8, labelToMark: 24, strokeOverText: 4 };
const CALLOUT_REPORT = `(() => {
  const R = ${JSON.stringify(CALLOUT_RULES)}, r1 = (n) => Math.round(n * 10) / 10;
  const box = (r) => ({ x: r1(r.left ?? r.x), y: r1(r.top ?? r.y), w: r1(r.width ?? r.w), h: r1(r.height ?? r.h) });
  const depth = (a, b) => { const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return ix > 0 && iy > 0 ? Math.min(ix, iy) : 0; };
  const gap = (a, b) => Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)));
  const ptBox = (q, b) => Math.hypot(Math.max(0, b.x - q[0], q[0] - (b.x + b.w)), Math.max(0, b.y - q[1], q[1] - (b.y + b.h)));
  const toPage = (svg, q) => { const m = svg.getScreenCTM(); const r = new DOMPoint(q[0], q[1]).matrixTransform(m); return [r.x, r.y]; };
  const boxPage = (svg, b) => { const c = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map((q) => toPage(svg, q)), xs = c.map((q) => q[0]), ys = c.map((q) => q[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
  const shown = (e) => { if (!e || !e.isConnected) return false; const cv = e.checkVisibility; if (typeof cv === "function" && !cv.call(e, { opacityProperty: true, visibilityProperty: true })) return false;
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (+cs.opacity === 0) return false; } return true; };
  const frame = document.getElementById("chart"), vw = innerWidth, vh = innerHeight;
  const onScreen = (b) => b.w > 0.5 && b.h > 0.5 && b.x < vw && b.y < vh && b.x + b.w > 0 && b.y + b.h > 0;
  // every visible text on the frame, one box per line of HTML text and per svg text/tspan, the callouts' own left out
  const texts = [], walker = document.createTreeWalker(frame, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); ) { const s = (n.nodeValue || "").trim(), el = n.parentElement; if (!s || !el || el.closest(".cr-addon, .cr-ring-note, .cr-ring-hold, .cr-mark")) continue;
    if (!shown(el)) continue; const inSvg = el instanceof SVGElement;
    const rects = inSvg ? [el.getBoundingClientRect()] : (() => { const r = document.createRange(); r.selectNodeContents(n); return [...r.getClientRects()]; })();
    for (const q of rects) { const b = box(q); if (onScreen(b)) texts.push({ b, s: s.slice(0, 40) }); } }
  const out = [];
  for (const viz of frame.querySelectorAll(".cr-viz")) for (const c of viz.__crCallouts || []) {
    if (!c.note.isConnected) continue;
    let note;
    if (c.style === "ring") { const r = document.createRange(), tn = [...c.note.childNodes].find((n) => n.nodeType === 3); if (tn) r.selectNodeContents(tn); else r.selectNodeContents(c.note);
      const rs = [...r.getClientRects()]; note = box({ x: Math.min(...rs.map((q) => q.left)), y: Math.min(...rs.map((q) => q.top)), w: Math.max(...rs.map((q) => q.right)) - Math.min(...rs.map((q) => q.left)), h: Math.max(...rs.map((q) => q.bottom)) - Math.min(...rs.map((q) => q.top)) }); }
    else note = box(c.note.getBoundingClientRect());
    const p = toPage(c.svg, c.p), mark = c.mbox ? box(boxPage(c.svg, c.mbox)) : { x: r1(p[0]), y: r1(p[1]), w: 0, h: 0 };
    // the note's own box can hold the mark's text when a label covers it: compare against every text but the note's own
    let worst = { px: 0, text: null };
    for (const t of texts) { const d = depth(note, t.b); if (d > worst.px) worst = { px: r1(d), text: t.s }; }
    const rings = c.rings.filter((e) => e.isConnected && shown(e)).map((e) => box(e.getBoundingClientRect())).filter((b) => b.w > 1 && b.h > 1);
    const tip = c.tip ? toPage(c.svg, c.tip) : null;
    // the arrow's or ring's line where it runs over text: sampled every page px along each visible stroke
    let over = 0, crossed = null;
    for (const e of c.strokes || []) { if (!e.isConnected || !shown(e) || typeof e.getTotalLength !== "function") continue;
      let L = 0; try { L = e.getTotalLength(); } catch { continue; } const m = e.getScreenCTM(); if (!m || !(L > 0)) continue;
      const a = new DOMPoint(0, 0).matrixTransform(m), b = new DOMPoint(1, 0).matrixTransform(m), k = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = Math.min(600, Math.ceil(L * k));
      let run = 0;
      for (let i = 0; i <= n; i++) { const q = e.getPointAtLength((L * i) / n), r = new DOMPoint(q.x, q.y).matrixTransform(m);
        const t = texts.find((t) => r.x > t.b.x + 0.5 && r.x < t.b.x + t.b.w - 0.5 && r.y > t.b.y + 0.5 && r.y < t.b.y + t.b.h - 0.5);
        if (t) { run += (L * k) / n; crossed ??= t.s; } }
      over = Math.max(over, run); }
    const g = { textOverlap: worst.px, overlapsText: worst.text, markOverlap: r1(depth(note, mark)),
      strokeOverText: r1(over), strokeCrosses: crossed, tipToMark: tip ? r1(ptBox(tip, mark)) : null, labelToMark: c.style === "label" ? r1(gap(note, mark)) : null, ringsDrawn: c.style === "ring" ? rings.length : null };
    const fails = [];
    if (g.textOverlap > R.textOverlap) fails.push("note covers text (" + g.textOverlap + "px: " + JSON.stringify(g.overlapsText) + ")");
    if (g.strokeOverText > R.strokeOverText) fails.push((c.style === "arrow" ? "arrow" : "ring") + " runs over text (" + g.strokeOverText + "px: " + JSON.stringify(crossed) + ")");
    if (c.style === "arrow" && !(g.tipToMark <= R.tipToMark)) fails.push("arrow tip " + g.tipToMark + "px from its mark");
    if (c.style === "label" && !(g.labelToMark <= R.labelToMark)) fails.push("label " + g.labelToMark + "px from its mark");
    if (c.style === "ring" && !g.ringsDrawn) fails.push("no ring or outline drawn on the mark");
    if (!onScreen(note)) fails.push("note off the frame");
    out.push({ at: c.at, asked: c.asked, style: c.style, text: c.text, label: c.label, value: c.value,
      note, mark, point: p.map(r1), tip: tip && tip.map(r1), rings, ...g, pass: !fails.length, fails });
  }
  const missing = document.querySelector("[data-cr-callout-missing]")?.getAttribute("data-cr-callout-missing") ?? null;
  return { rules: R, frame: { w: vw, h: vh }, missing, callouts: out };
})()`;

export async function render(argv) {
  const o = parse(argv);
  if (o.help || !o._.length) { console.log(HELP); return; }
  const id = o._[0], found = findRoot(id, o.dir);
  if (!found.root) die(`No chart "${id}" in ${found.searched.length === 1 ? "" : "any of "}${found.searched.join(", ")}. Add it first: npx chartreuse add ${id}   (added with --dir? pass the same --dir here)`);
  const root = found.root, chart = join(root, "chartreuse", "charts", id), lib = join(root, "chartreuse", "lib");
  if (root !== resolve(".")) console.error(`note: using the chartreuse/ folder in ${root}`);
  if (!existsSync(join(lib, "mount.ts"))) die(`No chartreuse/lib/mount.ts in ${root}. Run npx chartreuse add ${id} (it installs the core too).`);
  // everything render needs from outside Chartreuse, checked before any work: one line with the fix
  const need = [...new Set([...["esbuild", "playwright-core"].filter((x) => !hasPackage(x, root)), ...chartPackages(chart, lib).filter((x) => !hasPackage(x, root))])];
  if (need.length) die(`${id} needs ${need.join(", ")}: npm i ${need.join(" ")}`);
  if (!/^png$/i.test(String(o.format || (o.out && /\.(png|gif)$/i.exec(o.out)?.[1]) || "mp4"))) {
    const ok = spawnSync(findFfmpeg(root), ["-version"], { stdio: "ignore" });
    if (ok.error || ok.status) die("ffmpeg not found. MP4 and GIF need it: npm i ffmpeg-static  (or install ffmpeg and put it on your PATH)");
  }
  // a Studio look fills in every flag you didn't give (flags win); its type, frame and speed are applied in the page
  const look = o.look ? await loadLook(o.look, lib) : null;
  if (look) {
    if (o.theme == null && look.theme !== "iroshizuku") o.theme = look.theme;
    o.tone ??= look.tone; o.mode ??= look.mode; o.size ??= look.frame.size; o.sound ??= look.motion.sound;
    if (o.paper == null && look.paper !== "own") o.paper = look.paper;
    if (o.pattern == null && look.pattern !== "none") o.pattern = look.pattern;
    if (o["sound-theme"] == null && look.motion.soundTheme !== "auto") o["sound-theme"] = look.motion.soundTheme;
    o["sound-level"] ??= look.motion.soundLevel; o["sound-volume"] ??= look.motion.soundVolume;
    if (!look.frame.citation) { if (o.data) { if (o.source == null) o["no-source"] ??= true; } else { look.frame.citation = true; console.error("note: the look hides the source line, but the example's data keeps its credit (its licence asks for it). Only your own --data can drop it."); } }
  }
  const format = String(o.format || (o.out && /\.(png|gif)$/i.exec(o.out)?.[1]) || "mp4").toLowerCase();
  if (!["mp4", "gif", "png"].includes(format)) die(`--format is mp4, gif or png, not ${format}`);
  const video = format !== "png"; // mp4 and gif share the frame capture
  const size = SIZES[o.size || "1080x1920"] ?? parseWxH(o.size); if (!size) die(`--size is WxH in pixels, both even, 200 to 4096: ${Object.keys(SIZES).join(", ")}, 1080x1350, 1500x600 …`);
  const mode = o.mode || "dark"; if (!["dark", "light"].includes(mode)) die("--mode is dark or light");
  const fps = Math.max(1, Math.min(60, +(o.fps || (format === "gif" ? 15 : 30)))), sub = Math.max(1, Math.round(1000 / fps / TICK)), step = 1000 / fps;
  const seconds = o.seconds != null ? +o.seconds : null; if (seconds != null && !(seconds > 0)) die("--seconds is a positive number");
  const out = resolve(o.out || `${id}.${format}`);
  const meta = JSON.parse(readFileSync(join(chart, "meta.json"), "utf8")), example = JSON.parse(readFileSync(join(chart, "data.json"), "utf8"));
  let data = o.data ? await loadData(o.data, meta, example, root) : null;
  if (o.field?.length && !o.data) die("--field is for your own data (--data): it says which of your keys is the chart's.");
  if (o.data) { let flags; try { flags = parseFieldFlags(o.field); } catch (e) { die(e.message); }
    const a = adaptKeys(data, example, meta, flags); // your key names → the chart's
    if (a.problems.length) die(`${o.data}: ${a.problems.length === 1 ? "one key" : "some keys"} I can't match to ${meta.id}'s by kind:\n  ${a.problems.join("\n  ")}\nThe chart's keys: chartreuse/charts/${meta.id}/data.json.`);
    if (a.renamed.length) console.error(`note: your keys → ${meta.id}'s: ${a.renamed.join(", ")}${flags.length ? "" : " (matched by kind and name; --field chart=yours to set one)"}`);
    data = a.data; }
  if (o.data) { const problems = checkData(data, example, meta); if (problems.length) die(dataError(o.data, problems, meta)); } // never the example in its place
  // physics charts: the look's physics, with --physics key=value flags on top; the chart reads only the keys meta.physics lists
  let physics = look?.physics ?? null;
  if (o.physics?.length) {
    const L = await lookLib(lib, "--physics"); if (!L.physicsFlags || !readFileSync(join(lib, "mount.ts"), "utf8").includes("physics")) die("--physics needs a newer core. Update it: npx chartreuse add " + id + " --overwrite");
    const r = L.physicsFlags(o.physics, physics ?? undefined); if (r.errors.length) die(`--physics: ${r.errors.join("; ")}`); physics = r.physics;
    const unused = o.physics.map((s) => String(s).split("=")[0].trim().replace(/^(bounciness|bounce)$/i, "restitution")).filter((k) => !(meta.physics || []).includes(k));
    if (unused.length) console.error(`note: ${id} doesn't read ${unused.join(", ")}${meta.physics?.length ? ` (its physics settings: ${meta.physics.join(", ")})` : " (it has no physics settings)"}.`);
  }
  // add-ons: the chart's own (meta.annotations), the look's, then --callout / --underline (each replaces that kind)
  let addons = null;
  if (o.callout?.length || o.underline?.length) {
    if (!readFileSync(join(lib, "mount.ts"), "utf8").includes("addons")) die("--callout and --underline need a newer core (chartreuse/lib/addons.ts). Update it: npx chartreuse add " + id + " --overwrite");
    addons = look?.addons ?? (meta.annotations || []).filter((a) => a && (a.type === "callout" || a.type === "underline"));
    if (o.callout?.length) addons = addons.filter((a) => a.type !== "callout").concat(o.callout.filter((v) => v !== "none").map((v) => {
      const m = String(v).match(/^([^=]+)=(.+)$/s); if (!m) die(`--callout takes at=text, e.g. --callout "2024={label}: {value}" (or none)`);
      const at = m[1].trim(); return { type: "callout", at: /^\d+$/.test(at) && Array.isArray(example) && +at < example.length && !example.some((r) => r && Object.values(r).some((x) => String(x) === at)) ? +at : at, text: m[2].trim(), ...(o["callout-style"] ? { style: o["callout-style"] } : {}) }; }));
    if (o.underline?.length) addons = addons.filter((a) => a.type !== "underline").concat(o.underline.filter((v) => v !== "none").map((v) => {
      const m = String(v).match(/^(.*?)(?:=([0-5]))?$/s); const words = m[1].trim(); if (!words) die('--underline takes the words of the title, e.g. --underline "warmest" or --underline "warmest=1"');
      const title = o.title != null ? String(o.title) : meta.title; if (!o["no-title"] && !title.toLowerCase().includes(words.toLowerCase())) console.error(`note: "${words}" is not in the title ("${title}"), so the underline won't draw.`);
      return { type: "underline", words, in: "title", ...(m[2] != null ? { ink: +m[2] } : {}) }; }));
    const L = await lookLib(lib, "--callout"); const errs = L.checkAddons ? L.checkAddons(addons, "add-ons") : []; if (errs.length) die(errs.join("\n"));
  } else if (look?.addons) addons = look.addons;
  else if (o.data && (meta.annotations || []).some((a) => a && (a.type === "callout" || a.type === "underline"))) { // the example's callout points at the example's marks ("Asia"); your data has its own
    addons = []; console.error(`note: the example's callouts and title underline are left off for your data. Add yours: --callout "<label>={label}: {value}", --underline "<words of your --title>"`); }
  // the credit line: the example's own source, or the user's words for their data (never the example's source on user data)
  if (!o.data && (o.source != null || o["no-source"])) die(`--source and --no-source are for your own data (--data). The example's data keeps its source: ${meta.source.publisher} (${meta.source.license}).`);
  if (o.source === true || o.source === "") die('--source needs the text of the credit, e.g. --source "Source: Eurostat, 2025"');
  if (o.illustrative && !o.data) die("--illustrative is for made-up data you pass with --data; the example's data is real and keeps its source.");
  if (o.illustrative && (o.source != null || o["no-source"])) die("--illustrative sets the credit itself; drop --source / --no-source.");
  if (!o.data && (o.title != null || o.how != null)) die("--title and --how are for your own data (--data); the example keeps its own title.");
  if (o.title === true || o.how === true) die('--title and --how need text, e.g. --title "Lattes outsell everything 2 to 1"');
  const fields = unitFields(meta, o, data);
  // --hint key=value: the chart's words and constants (meta.hints) for your data; text hints otherwise keep the example's words
  const hints = {};
  for (const h of o.hint || []) { const m = String(h).match(/^([\w.-]+)=(.*)$/s); if (!m) die(`--hint takes key=value, e.g. --hint noun=people`);
    let v = m[2]; if (/^[[{]/.test(v)) { try { v = JSON.parse(v); } catch { die(`--hint ${m[1]}: ${v} is not valid JSON`); } } else if (v !== "" && !Number.isNaN(+v)) v = +v; hints[m[1]] = v; }
  if (o.data) { const words = Object.entries(meta.hints || {}).filter(([k]) => !(k in hints)); // words, and settings tuned to the example (views, references, a map centre)
    if (words.length) console.error(`note: the example's hints are left out for your data (neutral words instead): ${words.map(([k, v]) => `${k}=${JSON.stringify(v).slice(0, 40)}`).join(", ")}. Set yours with --hint key=value (JSON for lists and objects).`); }
  // your data never gets the example's words or tuned settings (a chart skips a hint that's absent): only the hints you give
  const hinted = o.data ? { hints } : Object.keys(hints).length ? { hints: { ...(meta.hints || {}), ...hints } } : {};
  // your data never gets the example's "how to read it" line either (it describes the example: "all plastic waste thrown away in 2019")
  const how = o.how != null ? String(o.how) : o.data && meta.howToRead ? "" : null;
  if (how === "" && !o["no-title"]) console.error(`note: the example's how-to-read line is left out for your data ("${meta.howToRead.slice(0, 60)}…"). Pass --how "how to read it".`);
  const patch = o.title != null || how != null || fields || hinted.hints ? { ...(o.title != null ? { title: String(o.title) } : {}), ...(how != null ? { howToRead: how } : {}), ...(fields ? { fields } : {}), ...hinted } : null;
  // your data never wears the example's headline (it would state the example's finding about your numbers): no --title, no title
  if (o.data && !o.title && !o["no-title"]) { o["no-title"] = true; console.error(`note: your data, so the example's title ("${meta.title}") is left off. Pass --title "your finding" (and --how "how to read it") to add yours.`); }
  const source = o.illustrative ? "Illustrative data, generated by AI, not real" : o["no-source"] ? false : o.source != null ? String(o.source) : o.data ? "your data" : null; // null: meta.source
  const css = existsSync(join(root, "chartreuse", "chartreuse.css")) ? readFileSync(join(root, "chartreuse", "chartreuse.css"), "utf8") : die("No chartreuse/chartreuse.css; run npx chartreuse add again.");
  const theme = themeCss(o.theme, root);
  const pick = (k, ok) => { if (o[k] == null) return ""; if (!ok.includes(o[k])) die(`--${k} is one of ${ok.join(", ")}`); return ` data-${k}="${o[k]}"`; };
  if (o.pattern === "page-dots") o.pattern = "card-dots"; // a video has no page around the card: the dots go on the frame
  const attrs = pick("tone", ["soft", "bold"]) + pick("paper", ["warm", "cream", "frost", "steel"]) + pick("pattern", ["none", "page-dots", "card-dots", "graph"]);
  const papersFile = join(root, "chartreuse", "themes", "papers.css");
  const papers = (o.paper || o.pattern) ? (existsSync(papersFile) ? readFileSync(papersFile, "utf8") : die("No chartreuse/themes/papers.css; run npx chartreuse add <chart> --overwrite to update the core.")) : "";
  const mark = !o["no-mark"] && look?.frame.watermark !== false; // every chart is free (MIT): the mark is a credit you can turn off
  const autoplay = video && !o["no-play"];
  const baseSpeed = o.speed != null ? +o.speed : (look?.motion.speed ?? null); // null: automatic, once the chart's steps are known
  if (baseSpeed != null && !(baseSpeed >= 0.25 && baseSpeed <= 3)) die("--speed is a number from 0.25 to 3");
  const faster = o.faster != null ? +o.faster : (look?.motion.faster ?? 1);
  if (!FASTER.includes(faster)) die(`--faster is one of ${FASTER.join(", ")}`);
  let speed = effectiveSpeed({ steps: 0, speed: baseSpeed ?? 1, faster }); // set again from the steps below
  const soundLevel = String(o["sound-level"] ?? "normal"), soundVolume = o["sound-volume"] != null ? +o["sound-volume"] : 1;
  if (!(soundLevel in LEVELS)) die("--sound-level is ambient, soft or normal");
  if (!(soundVolume >= 0 && soundVolume <= 1)) die("--sound-volume is a number from 0 to 1");
  if (soundVolume === 0) o.silent = true;
  if (o.sound === false) o.silent = true; // a look file (or caller) can turn sound off
  let soundSet = o["sound-theme"] && o["sound-theme"] !== "auto" ? o["sound-theme"] : null;
  if (soundSet === "soft") soundSet = "quiet"; // old name
  if (soundSet && !["bold", "quiet"].includes(soundSet)) die("--sound-theme is quiet or bold");
  const audio = format === "mp4" && !o.silent && hasSynth(lib);
  if (format === "mp4" && !o.silent && !audio) console.error("note: your chartreuse/lib predates sound in videos, so this MP4 is silent. Update it: npx chartreuse add " + id + " --overwrite");
  if (autoplay && !readFileSync(join(lib, "mount.ts"), "utf8").includes("autoplay")) console.error("note: your chartreuse/lib/mount.ts predates autoplay, so Play steps won't run in the video. Update it: npx chartreuse add " + id + " --overwrite");

  // 1. bundle
  let esbuild, pw;
  try { esbuild = await import("esbuild"); pw = await import("playwright-core"); } catch { die("chartreuse render needs esbuild and playwright-core: npm i -D esbuild playwright-core"); }
  const nodePaths = [join(root, "node_modules"), join(PKG_ROOT, "node_modules")];
  let js;
  try {
    const r = await esbuild.build({ stdin: { contents: entry(lib, chart, autoplay, o["no-title"] ? "false" : "true", !!look) + (audio ? synthEntry(lib) : ""), resolveDir: root, loader: "js" },
      bundle: true, write: false, format: "iife", platform: "browser", target: "chrome110", nodePaths, logLevel: "silent", loader: { ".json": "json" } });
    js = r.outputFiles[0].text;
  } catch (e) {
    const miss = [...new Set((e.errors || []).map((x) => x.text.match(/Could not resolve "([^"]+)"/)?.[1]).filter(Boolean))];
    die(miss.length ? `${id} needs ${miss.join(", ")}: npm i ${miss.join(" ")}` : `Couldn't bundle ${id}: ${(e.errors || [])[0]?.text || e.message}`);
  }
  const [W, H] = size, dpr = dprFor(W, H), w = W / dpr, h = H / dpr;
  const dir = mkdtempSync(join(tmpdir(), "chartreuse-render-")), html = join(dir, "index.html");
  // fonts: inlined from Fontsource packages when the project has them; Google Fonts only for the rest (never with --offline)
  const families = fontFamilies(css, theme), local = localFonts(families, [root, PKG_ROOT]), offline = !!o.offline;
  const fonts = { css: local.css, google: !offline && local.missing.length > 0 };
  writeFileSync(html, pageHtml({ css, theme, papers, attrs, mode, w, h, js, mark, credit: source !== false, z: DPR / dpr, dpr, titled: !o["no-title"], fonts }));

  // 2. browser on the virtual clock
  const browser = await launch(pw);
  let ff = null, failed = null;
  try {
    const page = await browser.newPage({ viewport: { width: Math.round(w), height: Math.ceil(h) }, deviceScaleFactor: dpr, colorScheme: mode });
    const errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    if (offline) await page.route(/^https?:/, (r) => r.abort()); // --offline: nothing leaves the machine
    await page.addInitScript(CLOCK);
    if (audio) await page.addInitScript(startLog);

    if (audio && soundSet) await page.addInitScript((v) => { addEventListener("DOMContentLoaded", () => document.documentElement.style.setProperty("--sound-theme", v)); }, soundSet);
    await page.goto("file://" + html, { waitUntil: "load", timeout: 30000 }).catch(() => {}); // fonts may be offline: system fonts then
    // load every Latin face up front: the title is fitted to its lines once, before the chart draws
    await Promise.race([page.evaluate(() => Promise.all([...document.fonts].filter((f) => /^U\+0+-0*FF\b|U\+0-10FFFF/i.test(f.unicodeRange)).map((f) => f.load().catch(() => 0))).then(() => document.fonts.ready)), new Promise((r) => setTimeout(r, 8000))]);
    if (local.missing.length) { const off = await page.evaluate((fs) => fs.filter((f) => ![...document.fonts].some((x) => x.family.replace(/["']/g, "") === f && x.status === "loaded")), local.missing).catch(() => []);
      if (off.length) console.error(`note: ${off.join(", ")} couldn't load${offline ? " (--offline)" : " from Google Fonts"}, so system fonts stand in. For the real fonts with no network: npm i -D ${off.map(fontPackage).join(" ")}`); }
    if (data) await page.evaluate((d) => { window.__crData = d; }, data);
    if (source !== null) await page.evaluate((s) => { window.__crSource = s; }, source);
    if (patch) await page.evaluate((m) => { window.__crMetaPatch = m; }, patch);
    if (physics) await page.evaluate((p) => { window.__crPhysics = p; }, physics);
    if (addons) await page.evaluate((a) => { window.__crAddons = a; }, addons);
    // the look's sound set follows the flags given over it (the page applies the look, which sets --sound-theme)
    if (look) { look.tone = o.tone ?? look.tone; look.theme = o.theme ?? look.theme; if (o["sound-theme"]) look.motion.soundTheme = o["sound-theme"]; }
    if (look) { await page.evaluate((l) => { window.__crLook = l; }, look); await Promise.race([page.evaluate(() => window.__crLookFonts()), new Promise((r) => setTimeout(r, 5000))]); }
    const info = await page.evaluate(() => window.__crStart());
    if (info.err) die(`${id} couldn't draw: ${info.err}`);
    const cdp = await page.context().newCDPSession(page);
    const clip = { x: 0, y: 0, width: w, height: h, scale: dpr }; // without the clip's scale, CDP captures at CSS size
    const shot = async (fmt = "png") => Buffer.from((await cdp.send("Page.captureScreenshot", fmt === "png" ? { format: "png", optimizeForSpeed: true, clip } : { format: "jpeg", quality: 60, optimizeForSpeed: true, clip: { ...clip, scale: 1 } })).data, "base64");
    const tick = () => page.evaluate(([n, t]) => { let s; for (let i = 0; i < n; i++) s = window.__crClock.tick(t); return s; }, [sub, step / sub * speed]); // a look's speed: chart time runs faster or slower than video time

    // 3. the timeline: entry motion → (Play steps) → settle → hold
    // Play steps: 700 ms each like the site's Play button, quicker when there are many, so the video stays under about 40 s
    const steps = autoplay ? info.steps : 0;
    if (video) speed = effectiveSpeed({ steps, speed: baseSpeed, faster });
    if (video && baseSpeed == null && speed / faster > 1) console.error(`note: ${steps} Play steps, so it plays at ${+(speed / faster).toFixed(2)}× to land around 12 s (--speed 1 keeps normal speed)`);
    if (audio) await page.evaluate((v) => { window.__crSoundSpeed = v; }, speed);
    const every = Math.round(Math.max(300, Math.min(700, 30000 / Math.max(1, steps))));
    const cap = seconds != null ? seconds * 1000 : Math.min(60000 / Math.min(1, speed), (12000 + steps * every) / speed);
    if (video) { const warn = sizeWarning(estimate({ format, W, H, fps, seconds: videoSeconds({ steps, speed, seconds }) }), format); if (warn) console.error(`note: ${warn}`); }
    const atMs = format === "png" && o.at != null ? +o.at * 1000 : null;
    let gifFrames = 0; const gifDir = join(dir, "frames");
    if (format === "gif") mkdirSync(gifDir);
    if (format === "mp4") {
      const bin = findFfmpeg(root);
      ff = spawn(bin, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", String(fps), audio ? join(dir, "video.mp4") : out], { stdio: ["pipe", "ignore", "pipe"] });
      let ffErr = ""; ff.stderr.on("data", (d) => (ffErr += d));
      ff.done = new Promise((res, rej) => { ff.on("error", () => rej(new Error("ffmpeg not found. It comes with Chartreuse (ffmpeg-static); reinstall with: npm i ffmpeg-static"))); ff.on("close", (c) => (c ? rej(new Error(`ffmpeg failed: ${ffErr.trim()}`)) : res())); });
      ff.done.catch(() => {});
    }
    const write = format === "gif" ? async (buf) => writeFileSync(join(gifDir, `f${String(gifFrames++).padStart(5, "0")}.png`), buf) : (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once("drain", res)));
    let t = 0, frames = 0, phase = steps ? "enter" : "settle", idle = 0, same = 0, prev = null, holdLeft = Math.round(HOLD / step), last = null, settledAt = null;
    const idleNeed = Math.round(300 / step), sameNeed = Math.round(1500 / step);
    for (;;) {
      const s = await tick(); t += step;
      const capture = video || frames % 10 === 0 || (atMs != null && t >= atMs);
      const buf = capture ? await shot(video ? "png" : "jpeg") : null;
      if (video) await write(buf);
      frames++;
      if (seconds != null && frames >= Math.round(seconds * fps) && video) break; // count frames: summed 33.3 ms steps overshot by one
      if (atMs != null) { if (t >= atMs) break; continue; }
      // settled: nothing scheduled for a moment, or (endless loops that draw nothing new) the picture stopped changing
      idle = s.busy ? 0 : idle + 1;
      if (buf) { if (prev && buf.equals(prev)) same += video ? 1 : 10; else same = 0; prev = buf; }
      const settled = idle >= idleNeed || same >= sameNeed;
      if (phase === "enter" && (settled || t >= 8000 / speed)) { await page.evaluate((e) => window.__crPlay(e), every); phase = "play"; idle = 0; same = 0; continue; }
      if (phase === "play") { if (await page.evaluate(() => window.__crPlayed)) { phase = "settle"; idle = 0; same = 0; } else if (t < cap) continue; else phase = "settle"; }
      if (phase === "settle" && (settled || t >= cap) && t >= Math.min(MIN_MS - HOLD, cap)) { phase = "hold"; settledAt = t; if (format === "png") break; }
      if (phase === "hold" && (seconds == null) && --holdLeft <= 0) break;
      if (t >= cap + HOLD) break;
    }
    if (format === "png") last = await shot("png");
    // what reached the screen: numbers that failed to compute show as NaN, undefined, Infinity or Invalid Date
    const shown = await page.evaluate(() => { const el = document.getElementById("chart"), out = [];
      const skip = (n) => n.parentElement?.closest(".cr-head, .cr-cite, .cr-ctl, .cr-detail, .cr-bar, .cr-table");
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode()) && out.length < 5) { const t = n.textContent || ""; if (!skip(n) && /\bNaN\b|\bundefined\b|-?Infinity\b|Invalid Date/.test(t)) out.push(t.trim().slice(0, 60)); }
      // and in the drawing's geometry and styles (a NaN there draws nothing, often without a console error)
      for (const e of el.querySelectorAll(".cr-viz *")) { if (out.length >= 5) break;
        for (const at of e.attributes) if (/\bNaN\b|Infinity/.test(at.value)) { out.push(`<${e.tagName.toLowerCase()} ${at.name}="${at.value.slice(0, 40)}">`); break; } }
      return out; });
    let snd = null, gif = null;
    if (format === "gif") gif = await encodeGif({ bin: findFfmpeg(root), frames: gifDir, dir, fps, W, H, out });
    else if (format === "mp4") { ff.stdin.end(); await ff.done; ff = null;
      let shift = 0;
      if (o.cover && prev) { // --cover: the settled chart as frame 0, so the cover a feed picks is the whole chart; sound moves one frame later
        const v = audio ? join(dir, "video.mp4") : out, png = join(dir, "cover.png"), tmp = join(dir, "covered.mp4"); writeFileSync(png, prev);
        const r = spawnSync(findFfmpeg(root), ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", png, "-i", v, "-filter_complex", "[0:v]format=yuv420p,setsar=1[c];[1:v]setsar=1[m];[c][m]concat=n=2:v=1[o]",
          "-map", "[o]", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", String(fps), tmp], { encoding: "utf8" });
        if (r.status) die(`--cover: ffmpeg failed: ${(r.stderr || "").trim()}`);
        renameSync(tmp, v); frames += 1; shift = 1000 / fps; }
      if (audio) snd = await addSoundTrack({ page, bin: findFfmpeg(root), video: join(dir, "video.mp4"), out, dir, frames, fps, step, speed, level: soundLevel, volume: soundVolume, shift }); }
    else if (format === "png") writeFileSync(out, last);
    const real = errors.filter((e) => !/fonts\.g|net::ERR/.test(e));
    if (real.length) console.error(`page errors:\n  ${real.slice(0, 5).join("\n  ")}`);
    if (shown.length) console.error(`on screen: ${shown.map((t) => JSON.stringify(t)).join(", ")}`);
    if (o["callout-report"]) { const rep = await page.evaluate(CALLOUT_REPORT); writeFileSync(resolve(String(o["callout-report"])), JSON.stringify({ id, size: `${W}x${H}`, dpr, ...rep }, null, 1) + "\n"); }
    const lost = await page.evaluate(() => document.querySelector("[data-cr-callout-missing]")?.getAttribute("data-cr-callout-missing") ?? null);
    if (lost != null) console.error(`note: the callout at "${lost}" found no drawn mark (or one too small or too big to point at), so it isn't drawn; check its "at" against the marks' labels`);
    failed = real.length || shown.length ? `${id} drew with ${real.length ? `${real.length} page error${real.length > 1 ? "s" : ""}` : ""}${real.length && shown.length ? " and " : ""}${shown.length ? "values that didn't compute" : ""}, so ${basename(out)} is likely broken (kept for a look). Check your data against chartreuse/charts/${id}/data.json.` : null;
    const secs = (frames / fps).toFixed(1);
    console.log(`${basename(out)}  ${gif ? `${gif.w}x${gif.h}` : `${W}x${H}`}  ${gif ? `${Math.round(frames * gif.fps / fps / (gif.speedup || 1))} frames at ${gif.fps} fps, ${(frames / fps / (gif.speedup || 1)).toFixed(1)} s, loops, silent, ${(gif.bytes / 1e6).toFixed(2)} MB${gif.speedup ? ` (sped up ${gif.speedup}× to fit ${GIF_MAX / 1e6} MB)` : gif.tries > 1 ? ` (re-encoded to fit ${GIF_MAX / 1e6} MB)` : ""}` : format === "mp4" ? `${frames} frames, ${secs} s, ${snd ? `sound: ${snd.count} events (${Object.entries(snd.roles).map(([k, v]) => `${v} ${k}`).join(", ")}), ${snd.lufs == null ? "no audible sound" : `${snd.lufs.toFixed(1)} LUFS (${soundLevel}${soundVolume < 1 ? ` × ${soundVolume}` : ""}), peak ${snd.peak?.toFixed(1)} dBFS, noise floor ${snd.floor.before?.toFixed(1) ?? "-"} → ${snd.floor.after?.toFixed(1) ?? "-"} dB, typical hit ${snd.hits.before.toFixed(1)} → ${snd.hits.after?.toFixed(1) ?? "-"} dBFS${snd.tones.length ? `, ${snd.tones.length} tones notched` : ""}`}` : "silent"}` : `at ${((atMs ?? t) / 1000).toFixed(1)} s`}${source === false ? "  ·  no credit line" : `  ·  credit: ${source ?? meta.source.publisher}`}${mark ? `  ·  "Made with Chartreuse" mark (--no-mark leaves it off)` : ""}`);
    console.log(`  ${out}`);
  } finally {
    if (ff) { try { ff.stdin.destroy(); ff.kill("SIGKILL"); } catch {} }
    await browser.close().catch(() => {});
    if (o.keep) console.log(`  page kept: ${html}`); else rmSync(dir, { recursive: true, force: true });
  }
  if (failed) die(failed); // exit 1: scripts and agents check the exit code
  const star = starNote(); if (star) console.error(`\n${star}  (shown once; CHARTREUSE_NO_STAR=1 turns it off)`);
}
