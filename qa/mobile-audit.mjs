// Mobile audit: measures every chart on a phone (390×844, light) and in its 9:16 export (1080×1920 PNG), writes
// qa/mobile-audit.json (metrics + verdict per chart, see docs/mobile.md) and screenshots to qa/shots/mobile/.
//   CR_URL=http://127.0.0.1:5285 CR_PROJ=$TMPDIR/cr-proj node qa/mobile-audit.mjs [ids...] [--only phone|export] [--verdict]
// CR_PROJ: a project with chartreuse/ installed (core + every chart), for `chartreuse render`. --verdict only recomputes verdicts.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { verdict } from "./mobile-rule.mjs";
const run = promisify(execFile);
const ROOT = new URL("..", import.meta.url).pathname, OUT = ROOT + "qa/shots/mobile/", JSON_OUT = process.env.CR_OUT || ROOT + "qa/mobile-audit.json";
const BASE = process.env.CR_URL || "http://127.0.0.1:5285", PROJ = process.env.CR_PROJ;
const EXE = process.env.CR_CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const argv = process.argv.slice(2), only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : "", vOnly = argv.includes("--verdict");
const catalog = JSON.parse(readFileSync(ROOT + "public/catalog.json", "utf8")).charts;
const ids = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--only");
const todo = ids.length ? ids : catalog.map((c) => c.id);
const fam = Object.fromEntries(catalog.map((c) => [c.id, c.family]));
mkdirSync(OUT, { recursive: true });
const audit = existsSync(JSON_OUT) ? JSON.parse(readFileSync(JSON_OUT, "utf8")) : { charts: {} };

// canvas text: record the font size of every fillText/strokeText in backing pixels (converted to CSS px when measured)
const CANVAS_SPY = () => {
  for (const k of ["fillText", "strokeText"]) { const f = CanvasRenderingContext2D.prototype[k];
    CanvasRenderingContext2D.prototype[k] = function (s, ...r) { try { if (String(s).trim()) { const m = /(\d+(?:\.\d+)?)px/.exec(this.font), t = this.getTransform(), px = (m ? +m[1] : 10) * Math.hypot(t.a, t.b), cv = this.canvas;
      cv.__fsMin = Math.min(cv.__fsMin ?? 1e9, px); cv.__fsN = (cv.__fsN || 0) + 1; } } catch {} return f.call(this, s, ...r); }; }
};

