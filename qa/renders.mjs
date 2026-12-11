// Render counts for every chart, on load and on hover (docs: flicker). Needs a dev server (CR_URL, default :5274).
//   node qa/renders.mjs [id ...]          → JSON summary; CR_OUT=file.json writes every chart's numbers too
// Per chart, on its own page:
//   draws   how many times the drawing (its <svg>/<canvas>) was built; 1 is right
//   early   animation frames that painted the finished chart before its entry motion started (a "second render"); 0 is right
//   rebuild new DOM nodes made in the drawing while the pointer sweeps over it; 0 is right
//   flash   times the hover dimming dropped to nothing and came back within 0.4 s while sweeping (a blink); 0 is right
// On /charts (the grid): draws per card while scrolling the whole page once.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";
const BASE = process.env.CR_URL || "http://127.0.0.1:5274";
const EXE = process.env.CR_CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : JSON.parse(readFileSync(new URL("../public/catalog.json", import.meta.url))).charts.map((c) => c.id);

// in the page before anything runs: watch every .cr-viz
const PROBE = () => {
  const S = (window.__cr = new Map()); let rebuildOn = false; const old = new WeakSet(); // drawn before the sweep: moving one (d3's raise) is not a rebuild
  const of = (v) => { let s = S.get(v); if (!s) S.set(v, (s = { draws: 0, early: 0, rebuild: 0, entered: false, flash: 0, dim: false, undimAt: -1 })); return s; };
  const isViz = (n) => n.nodeType === 1 && n.classList.contains("cr-viz");
  new MutationObserver((ms) => { for (const m of ms) {
    if (m.type !== "childList") continue;
    if (isViz(m.target)) for (const n of m.addedNodes) if (n.nodeName === "svg" || n.nodeName === "CANVAS") of(m.target).draws++;
    if (rebuildOn) { const v = m.target.nodeType === 1 && m.target.closest(".cr-viz"); if (v) of(v).rebuild += [...m.addedNodes].filter((n) => n.nodeType === 1 && !old.has(n)).length; }
  } }).observe(document, { childList: true, subtree: true });
  const busy = (v) => { for (const e of v.getElementsByTagName("*")) if (e.__transition) return true; return false; };
  const dimmed = (v) => { for (const e of v.querySelectorAll("[style*=opacity]")) { const o = parseFloat(e.style.opacity); if (o < 0.9 && o > 0.02) return true; } return false; };
  const frame = (t) => {
    for (const v of document.querySelectorAll(".cr-viz")) { const s = of(v);
      if (!s.entered && v.firstElementChild) { if (busy(v) || v.getAnimations({ subtree: true }).length) s.entered = true;
        else if (parseFloat(getComputedStyle(v).opacity) > 0.05 && v.getBoundingClientRect().top < innerHeight) s.early++; }
      if (rebuildOn) { const d = dimmed(v); if (!d && s.dim) s.undimAt = t; if (d && !s.dim && s.undimAt >= 0 && t - s.undimAt < 400) s.flash++; s.dim = d; } }
    requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  window.__crHover = (on) => { if (on) for (const e of document.querySelectorAll(".cr-viz *")) old.add(e); rebuildOn = on; };
  window.__crRead = () => [...S.entries()].map(([v, s]) => ({ id: v.closest("[data-id]")?.dataset.id || v.closest("article")?.querySelector(".cr-name")?.getAttribute("href")?.split("/").pop() || "", draws: s.draws, early: s.entered ? s.early : 0, rebuild: s.rebuild, flash: s.flash, roots: v.querySelectorAll(":scope > svg, :scope > canvas").length }));
};

const browser = await chromium.launch({ executablePath: EXE });
const rows = {}; let i = 0;
async function one(id) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, colorScheme: "dark", deviceScaleFactor: 1 });
  await ctx.addInitScript(PROBE); const page = await ctx.newPage();
  try {
    await page.goto(`${BASE}/charts/${id}`, { waitUntil: "networkidle", timeout: 30000 }); await page.waitForTimeout(3500);
    const box = await page.locator(".cr-frame .cr-viz").boundingBox();
    await page.evaluate(() => window.__crHover(true));
    if (box) for (const fy of [0.3, 0.5, 0.7]) { const y = box.y + box.height * fy; await page.mouse.move(box.x + 4, y);
      // about 600 px a second, an unhurried hand: 15 px every 25 ms
      for (let x = box.x + 4, t = Date.now(); x < box.x + box.width - 4; x += 15) { await page.mouse.move(x, y); const w = 25 - (Date.now() - t); if (w > 0) await page.waitForTimeout(w); t = Date.now(); } }
    await page.mouse.move(2, 2); await page.waitForTimeout(400);
    const r = (await page.evaluate(() => window.__crRead()))[0] ?? { draws: 0, early: 0, rebuild: 0, flash: 0, roots: 0 };
    rows[id] = { draws: r.roots ? r.draws / r.roots : r.draws, early: r.early, rebuild: r.rebuild, flash: r.flash };
  } catch (e) { rows[id] = { error: String(e.message).slice(0, 120) }; }
  await ctx.close();
}
await Promise.all(Array.from({ length: 6 }, async () => { while (i < ids.length) await one(ids[i++]); }));

// the grid: scroll /charts top to bottom once
let grid = null;
if (!process.argv.slice(2).length) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, colorScheme: "dark", deviceScaleFactor: 1 });
  await ctx.addInitScript(PROBE); const page = await ctx.newPage();
  await page.goto(`${BASE}/charts`, { waitUntil: "networkidle", timeout: 60000 });
  for (let y = 0, H = await page.evaluate(() => document.body.scrollHeight); y < H; y += 500, H = await page.evaluate(() => document.body.scrollHeight)) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(250); }
  await page.waitForTimeout(3000);
  const g = await page.evaluate(() => window.__crRead());
  grid = { cards: g.length, twice: g.filter((r) => r.roots && r.draws / r.roots > 1).map((r) => r.id), early: g.filter((r) => r.early > 0).map((r) => r.id) };
  await ctx.close();
}
await browser.close();

const list = (k, f) => Object.entries(rows).filter(([, r]) => f(r[k])).map(([id, r]) => `${id}(${+(+r[k]).toFixed(2)})`);
const out = { charts: Object.keys(rows).length, errors: list("error", Boolean),
  drawnTwice: list("draws", (v) => v > 1), earlyPaint: list("early", (v) => v > 0), hoverRebuild: list("rebuild", (v) => v > 0), hoverFlash: list("flash", (v) => v > 0), grid };
if (process.env.CR_OUT) writeFileSync(process.env.CR_OUT, JSON.stringify({ ...out, rows }, null, 1));
console.log(JSON.stringify(out, null, 1));
