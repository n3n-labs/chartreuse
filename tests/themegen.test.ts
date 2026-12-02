import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as nodeModule from "node:module";
import { makeTheme, checkTheme, parseThemeCss, contrast, deltaE, oklch, fromOklch, paperOverrides, PAPERS, COLOR_TOKENS, LIMITS, TONES, MODES } from "../src/lib/themegen.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(root + p, "utf8");
const hard = (r: ReturnType<typeof checkTheme>) => r.checks.filter((c) => c.level === "fail").map((c) => `${c.tone} ${c.mode} ${c.id} ${c.value}`);
const SAMPLES = [["#b5d44a"], ["#ff0000", "#00ff00"], ["#1f6feb", "#f59e0b"], ["#333333"], ["#e91e63", "#ffc107", "#9c27b0"], ["#ffffff"], ["#000000", "#7a7a7a"], ["#ffff00", "#ffee00", "#fff100"]];
const PASTELS = ["#84a0f6", "#e38d4f", "#16bfa4", "#ad92ec", "#cb9d33", "#e680a1"], DEEP = ["#728de2", "#d07c3d", "#23a28c", "#9d82db", "#b68a1c", "#d67192"];

test("colour maths matches known values", () => {
  assert.equal(Math.round(contrast("#000000", "#ffffff") * 10) / 10, 21);
  assert.ok(Math.abs(oklch("#ffffff")[0] - 1) < 1e-3);
  assert.equal(fromOklch(...oklch("#708ce8")), "#708ce8");
  assert.equal(deltaE("#123456", "#123456", "deutan"), 0);
});

test("Iroshizuku: Soft light fills are the pastels, lines and Bold light are the deep inks, and the inks pass", () => {
  const t = parseThemeCss(read("src/themes/iroshizuku.css"));
  assert.equal(t.tone, "soft");
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => t.soft.light[`c${i}` as "c1"]), PASTELS);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => t.soft.light[`c${i}-line` as "c1-line"]), DEEP);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((i) => t.bold.light[`c${i}` as "c1"]), DEEP);
  const r = checkTheme(t);
  for (const c of r.checks.filter((c) => /^(cvd-|normal|fill-|line-)/.test(c.id))) assert.equal(c.level, "pass", `${c.tone} ${c.mode} ${c.id} ${c.value}`);
  assert.deepEqual(hard(checkTheme(t, ["brand-contrast", "brand-ink"])), []); // her light brand green is short of 4.5:1 (known)
});

test("src/theme.css carries Iroshizuku's tokens", () => {
  const site = parseThemeCss(read("src/theme.css")), iro = parseThemeCss(read("src/themes/iroshizuku.css"));
  for (const tone of TONES) for (const m of MODES) for (const k of COLOR_TOKENS) assert.equal(site[tone][m][k], iro[tone][m][k], `${tone} ${m} --${k}`);
});

test("every other preset passes every check, in both tones and modes", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && !["iroshizuku.css", "papers.css"].includes(f))) {
    assert.deepEqual(hard(checkTheme(parseThemeCss(read("src/themes/" + f)))), [], f);
  }
});

test("every preset stays readable on every paper (with its per-paper overrides)", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && f !== "papers.css")) {
    for (const r of paperOverrides(parseThemeCss(read("src/themes/" + f))).rows) {
      const tag = `${f} ${r.paper} ${r.tone} ${r.mode}`;
      assert.ok(r.line >= LIMITS.line, `${tag} line ${r.line}`); assert.ok(r.fill >= LIMITS[r.tone], `${tag} fill ${r.fill}`);
      assert.ok(r.cvd >= LIMITS.cvd && r.normal >= LIMITS.normal, `${tag} ΔE ${r.cvd}/${r.normal}`); assert.ok(r.text >= LIMITS.text, `${tag} text ${r.text}`);
    }
  }
  assert.deepEqual(PAPERS.map((p) => `${p.name}:${p.tone}`), ["warm:soft", "cream:soft", "frost:bold", "steel:bold"]);
});

test("nasty brand inputs come out passing, with six inks, line shades and every token, in four sets", () => {
  for (const brand of SAMPLES) {
    const t = makeTheme({ brand, name: "x" });
    assert.deepEqual(hard(t.report), [], brand.join(","));
    for (const tone of TONES) for (const m of MODES) {
      for (const k of COLOR_TOKENS) assert.match(t[tone][m][k], /^#[0-9a-f]{6}$/, `${brand} ${tone} ${m} --${k}`);
      assert.equal(new Set(["c1", "c2", "c3", "c4", "c5", "c6"].map((k) => t[tone][m][k as "c1"])).size, 6);
      for (const k of ["f-display", "f-body", "f-mono", "r"] as const) assert.ok(t[tone][m][k]);
      assert.equal(t[tone][m].tone, tone);
    }
  }
});

test("red and green brand colours are pulled apart for colour-blind readers", () => {
  const t = makeTheme({ brand: ["#ff0000", "#00ff00"], name: "rg" });
  for (const tone of TONES) for (const m of MODES) for (const k of ["protan", "deutan"] as const) assert.ok(deltaE(t[tone][m].c1, t[tone][m].c2, k) >= LIMITS.cvd);
});

test("a brand colour stays close as Bold's first ink, and Soft is lighter", () => {
  const t = makeTheme({ brand: ["#708ce8"], name: "keep" });
  assert.ok(deltaE(t.bold.dark.c1, "#708ce8") < 6, t.bold.dark.c1);
  assert.ok(oklch(t.soft.light.c1)[0] > oklch(t.bold.light.c1)[0]);
  assert.equal(t.soft.light["c1-line"], t.bold.light.c1);
});

test("deterministic, and the CSS reads back to the same four sets", () => {
  const o = { brand: ["#1f6feb", "#f59e0b"], name: "Acme Co", fonts: { body: "Inter" } };
  const a = makeTheme(o), b = makeTheme(o);
  assert.equal(a.css, b.css);
  assert.equal(a.name, "acme-co");
  assert.match(a.css, /^@import url\("https:\/\/fonts\.googleapis\.com\/css2\?family=Inter/);
  const back = parseThemeCss(a.css);
  for (const tone of TONES) for (const m of MODES) assert.deepEqual(back[tone][m], a[tone][m], `${tone} ${m}`);
  const bold = makeTheme({ ...o, tone: "bold" });
  assert.match(bold.css, /:root\[data-tone="soft"\] \{/);
  assert.equal(parseThemeCss(bold.css).tone, "bold");
});

test("bad input is refused with a plain message", () => {
  assert.throws(() => makeTheme({ brand: [], name: "x" }), /1 to 3/);
  assert.throws(() => makeTheme({ brand: ["#1", "#2", "#3", "#4"], name: "x" }), /1 to 3/);
  assert.throws(() => makeTheme({ brand: ["blue"], name: "x" }), /Not a hex colour/);
});

test("cli/themegen.mjs is up to date with src/lib/themegen.ts", () => {
  const strip = (nodeModule as unknown as { stripTypeScriptTypes: (s: string) => string }).stripTypeScriptTypes;
  assert.ok(read("cli/themegen.mjs").includes(strip(read("src/lib/themegen.ts"))), "run: npm run themes");
});
