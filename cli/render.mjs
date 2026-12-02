// `npx chartreuse render <id>`: a chart from your project (chartreuse/charts/<id>/) as an MP4 or PNG, made on your machine.
// How: esbuild bundles the chart with mount() into a page, headless Chromium (playwright-core) opens it on a virtual clock
// (performance.now, Date, requestAnimationFrame, timers and CSS animations all follow it), the recorder advances the clock
// one frame at a time and screenshots each frame, and ffmpeg (ffmpeg-static) joins them into an H.264 MP4. Silent in v1.
import { readFileSync, writeFileSync, existsSync, mkdtempSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, resolve, dirname, extname, basename } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { hasPro } from "./pro.mjs";

const HERE = dirname(fileURLToPath(import.meta.url)), PKG_ROOT = resolve(HERE, "..");
const SIZES = { "1080x1920": [1080, 1920], "1920x1080": [1920, 1080], "1080x1080": [1080, 1080] };
const DPR = 1.5;               // 1080 px wide = 720 CSS px: phone-sized text, and wide enough for the charts' 600-unit viewBox
const TICK = 1000 / 60;        // the page runs at 60 Hz like a real screen (physics that step once per frame keep their speed)
const HOLD = 1500, MIN_MS = 2000;

export const HELP = `chartreuse render <id> [options]     a chart as an MP4 or PNG, made on your machine from chartreuse/charts/<id>/

  --data rows.csv|rows.json  your rows, same fields as chartreuse/charts/<id>/data.json (CSV only for charts whose data is a list of rows)
  --source "text"            with --data: the credit line for your data (default "Source: your data")
  --no-source                with --data: no credit line (the example's own source always stays credited)
  --format mp4|png           default mp4 (H.264, 30 fps, silent: sound in the video comes in v2)
  --size WxH                 output pixels, both even, 200-4096: 1080x1920 (default, 9:16), 1080x1350, 1080x1080, 1920x1080, 1500x600
  --look look.json           a Studio look (docs/look-format.md): type sizes and weights, fonts, frame, speed, and the theme,
                             tone, paper, pattern, mode, size and sound; flags you give override it. Make one: chartreuse studio <id>
  --seconds N                video length; default: until the motion settles (Play steps run through first) plus 1.5 s
  --at S                     PNG: the frame at S seconds instead of the settled final frame
  --theme file.css|name      a theme in the Chartreuse theme format, or chartreuse/themes/<name>.css
  --mode dark|light          default dark
  --tone soft|bold           the theme's tone (default: the theme's own, soft for the built-ins)
  --paper warm|cream|frost|steel   background (needs chartreuse/themes/papers.css, installed with the core)
  --pattern none|page-dots|card-dots|graph   dot grid or Midori-style graph behind the chart
  --no-title                 the chart only, without its title and how-to-read line
  --no-play                  don't step through the chart's Play steps in the video
  --fps N                    default 30
  --dir path                 the project folder that holds chartreuse/ (default: here)
  --out file                 default <id>.mp4 or <id>.png
Every render credits its data, small, bottom-left: the example's source (CC BY and similar licences ask for it), or yours.
Free charts carry a small "Made with Chartreuse" mark, bottom-right; Pro renders are clean.`;

const die = (m) => { const e = new Error(m); e.quiet = true; throw e; };
const parseWxH = (s) => { const m = String(s).match(/^(\d+)x(\d+)$/), w = +m?.[1], h = +m?.[2]; return m && w >= 200 && h >= 200 && w <= 4096 && h <= 4096 && w % 2 === 0 && h % 2 === 0 ? [w, h] : null; };

