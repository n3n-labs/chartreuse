// Headless screenshots of every chart (dark, light, phone) for Jev to check. Needs the dev server on :5274.
//   node qa/shots.mjs [id ...]
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
const BASE = process.env.CR_URL || "http://127.0.0.1:5274", OUT = new URL("./shots/", import.meta.url).pathname;
const EXE = process.env.CR_CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : JSON.parse(readFileSync(new URL("../public/catalog.json", import.meta.url))).charts.map((c) => c.id);
mkdirSync(OUT, { recursive: true });
const VIEWS = [["dark", { width: 1280, height: 1000 }, "dark"], ["light", { width: 1280, height: 1000 }, "light"], ["phone", { width: 390, height: 900 }, "dark"]];
const browser = await chromium.launch({ executablePath: EXE });
const errors = {};
let i = 0;
async function worker() {
  while (i < ids.length) { const id = ids[i++];
    for (const [name, viewport, colorScheme] of VIEWS) {
      const ctx = await browser.newContext({ viewport, colorScheme, reducedMotion: "reduce", deviceScaleFactor: 1 });
      const page = await ctx.newPage(); const errs = [];
      page.on("pageerror", (e) => errs.push(String(e.message))); page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200)));
      try { await page.goto(`${BASE}/charts/${id}`, { waitUntil: "networkidle", timeout: 30000 }); await page.waitForTimeout(700);
        await page.locator(".cr-frame").screenshot({ path: `${OUT}${id}-${name}.jpg`, type: "jpeg", quality: 70 }); }
      catch (e) { errs.push("shot failed: " + String(e.message).slice(0, 160)); }
      if (errs.length) (errors[id] ??= []).push(...errs.map((x) => `${name}: ${x}`));
      await ctx.close(); } } }
await Promise.all(Array.from({ length: 6 }, worker));
await browser.close();
console.log(JSON.stringify({ shots: ids.length * VIEWS.length, errors }, null, 1));
