// Studio regressions (2026-12-03), in a headless browser:
//   1. title size up then down keeps every chart text at its size (the textfit/look data-cr-fs clash compounded sizes)
//   2. Reset (Type) brings the drawing back exactly to a fresh load
//   3. "Small label above title" (the eyebrow) on and off leaves the other texts' sizes alone
//   4. a preset switch mounts the chart once
//   5. the chart is never covered: 1440, 1280 and 390 wide, landscape and the Phone video preset
//   node qa/studio/regressions.mjs      (starts Vite on :5287 from this folder if nothing is listening there). Exit 1 on a failure.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("../../", import.meta.url).pathname, PORT = +(process.env.CR_STUDIO_PORT || 5287), BASE = `http://127.0.0.1:${PORT}`;
const { chromium } = createRequire(ROOT)("playwright-core");
const cache = `${process.env.HOME}/Library/Caches/ms-playwright`, found = existsSync(cache) && readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().pop();
const EXE = process.env.CR_CHROME || (found && join(cache, found, readdirSync(join(cache, found)).find((d) => d.startsWith("chrome-headless-shell")), "chrome-headless-shell"));
const up = async () => { try { return (await fetch(`${BASE}/studio/area`)).ok; } catch { return false; } };
let vite = null;
if (!(await up())) { vite = spawn(`${ROOT}node_modules/.bin/vite`, ["--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500)); }
const b = await chromium.launch(EXE ? { executablePath: EXE } : {});
const fails = [], ok = (cond, what) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) fails.push(what); };
const enc = (l) => Buffer.from(JSON.stringify({ v: 1, ...l })).toString("base64url");
const open = async (chart, look, vp = { width: 1350, height: 900 }) => {
  const p = await (await b.newContext({ viewport: vp, reducedMotion: "reduce" })).newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  try { p.context().addInitScript(() => localStorage.clear()); } catch {}
  await p.goto(`${BASE}/studio/${chart}?look=${enc(look)}`); await p.waitForTimeout(2500); p.errs = errs; return p; };
const sizes = (p) => p.evaluate(() => [...document.querySelectorAll(".st-canvas .cr-viz svg text")].filter((t) => !t.classList.contains("cr-n-eye")).map((t) => getComputedStyle(t).fontSize));
const drag = async (p, sel, xs) => { const bb = await p.locator(sel).boundingBox(), y = bb.y + bb.height / 2; await p.mouse.move(bb.x + xs[0], y); await p.mouse.down();
  for (const x of xs) { await p.mouse.move(bb.x + x, y, { steps: 6 }); await p.waitForTimeout(40); } await p.mouse.up(); await p.waitForTimeout(900); };
const big = { frame: { size: "1920x1080" }, text: { labels: 1.1, values: 1.1, big: 1.1 } };

try {
  // 1 and 2
  { const p = await open("area", big), before = await sizes(p);
    await p.getByRole("tab", { name: "Type" }).click();
    await drag(p, "#t-title", [20, 60, 120, 170, 120, 60, 20]);
    const after = await sizes(p);
    ok(after.length > 5 && JSON.stringify(after) === JSON.stringify(before), "title size up and down keeps the chart's text sizes");
    ok(!after.some((s) => parseFloat(s) > 80), "no chart text blows up after title changes");
    await p.getByRole("button", { name: "Reset: Type" }).click(); await p.waitForTimeout(2500);
    const reset = await sizes(p), fresh = await sizes(await open("area", { frame: big.frame }));
    ok(JSON.stringify(reset) === JSON.stringify(fresh), "Reset (Type) gives the same drawing as a fresh load");
    ok(!p.errs.length, `no page errors (${p.errs.join(" | ")})`); }
  // 3
  { const p = await open("headline-card", big), before = await sizes(p);
    await p.getByRole("tab", { name: "Type" }).click();
    const sw = p.getByRole("switch", { name: "Small label above title" });
    await sw.click(); await p.waitForTimeout(600); const off = await sizes(p);
    await sw.click(); await p.waitForTimeout(600); const on = await sizes(p);
    ok(JSON.stringify(off) === JSON.stringify(before) && JSON.stringify(on) === JSON.stringify(before), "eyebrow off and on leaves the other text sizes alone"); }
  // 4
  { const p = await open("area", {}); await p.getByRole("tab", { name: "Look" }).click();
    const n0 = await p.evaluate(() => +(document.querySelector(".st-canvas .cr-frame")?.dataset.look || 0));
    await p.getByRole("button", { name: "Landscape slide" }).click(); await p.waitForTimeout(1500);
    const n1 = await p.evaluate(() => +(document.querySelector(".st-canvas .cr-frame")?.dataset.look || 0));
    ok(n1 - n0 === 1, `a preset switch mounts the chart once (${n1 - n0})`); }
  // 5
  for (const [w, preset] of [[1440, null], [1280, null], [390, null], [1440, "Phone video"], [1280, "Phone video"], [390, "Phone video"]]) {
    const p = await open("area", {}, { width: w, height: w < 600 ? 844 : 900 });
    if (preset) { await p.getByRole("tab", { name: "Look" }).click(); await p.getByRole("button", { name: preset }).click(); await p.waitForTimeout(1500); }
    let covered = 0;
    for (const y of [0, 400, 900, 1600]) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(150);
      covered += await p.evaluate(() => { const r = document.querySelector(".st-fit").getBoundingClientRect(), top = parseFloat(getComputedStyle(document.querySelector(".st")).getPropertyValue("--st-top")) || 0;
        const pts = []; for (const fx of [0.05, 0.5, 0.95]) for (const fy of [0.05, 0.5, 0.95]) pts.push([r.left + r.width * fx, r.top + r.height * fy]);
        return pts.filter(([x, y]) => y > top + 2 && y < innerHeight - 2 && x > 0 && x < innerWidth).filter(([x, y]) => { const e = document.elementFromPoint(x, y); return e && !e.closest(".st-fit") && !e.closest(".st-card-h"); }).length; }); }
    ok(covered === 0, `chart never covered at ${w}${preset ? `, ${preset}` : ""}`); }
} finally { await b.close(); vite?.kill(); }
if (fails.length) { console.error(`${fails.length} failed`); process.exit(1); }