// runs in the page. bound: "viz" (phone: the card's drawing scrolls, so text above or left of it is cut off) or "window" (export)
const MEASURE = ({ frameSel, bound, dpr }) => {
  const frame = document.querySelector(frameSel), viz = frame?.querySelector(".cr-viz");
  if (!viz) return { error: "no .cr-viz" };
  const vr = viz.getBoundingClientRect(), sw = viz.scrollWidth, cw = viz.clientWidth;
  const shown = (el) => { for (let n = el; n && n !== viz; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return false; } return true; };
  const B = bound === "window" ? { l: 0, t: 0, r: innerWidth, b: innerHeight } : { l: vr.left, t: vr.top, r: vr.left + Math.max(sw, cw), b: vr.top + Math.max(viz.scrollHeight, vr.height) };
  const texts = [];
  for (const t of viz.querySelectorAll("svg text")) {
    const s = t.textContent.trim(); if (!s || !shown(t)) continue;
    const r = t.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const m = t.getScreenCTM(); if (!m) continue; const k = Math.hypot(m.a, m.b);
    let fs = parseFloat(getComputedStyle(t).fontSize); for (const sp of t.querySelectorAll("tspan")) if (sp.textContent.trim()) fs = Math.min(fs, parseFloat(getComputedStyle(sp).fontSize));
    if (+getComputedStyle(t).fillOpacity < 0.05 && getComputedStyle(t).stroke === "none") continue;
    texts.push({ s: s.slice(0, 40), px: fs * k, r: { l: r.left, t: r.top, r: r.right, b: r.bottom } });
  }
  // HTML text inside the drawing (charts built from divs)
  for (const el of viz.querySelectorAll("*")) {
    if (el.closest("svg") || el.tagName === "CANVAS") continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own || !shown(el)) continue;
    const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const k = el.offsetHeight ? r.height / el.offsetHeight : 1;
    texts.push({ s: el.textContent.trim().slice(0, 40), px: parseFloat(getComputedStyle(el).fontSize) * k, r: { l: r.left, t: r.top, r: r.right, b: r.bottom }, html: true });
  }
  const area = (r) => (r.r - r.l) * (r.b - r.t);
  const overlaps = []; const T = texts.length > 1200 ? texts.filter((_, i) => i % Math.ceil(texts.length / 1200) === 0) : texts;
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
    const a = T[i].r, b = T[j].r, ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (ix <= 1 || iy <= 1) continue; const inter = ix * iy, small = Math.min(area(a), area(b));
    if (inter < 0.25 * small) continue;
    if (T[i].s === T[j].s && inter > 0.8 * Math.max(area(a), area(b))) continue; // the same label drawn twice (a halo)
    if (overlaps.length < 400) overlaps.push([T[i].s, T[j].s]);
  }
  // cut off: beyond the drawing by more than 2 px sideways, or by more than the glyph box's empty top/bottom fifth
  const clipped = texts.filter((x) => { const h = (x.r.b - x.r.t) * 0.2; return x.r.l < B.l - 2 || x.r.r > B.r + 2 || x.r.t + h < B.t - 1 || x.r.b - h > B.b + 1; }).map((x) => x.s);
  // canvases
  const canvases = [...viz.querySelectorAll("canvas")].filter(shown).map((cv) => { const r = cv.getBoundingClientRect(), back = cv.width / Math.max(1, r.width);
    return { cssW: Math.round(r.width), backingPerCss: +back.toFixed(2), sharpness: +(back / devicePixelRatio).toFixed(2), minTextPx: cv.__fsMin ? +(cv.__fsMin / back).toFixed(1) : null, textCalls: cv.__fsN || 0 }; });
  // tap targets: elements with d3 pointer/click listeners
  const tg = [];
  for (const el of viz.querySelectorAll("*")) { const on = el.__on; if (!on || !on.some((o) => /^(pointerenter|pointerdown|click|mouseenter|mouseover|pointermove|touchstart)$/.test(o.type))) continue;
    if (!shown(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 0.5 && r.height < 0.5) continue; tg.push({ w: r.width, h: r.height, x: r.left + r.width / 2, y: r.top + r.height / 2 }); }
  let okT = 0; const sizes = tg.map((t) => Math.min(t.w, t.h)).sort((a, b) => a - b);
  const N = tg.length > 2500 ? 2500 : tg.length;
  for (let i = 0; i < N; i++) { const t = tg[i]; if (Math.min(t.w, t.h) >= 24) { okT++; continue; }
    let nn = 1e9; for (let j = 0; j < N; j++) if (j !== i) { const d = Math.hypot(tg[j].x - t.x, tg[j].y - t.y); if (d < nn) nn = d; if (nn < 24) break; }
    if (nn >= 24) okT++; }
  const scrub = !!frame.querySelector(".cr-bar input[type=range]");
  const svgPx = texts.filter((x) => !x.html).map((x) => x.px), all = texts.map((x) => x.px).concat(canvases.map((c) => c.minTextPx).filter((v) => v != null));
  const min = all.length ? Math.min(...all) : null, sorted = [...all].sort((a, b) => a - b);
  const r1 = (v) => (v == null ? null : +v.toFixed(1));
  return {
    vizW: cw, scrollW: sw, overflowPx: Math.max(0, sw - cw), overflowPct: +(sw ? Math.max(0, sw - cw) / sw : 0).toFixed(3),
    vizH: Math.round(vr.height), screenH: innerHeight, heightRatio: +(vr.height / innerHeight).toFixed(2),
    texts: texts.length, minTextPx: r1(min), p10TextPx: r1(sorted[Math.floor(sorted.length * 0.1)]), smallTexts: all.filter((v) => v < 11).length,
    minTextDevicePx: r1(min == null ? null : min * dpr), svgTexts: svgPx.length,
    overlaps: overlaps.length, overlapSample: overlaps.slice(0, 4), clipped: clipped.length, clippedSample: clipped.slice(0, 4),
    canvases, targets: tg.length, minTargetPx: r1(sizes[0]), medianTargetPx: r1(sizes[Math.floor(sizes.length / 2)]), targetsOk: +(N ? okT / N : 1).toFixed(2), scrub,
  };
};