// --look: read and check the file with the project's own chartreuse/lib/look.ts (the code the page applies it with)
async function loadLook(file, lib) {
  const p = resolve(file); if (!existsSync(p)) die(`No look file at ${p}`);
  let json; try { json = JSON.parse(readFileSync(p, "utf8")); } catch (e) { die(`${file} is not valid JSON: ${e.message}`); }
  const src = join(lib, "look.ts");
  if (!existsSync(src) || !readFileSync(join(lib, "mount.ts"), "utf8").includes("applyLook")) die("--look needs a newer core (chartreuse/lib/look.ts). Update it: npx chartreuse add <chart> --overwrite");
  let esbuild; try { esbuild = await import("esbuild"); } catch { die("chartreuse render needs esbuild: npm i -D esbuild"); }
  const r = await esbuild.build({ entryPoints: [src], bundle: true, write: false, format: "esm", platform: "neutral", logLevel: "silent" });
  const { validateLook } = await import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
  const { look, errors } = validateLook(json);
  if (errors.length) die(`${file} has ${errors.length === 1 ? "a problem" : `${errors.length} problems`}:\n  ${errors.join("\n  ")}\nThe format is in docs/look-format.md; the Studio makes valid ones (chartreuse studio <id>).`);
  return look;
}

function parse(argv) {
  const o = { _: [] }, bool = new Set(["no-title", "no-play", "no-source", "help", "keep"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]; if (!a.startsWith("--")) { o._.push(a); continue; }
    let [k, v] = a.slice(2).split(/=(.*)/s); if (v === undefined && !bool.has(k)) v = argv[++i]; o[k] = v ?? true;
  }
  return o;
}

