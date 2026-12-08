// App UI must look the same in every theme (docs/ui-vs-theme.md): shoots /charts, a chart page, /studio/area (on its Theme page) and
// /privacy in all 8 themes (Soft, dark, 1280) and compares computed styles of the chrome; then checks every page fits a
// 390px phone, and text contrast on each theme's paper.   CR_URL=http://127.0.0.1:5291 node qa/ui-consistency.mjs
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const BASE = process.env.CR_URL || "http://127.0.0.1:5274", OUT = new URL("./shots/ui/", import.meta.url).pathname;
const EXE = process.env.CR_CHROME || `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const THEMES = ["iroshizuku", "ink", "newsprint", "mono", "neon", "nebula", "sorbet", "blueprint"];
const PAGES = { charts: "/charts", chart: "/charts/archipelago", studio: "/studio/area", themes: "/themes", privacy: "/privacy" }; // /themes redirects to the Studio's Theme page (preset cards, builder)
// app chrome only: each probe is [selector, css properties]
const PROBES = {
  "body": ["body", ["fontFamily"]],
  "top bar": [".cr-top", ["height", "borderBottomWidth"]],
  "logo": [".cr-logo", ["fontFamily", "fontSize"]],
  "nav link": [".cr-nav a", ["fontFamily", "borderRadius", "paddingLeft"]],
  "chip": [".cr-top .cr-chip", ["fontFamily", "borderRadius", "height"]],
  "card": [".cr-card", ["borderRadius", "paddingLeft", "boxShadow"]],
  "card title": [".cr-card .cr-title", ["fontFamily", "fontSize"]],
  "page h1": [".page-h h1, .st-h h1", ["fontFamily", "fontSize"]],
  "filter input": [".filters textarea, .filters input", ["fontFamily", "borderRadius"]],
  "select": [".cr-sel-btn", ["fontFamily", "borderRadius"]],
  "dropdown btn": [".cr-drop-b", ["fontFamily", "borderRadius"]],
  "studio tab": [".st-tab", ["fontFamily", "borderRadius"]],
  "studio tabs": [".st-tabs", ["borderRadius"]],
  "preset card": [".cr-preset", ["fontFamily", "borderRadius"]],
  "builder": [".cr-builder", ["borderRadius"]],
  "plan": [".plan", ["borderRadius", "paddingLeft"]],
  "buy button": [".cr-buy", ["fontFamily", "borderRadius", "height"]],
  "chart frame (theme)": [".cr-frame", ["borderRadius", "fontFamily"]],
};
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: EXE });
const seen = {}, errors = [];
for (const theme of THEMES) for (const [pg, path] of Object.entries(PAGES)) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, colorScheme: "dark", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { localStorage.setItem("cr.preset", t); localStorage.setItem("cr.tone", "soft"); localStorage.setItem("cr.theme", "dark"); }, theme);
  const page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(`${theme} ${pg}: ${e.message}`));
  await page.goto(BASE + path, { waitUntil: "networkidle" }); await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}${pg}-${theme}.jpg`, type: "jpeg", quality: 70 });
  const got = await page.evaluate((P) => Object.fromEntries(Object.entries(P).map(([k, [sel, props]]) => { const el = document.querySelector(sel); if (!el) return [k, null];
    const cs = getComputedStyle(el); return [k, props.map((p) => `${p}=${p === "fontFamily" ? cs[p].split(",")[0] : cs[p]}`).join(" ")]; })), PROBES);
  for (const [k, v] of Object.entries(got)) if (v) ((seen[`${pg} · ${k}`] ??= {})[v] ??= []).push(theme);
  await ctx.close();
}
const diffs = Object.entries(seen).filter(([k, vals]) => Object.keys(vals).length > 1);
console.log("probes:", Object.keys(seen).length, "· differing across themes:", diffs.length);
for (const [k, vals] of diffs) console.log(` ${k}:`, JSON.stringify(vals));
// phones: no sideways page scroll
const phone = {};
for (const path of [...Object.values(PAGES), "/", "/compare/"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce", isMobile: true });
  const page = await ctx.newPage(); await page.goto(BASE + path, { waitUntil: "networkidle" }); await page.waitForTimeout(500);
  phone[path] = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, top: Math.round(document.querySelector(".cr-top")?.scrollWidth ?? 0) }));
  if (path === "/charts") { await page.screenshot({ path: `${OUT}phone-charts.jpg`, type: "jpeg", quality: 70 }); const m = page.locator(".cr-menu");
    if (await m.count()) { await m.click(); await page.waitForTimeout(200); await page.screenshot({ path: `${OUT}phone-menu.jpg`, type: "jpeg", quality: 70 }); phone.menuOpenW = await page.evaluate(() => document.documentElement.scrollWidth); } }
  await ctx.close();
}
console.log("phone 390 widths:", JSON.stringify(phone));
// contrast of chrome text on each theme's paper (dark and light)
const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + .05) / (y + .05)).toFixed(2); };
const low = [];
for (const theme of THEMES) for (const mode of ["dark", "light"]) {
  const ctx = await browser.newContext({ colorScheme: mode }); await ctx.addInitScript(([t, m]) => { localStorage.setItem("cr.preset", t); localStorage.setItem("cr.tone", "soft"); localStorage.setItem("cr.theme", m); }, [theme, mode]);
  const page = await ctx.newPage(); await page.goto(BASE + "/privacy", { waitUntil: "networkidle" });
  const c = await page.evaluate(() => { const d = document.createElement("i"); document.body.append(d); const get = (v) => { d.style.color = `var(${v})`; return getComputedStyle(d).color; };
    return Object.fromEntries(["--paper", "--surface", "--fg", "--fg-2", "--muted", "--brand", "--brand-ink"].map((v) => [v, get(v)])); });
  const checks = { "fg/paper": ratio(c["--fg"], c["--paper"]), "fg-2/surface": ratio(c["--fg-2"], c["--surface"]), "muted/surface": ratio(c["--muted"], c["--surface"]), "brand-ink/brand": ratio(c["--brand-ink"], c["--brand"]), "brand/paper": ratio(c["--brand"], c["--paper"]) };
  for (const [k, r] of Object.entries(checks)) if (r < (k === "brand/paper" ? 3 : 4.5)) low.push(`${theme} ${mode} ${k} ${r}`);
  await ctx.close();
}
console.log("contrast below AA:", low.length ? low.join("; ") : "none");
if (errors.length) console.log("page errors:", errors.slice(0, 10));
await browser.close();
writeFileSync(`${OUT}report.json`, JSON.stringify({ diffs: Object.fromEntries(diffs), phone, low, errors }, null, 1));