// blank space in a render (docs/mobile.md): how much of the frame the drawing takes, and the empty bands around it
const SPACE = () => {
  const W = innerWidth, H = innerHeight, viz = document.querySelector("#chart .cr-viz"); let t = 1e9, b = -1e9, l = 1e9, r = -1e9;
  for (const e of viz.querySelectorAll("svg *, canvas")) { if (/^(g|defs|clipPath|linearGradient|radialGradient|stop|pattern|tspan)$/i.test(e.tagName) || e.closest("defs,clipPath")) continue;
    const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
    const q = e.getBoundingClientRect(); if (q.width < 0.5 && q.height < 0.5) continue; t = Math.min(t, q.top); b = Math.max(b, q.bottom); l = Math.min(l, q.left); r = Math.max(r, q.right); }
  const head = document.querySelector("#chart .cr-head")?.getBoundingClientRect(), foot = [...document.querySelectorAll("#chart .cr-cite, .cr-mark")].map((e) => e.getBoundingClientRect()).filter((q) => q.height);
  const ft = foot.length ? Math.min(...foot.map((q) => q.top)) : H, fb = foot.length ? Math.max(...foot.map((q) => q.bottom)) : H, top = head ? head.top : t;
  // the outer padding (4.5% of the shorter side) and the footer's own line are not counted as blank
  const cs = getComputedStyle(document.getElementById("chart")), pt = parseFloat(cs.paddingTop), pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
  const emptyV = (Math.max(0, top - pt) + Math.max(0, t - (head ? head.bottom : t)) + Math.max(0, ft - b)) / H, emptyH = (Math.max(0, l - pl) + Math.max(0, W - pr - r)) / W;
  return { plotShare: +((b - t) / H).toFixed(3), emptyV: +emptyV.toFixed(3), emptyH: +emptyH.toFixed(3) };
};