// --data: JSON as is; CSV as rows typed by meta.fields (number and year columns become numbers)
async function loadData(file, meta, example) {
  const p = resolve(file); if (!existsSync(p)) die(`No data file at ${p}`);
  const text = readFileSync(p, "utf8");
  if (/\.json$/i.test(p)) { try { return JSON.parse(text); } catch (e) { die(`${file} is not valid JSON: ${e.message}`); } }
  if (!Array.isArray(example)) die(`${meta.id}'s data isn't a flat list of rows (see chartreuse/charts/${meta.id}/data.json), so CSV can't fill it. Pass --data rows.json in that shape.`);
  const { csvParse, tsvParse } = await import("d3");
  const rows = (/\.tsv$/i.test(p) ? tsvParse : csvParse)(text.replace(/^﻿/, ""));
  const types = Object.fromEntries((meta.fields || []).map((f) => [f.name, f.type]));
  const missing = Object.keys(types).filter((k) => example[0] && k in example[0] && !rows.columns.includes(k));
  if (missing.length) die(`${file} is missing column${missing.length > 1 ? "s" : ""} ${missing.join(", ")} (fields: ${Object.keys(types).join(", ")})`);
  return rows.map((r) => { const o = {}; for (const k of rows.columns) { const v = r[k], t = types[k], ex = example[0]?.[k];
    o[k] = (t === "number" || t === "year" || typeof ex === "number") && v !== "" && !Number.isNaN(+v) ? +v : v; } return o; });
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

function findFfmpeg(root) {
  for (const base of [join(root, "package.json"), join(PKG_ROOT, "package.json")]) {
    try { const p = createRequire(base)("ffmpeg-static"); if (p && existsSync(p)) return p; } catch {}
  }
  return "ffmpeg"; // on PATH, if it is there; checked when it starts
}

async function launch(pw) {
  const tries = [process.env.CHROME ? { executablePath: process.env.CHROME } : null, {}, { channel: "chrome" }, { channel: "chromium" }].filter(Boolean);
  for (const t of tries) { try { return await pw.chromium.launch({ headless: true, ...t }); } catch {} }
  die("No Chromium found for rendering. Fix: npx playwright-core install chromium-headless-shell  (or install Google Chrome, or set CHROME=/path/to/chrome)");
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

function pageHtml({ css, theme, papers, attrs, mode, w, h, js, mark, credit }) {
  const portrait = h > w, sq = h === w;
  const T = portrait ? 34 : sq ? 28 : 30, S = portrait ? 17 : 15, P = portrait ? 40 : 32;
  return `<!doctype html><html data-theme="${mode}"${attrs}><head><meta charset="utf-8"><meta name="viewport" content="width=${w}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Hanken+Grotesk:wght@400;500;600;700&family=Geist:wght@400..800&family=Geist+Mono:wght@400;500;600&family=Shantell+Sans:wght@400..700&display=block">
<style>${css}</style>${theme ? `<style>${theme}</style>` : ""}${papers ? `<style>${papers}</style>` : ""}
<style>
html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; background: var(--surface); }
body::after { display: none; }
#chart.cr-frame { position: absolute; inset: 0; border: 0; border-radius: 0; margin: 0; padding: ${P}px ${P}px ${P + (mark || credit ? 22 : 0)}px; gap: ${portrait ? 28 : 18}px; justify-content: center; }
#chart .cr-head { display: flex; flex-direction: column; gap: 8px; }
#chart .cr-title { font-size: ${T}px; line-height: 1.15; margin: 0; }
#chart .cr-sub { font-size: ${S}px; line-height: 1.4; color: var(--fg-2); }
#chart .cr-viz { flex: none; overflow: visible; align-self: center; width: 100%; max-width: 100%; }
#chart .cr-viz > svg { min-width: 0 !important; }
#chart .cr-ctl, #chart .cr-detail, #chart .cr-bar, #chart .cr-table, #chart .cr-cite-card, .cr-tip { display: none !important; }
#chart .cr-cite { position: absolute; left: 16px; bottom: 11px; max-width: calc(100% - ${mark ? 204 : 32}px); min-height: 0; font: 500 12px/1.25 var(--f-body); }
#chart .cr-cite-btn { padding: 0; gap: 6px; } #chart .cr-cite-dot { width: 7px; height: 7px; }
.cr-mark { position: absolute; right: 16px; bottom: 12px; font: 600 13px/1 var(--f-body); color: var(--muted); display: flex; align-items: center; gap: 6px; letter-spacing: .01em; z-index: 5; }
.cr-mark i { width: 8px; height: 8px; border-radius: 50%; background: var(--brand); }
</style></head><body><div id="chart"></div>${mark ? `<div class="cr-mark"><i></i>Made with Chartreuse</div>` : ""}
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
window.__crStart = () => {
  const el = document.getElementById("chart");
  mount(el, render, { meta, data: window.__crData ?? example, title: ${title}, source: window.__crSource === undefined ? meta.source : window.__crSource,
    ${look ? `look: window.__crLook, lookOpts: { dpr: ${DPR}, video: true },` : ""}
    autoplay: ${autoplay} ? { after: () => gate, get every() { return window.__crEvery; }, onDone: () => { window.__crPlayed = true; } } : undefined });
  const viz = el.querySelector(".cr-viz"), head = el.querySelector(".cr-head"), cs = getComputedStyle(el);
  const avail = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (head ? head.offsetHeight + parseFloat(cs.rowGap || "0") : 0);
  // charts scale with their width (viewBox svg, aspect-ratio canvas): narrow the chart until it fits the height left
  const full = viz.clientWidth; let k = 1;
  for (let i = 0; i < 4 && viz.scrollHeight > avail + 1; i++) { k *= avail / viz.scrollHeight; viz.style.width = Math.floor(full * k) + "px"; }
  return { steps: +(el.dataset.steps || 0), scale: k, err: el.querySelector(".cr-err")?.textContent || "" };
};`;

export async function render(argv) {
  const o = parse(argv);
  if (o.help || !o._.length) { console.log(HELP); return; }
  const id = o._[0], root = resolve(o.dir || "."), chart = join(root, "chartreuse", "charts", id), lib = join(root, "chartreuse", "lib");
  if (!existsSync(join(chart, "index.ts"))) die(`No chart "${id}" in ${join(root, "chartreuse", "charts")}. Add it first: npx chartreuse add ${id}`);
  if (!existsSync(join(lib, "mount.ts"))) die(`No chartreuse/lib/mount.ts in ${root}. Run npx chartreuse add ${id} (it installs the core too).`);
  // a Studio look fills in every flag you didn't give (flags win); its type, frame and speed are applied in the page
  const look = o.look ? await loadLook(o.look, lib) : null;
  if (look) {
    if (o.theme == null && look.theme !== "iroshizuku") o.theme = look.theme;
    o.tone ??= look.tone; o.mode ??= look.mode; o.size ??= look.frame.size; o.sound ??= look.motion.sound;
    if (o.paper == null && look.paper !== "own") o.paper = look.paper;
    if (o.pattern == null && look.pattern !== "none") o.pattern = look.pattern;
    if (o["sound-theme"] == null && look.motion.soundTheme !== "auto") o["sound-theme"] = look.motion.soundTheme;
    if (!look.frame.citation) { if (o.data) { if (o.source == null) o["no-source"] ??= true; } else { look.frame.citation = true; console.error("note: the look hides the source line, but the example's data keeps its credit (its licence asks for it). Only your own --data can drop it."); } }
  }
  const format = String(o.format || (o.out && /\.png$/i.test(o.out) ? "png" : "mp4")).toLowerCase();
  if (!["mp4", "png"].includes(format)) die(`--format is mp4 or png, not ${format}`);
  const size = SIZES[o.size || "1080x1920"] ?? parseWxH(o.size); if (!size) die(`--size is WxH in pixels, both even, 200 to 4096: ${Object.keys(SIZES).join(", ")}, 1080x1350, 1500x600 …`);
  const mode = o.mode || "dark"; if (!["dark", "light"].includes(mode)) die("--mode is dark or light");
  const fps = Math.max(1, Math.min(60, +(o.fps || 30))), sub = Math.max(1, Math.round(1000 / fps / TICK)), step = 1000 / fps;
  const seconds = o.seconds != null ? +o.seconds : null; if (seconds != null && !(seconds > 0)) die("--seconds is a positive number");
  const out = resolve(o.out || `${id}.${format}`);
  const meta = JSON.parse(readFileSync(join(chart, "meta.json"), "utf8")), example = JSON.parse(readFileSync(join(chart, "data.json"), "utf8"));
  const data = o.data ? await loadData(o.data, meta, example) : null;
  // the credit line: the example's own source, or the user's words for their data (never the example's source on user data)
  if (!o.data && (o.source != null || o["no-source"])) die(`--source and --no-source are for your own data (--data). The example's data keeps its source: ${meta.source.publisher} (${meta.source.license}).`);
  if (o.source === true || o.source === "") die('--source needs the text of the credit, e.g. --source "Source: Eurostat, 2025"');
  const source = o["no-source"] ? false : o.source != null ? String(o.source) : o.data ? "your data" : null; // null: meta.source
  const css = existsSync(join(root, "chartreuse", "chartreuse.css")) ? readFileSync(join(root, "chartreuse", "chartreuse.css"), "utf8") : die("No chartreuse/chartreuse.css; run npx chartreuse add again.");
  const theme = themeCss(o.theme, root);
  const pick = (k, ok) => { if (o[k] == null) return ""; if (!ok.includes(o[k])) die(`--${k} is one of ${ok.join(", ")}`); return ` data-${k}="${o[k]}"`; };
  if (o.pattern === "page-dots") o.pattern = "card-dots"; // a video has no page around the card: the dots go on the frame
  const attrs = pick("tone", ["soft", "bold"]) + pick("paper", ["warm", "cream", "frost", "steel"]) + pick("pattern", ["none", "page-dots", "card-dots", "graph"]);
  const papersFile = join(root, "chartreuse", "themes", "papers.css");
  const papers = (o.paper || o.pattern) ? (existsSync(papersFile) ? readFileSync(papersFile, "utf8") : die("No chartreuse/themes/papers.css; run npx chartreuse add <chart> --overwrite to update the core.")) : "";
  const mark = !(meta.tier === "pro" || (await hasPro()));
  const autoplay = format === "mp4" && !o["no-play"];
  if (autoplay && !readFileSync(join(lib, "mount.ts"), "utf8").includes("autoplay")) console.error("note: your chartreuse/lib/mount.ts predates autoplay, so Play steps won't run in the video. Update it: npx chartreuse add " + id + " --overwrite");

  // 1. bundle
  let esbuild, pw;
  try { esbuild = await import("esbuild"); pw = await import("playwright-core"); } catch { die("chartreuse render needs esbuild and playwright-core: npm i -D esbuild playwright-core"); }
  const nodePaths = [join(root, "node_modules"), join(PKG_ROOT, "node_modules")];
  let js;
  try {
    const r = await esbuild.build({ stdin: { contents: entry(lib, chart, autoplay, o["no-title"] ? "false" : "true", !!look), resolveDir: root, loader: "js" },
      bundle: true, write: false, format: "iife", platform: "browser", target: "chrome110", nodePaths, logLevel: "silent", loader: { ".json": "json" } });
    js = r.outputFiles[0].text;
  } catch (e) {
    const miss = [...new Set((e.errors || []).map((x) => x.text.match(/Could not resolve "([^"]+)"/)?.[1]).filter(Boolean))];
    die(miss.length ? `${id} needs ${miss.join(", ")}: npm i ${miss.join(" ")}` : `Couldn't bundle ${id}: ${(e.errors || [])[0]?.text || e.message}`);
  }
  const [W, H] = size, w = W / DPR, h = H / DPR;
  const dir = mkdtempSync(join(tmpdir(), "chartreuse-render-")), html = join(dir, "index.html");
  writeFileSync(html, pageHtml({ css, theme, papers, attrs, mode, w, h, js, mark, credit: source !== false }));

  // 2. browser on the virtual clock
  const browser = await launch(pw);
  let ff = null;
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: DPR, colorScheme: mode });
    const errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.addInitScript(CLOCK);
    await page.goto("file://" + html, { waitUntil: "load", timeout: 30000 }).catch(() => {}); // fonts may be offline: system fonts then
    await Promise.race([page.evaluate(() => document.fonts.ready.then(() => 1)), new Promise((r) => setTimeout(r, 5000))]);
    if (data) await page.evaluate((d) => { window.__crData = d; }, data);
    if (source !== null) await page.evaluate((s) => { window.__crSource = s; }, source);
    if (look) { await page.evaluate((l) => { window.__crLook = l; }, look); await Promise.race([page.evaluate(() => window.__crLookFonts()), new Promise((r) => setTimeout(r, 5000))]); }
    const info = await page.evaluate(() => window.__crStart());
    if (info.err) die(`${id} couldn't draw: ${info.err}`);
    const cdp = await page.context().newCDPSession(page);
    const clip = { x: 0, y: 0, width: w, height: h, scale: DPR }; // without the clip's scale, CDP captures at CSS size
    const shot = async (fmt = "png") => Buffer.from((await cdp.send("Page.captureScreenshot", fmt === "png" ? { format: "png", optimizeForSpeed: true, clip } : { format: "jpeg", quality: 60, optimizeForSpeed: true, clip: { ...clip, scale: 1 } })).data, "base64");
    const tick = () => page.evaluate(([n, t]) => { let s; for (let i = 0; i < n; i++) s = window.__crClock.tick(t); return s; }, [sub, step / sub * (look?.motion.speed ?? 1)]); // a look's speed: chart time runs faster or slower than video time

    // 3. the timeline: entry motion → (Play steps) → settle → hold
    // Play steps: 700 ms each like the site's Play button, quicker when there are many, so the video stays under about 40 s
    const steps = autoplay ? info.steps : 0, every = Math.round(Math.max(300, Math.min(700, 30000 / Math.max(1, steps))));
    const cap = seconds != null ? seconds * 1000 : Math.min(60000, 12000 + steps * every);
    const atMs = format === "png" && o.at != null ? +o.at * 1000 : null;
    if (format === "mp4") {
      const bin = findFfmpeg(root);
      ff = spawn(bin, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", String(fps), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-r", String(fps), out], { stdio: ["pipe", "ignore", "pipe"] });
      let ffErr = ""; ff.stderr.on("data", (d) => (ffErr += d));
      ff.done = new Promise((res, rej) => { ff.on("error", () => rej(new Error("ffmpeg not found. It comes with Chartreuse (ffmpeg-static); reinstall with: npm i ffmpeg-static"))); ff.on("close", (c) => (c ? rej(new Error(`ffmpeg failed: ${ffErr.trim()}`)) : res())); });
      ff.done.catch(() => {});
    }
    const write = (buf) => new Promise((res) => (ff.stdin.write(buf) ? res() : ff.stdin.once("drain", res)));
    let t = 0, frames = 0, phase = steps ? "enter" : "settle", idle = 0, same = 0, prev = null, holdLeft = Math.round(HOLD / step), last = null, settledAt = null;
    const idleNeed = Math.round(300 / step), sameNeed = Math.round(1500 / step);
    for (;;) {
      const s = await tick(); t += step;
      const capture = format === "mp4" || frames % 10 === 0 || (atMs != null && t >= atMs);
      const buf = capture ? await shot(format === "mp4" ? "png" : "jpeg") : null;
      if (format === "mp4") await write(buf);
      frames++;
      if (seconds != null && t >= seconds * 1000 && format === "mp4") break;
      if (atMs != null) { if (t >= atMs) break; continue; }
      // settled: nothing scheduled for a moment, or (endless loops that draw nothing new) the picture stopped changing
      idle = s.busy ? 0 : idle + 1;
      if (buf) { if (prev && buf.equals(prev)) same += format === "mp4" ? 1 : 10; else same = 0; prev = buf; }
      const settled = idle >= idleNeed || same >= sameNeed;
      if (phase === "enter" && (settled || t >= 8000)) { await page.evaluate((e) => window.__crPlay(e), every); phase = "play"; idle = 0; same = 0; continue; }
      if (phase === "play") { if (await page.evaluate(() => window.__crPlayed)) { phase = "settle"; idle = 0; same = 0; } else if (t < cap) continue; else phase = "settle"; }
      if (phase === "settle" && (settled || t >= cap) && t >= Math.min(MIN_MS - HOLD, cap)) { phase = "hold"; settledAt = t; if (format === "png") break; }
      if (phase === "hold" && (seconds == null) && --holdLeft <= 0) break;
      if (t >= cap + HOLD) break;
    }
    if (format === "png") last = await shot("png");
    if (format === "mp4") { ff.stdin.end(); await ff.done; ff = null; }
    else writeFileSync(out, last);
    const real = errors.filter((e) => !/fonts\.g|net::ERR/.test(e));
    if (real.length) console.error(`page errors:\n  ${real.slice(0, 5).join("\n  ")}`);
    const secs = (frames / fps).toFixed(1);
    console.log(`${basename(out)}  ${W}x${H}  ${format === "mp4" ? `${frames} frames, ${secs} s, silent` : `at ${((atMs ?? t) / 1000).toFixed(1)} s`}${source === false ? "  ·  no credit line" : `  ·  credit: ${source ?? meta.source.publisher}`}${mark ? `  ·  "Made with Chartreuse" mark (Pro renders are clean)` : ""}`);
    console.log(`  ${out}`);
  } finally {
    if (ff) { try { ff.stdin.destroy(); ff.kill("SIGKILL"); } catch {} }
    await browser.close().catch(() => {});
    if (o.keep) console.log(`  page kept: ${html}`); else rmSync(dir, { recursive: true, force: true });
  }
}