const HAS_LAYOUT = (id) => { const f = `${ROOT}src/charts/${fam[id]}/${id}/index.ts`; return existsSync(f) && readFileSync(f, "utf8").includes("ctx.width < 520"); }; // as qa/mobile-label.mjs decides adapts
const browser = await chromium.launch({ executablePath: EXE });
async function phone(id) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: "light", reducedMotion: "reduce", isMobile: true, hasTouch: true });
  await ctx.addInitScript(CANVAS_SPY); const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
  try {
    await page.goto(`${BASE}/charts/${id}`, { waitUntil: "networkidle", timeout: 45000 });
    // a chart with its own phone layout is measured as it would draw once labelled adapts: a stale "desktop" label's .cr-wide
    // (600 px min-width, src/theme.css) would stretch that layout and hide it (Galton board, treemap, scatter until 2026-12-11)
    if (HAS_LAYOUT(id)) await page.addStyleTag({ content: ".cr-viz.cr-wide > svg, .cr-viz.cr-wide > canvas { min-width: 0 !important; } .cr-frame .cr-wide-note { display: none !important; }" });
    await page.locator(".cr-frame").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector(".cr-frame .cr-viz")?.children.length, null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(900);
    const m = await page.evaluate(MEASURE, { frameSel: ".cr-frame", bound: "viz", dpr: 3 });
    const sy = await page.evaluate(() => scrollY), box = await page.locator(".cr-frame").boundingBox(), vb = await page.locator(".cr-frame .cr-viz").boundingBox();
    box.y += sy; vb.y += sy; // boundingBox is relative to the viewport; a full-page clip is in page coordinates
    // the card down to the source line under the drawing: what a phone shows of the chart
    // hide the site's sticky header (it covered the card's top in the shot) and keep the whole card, so the axis isn't cut off
    await page.addStyleTag({ content: ".cr-top { visibility: hidden !important; }" });
    await page.screenshot({ path: `${OUT}${id}-phone.jpg`, type: "jpeg", quality: 72, fullPage: true, clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
    return { ...m, errors: errs };
  } catch (e) { return { error: String(e.message).slice(0, 200), errors: errs }; } finally { await ctx.close(); }
}
async function story(id) {
  if (!PROJ) return { error: "CR_PROJ not set" };
  const env = { ...process.env, CHARTREUSE_TELEMETRY: "0", CHARTREUSE_PRO: "1", CHARTREUSE_URL: BASE };
  let kept;
  try { const { stdout } = await run("node", [ROOT + "cli/chartreuse.mjs", "render", id, "--format", "png", "--size", "1080x1920", "--mode", "light", "--dir", PROJ, "--out", `${OUT}${id}-story.png`, "--keep"], { env, timeout: 120000 });
    kept = /page kept: (.+)/.exec(stdout)?.[1]?.trim(); } catch (e) { return { error: "render failed: " + String(e.stderr || e.message).slice(0, 200) }; }
  if (!kept) return { error: "no kept page" };
  const dpr = 1080 / 390; // portrait exports lay out at a phone's 390 CSS px (cli/render.mjs)
  const ctx = await browser.newContext({ viewport: { width: 390, height: Math.ceil(1920 / dpr) }, deviceScaleFactor: dpr, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(CANVAS_SPY); const page = await ctx.newPage();
  try {
    await page.goto("file://" + kept, { waitUntil: "load", timeout: 30000 }).catch(() => {});
    await Promise.race([page.evaluate(() => document.fonts.ready.then(() => 1)), page.waitForTimeout(5000)]);
    const info = await page.evaluate(() => window.__crStart()); await page.waitForTimeout(2500);
    const m = await page.evaluate(MEASURE, { frameSel: "#chart", bound: "window", dpr });
    return { ...m, ...(await page.evaluate(SPACE)), fitScale: +(+info.scale).toFixed(2) };
  } catch (e) { return { error: String(e.message).slice(0, 200) }; } finally { await ctx.close(); }
}

let i = 0, done = 0;
async function worker() {
  while (i < todo.length) { const id = todo[i++]; const rec = audit.charts[id] || {}; rec.family = fam[id];
    if (!vOnly) { const [p, s] = await Promise.all([only === "export" ? rec.phone : phone(id), only === "phone" ? rec.export : story(id)]); rec.phone = p; rec.export = s; }
    Object.assign(rec, verdict(rec)); audit.charts[id] = rec; done++;
    if (done % 10 === 0 || todo.length < 10) process.stdout.write(`${done}/${todo.length} ${id} ${rec.ok ? "ok" : "no"}: ${rec.reason}\n`); } }
await Promise.all(Array.from({ length: vOnly ? 1 : +(process.env.CR_JOBS || 4) }, worker));
await browser.close();
const sorted = Object.fromEntries(Object.keys(audit.charts).sort().map((k) => [k, audit.charts[k]]));
const vals = Object.values(sorted);
writeFileSync(JSON_OUT, JSON.stringify({ checked: new Date().toISOString().slice(0, 10), rule: "docs/mobile.md", phone: "390x844 CSS px, deviceScaleFactor 3, light, reduced motion, /charts/<id>", export: "chartreuse render --format png --size 1080x1920 --mode light",
  counts: { works: vals.filter((r) => r.ok).length, notRecommended: vals.filter((r) => !r.ok).length }, charts: sorted }, null, 1));
console.log(`works ${vals.filter((r) => r.ok).length} · not recommended ${vals.filter((r) => !r.ok).length}`);
