import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { makeTheme, checkTheme, parseThemeCss, contrast, deltaE, oklch, fromOklch, COLOR_TOKENS, LIMITS, themeCss } from "../src/lib/themegen.ts";

const root = new URL("..", import.meta.url).pathname;
const iro = parseThemeCss(readFileSync(root + "src/theme.css", "utf8"));
const hard = (r: ReturnType<typeof checkTheme>) => r.checks.filter((c) => c.level === "fail").map((c) => `${c.mode} ${c.id} ${c.value}`);
const SAMPLES = [["#b5d44a"], ["#ff0000", "#00ff00"], ["#1f6feb", "#f59e0b"], ["#333333"], ["#e91e63", "#ffc107", "#9c27b0"], ["#ffffff"], ["#000000", "#7a7a7a"], ["#ffff00", "#ffee00", "#fff100"]];

test("colour maths matches known values", () => {
  assert.equal(Math.round(contrast("#000000", "#ffffff") * 10) / 10, 21);
  assert.ok(Math.abs(oklch("#ffffff")[0] - 1) < 1e-3);
  assert.equal(fromOklch(...oklch("#708ce8")), "#708ce8");
  assert.equal(deltaE("#123456", "#123456", "deutan"), 0);
});

test("Iroshizuku's inks pass the ink checks in both modes", () => {
  const r = checkTheme(iro);
  for (const c of r.checks.filter((c) => /^(cvd-|normal|ink-contrast)/.test(c.id))) assert.equal(c.level, "pass", `${c.mode} ${c.id} ${c.value}`);
  // the light brand green is below 4.5:1 for link text (known; reported as a warning for the preset)
  assert.deepEqual(hard(checkTheme(iro, ["brand-contrast", "brand-ink"])), []);
});

test("src/themes/iroshizuku.css has the same tokens as src/theme.css", () => {
  const p = parseThemeCss(readFileSync(root + "src/themes/iroshizuku.css", "utf8"));
  for (const m of ["dark", "light"] as const) for (const k of COLOR_TOKENS) assert.equal(p[m][k], iro[m][k], `${m} --${k}`);
});

test("every other preset passes every check", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && f !== "iroshizuku.css")) {
    assert.deepEqual(hard(checkTheme(parseThemeCss(readFileSync(root + "src/themes/" + f, "utf8")))), [], f);
  }
});

test("nasty brand inputs come out passing, with six inks and every token", () => {
  for (const brand of SAMPLES) {
    const t = makeTheme({ brand, name: "x" });
    assert.deepEqual(hard(t.report), [], brand.join(","));
    for (const m of ["dark", "light"] as const) {
      for (const k of COLOR_TOKENS) assert.match(t[m][k], /^#[0-9a-f]{6}$/, `${brand} ${m} --${k}`);
      assert.equal(new Set(["c1", "c2", "c3", "c4", "c5", "c6"].map((k) => t[m][k as "c1"])).size, 6);
      for (const k of ["f-display", "f-body", "f-mono", "r"] as const) assert.ok(t[m][k]);
    }
  }
});

test("red and green brand colours are pulled apart for colour-blind readers", () => {
  const t = makeTheme({ brand: ["#ff0000", "#00ff00"], name: "rg" });
  for (const m of ["dark", "light"] as const) for (const k of ["protan", "deutan"] as const) assert.ok(deltaE(t[m].c1, t[m].c2, k) >= LIMITS.cvd);
});

test("a brand colour that already passes stays the first ink", () => {
  const t = makeTheme({ brand: ["#708ce8"], name: "keep" });
  assert.equal(t.dark.c1, "#708ce8");
});

test("deterministic, and the CSS reads back to the same tokens", () => {
  const a = makeTheme({ brand: ["#1f6feb", "#f59e0b"], name: "Acme Co", fonts: { body: "Inter" } }), b = makeTheme({ brand: ["#1f6feb", "#f59e0b"], name: "Acme Co", fonts: { body: "Inter" } });
  assert.equal(a.css, b.css);
  assert.equal(a.name, "acme-co");
  assert.match(a.css, /^@import url\("https:\/\/fonts\.googleapis\.com\/css2\?family=Inter/);
  const back = parseThemeCss(a.css);
  assert.deepEqual(back.dark, a.dark); assert.deepEqual(back.light, a.light);
  assert.match(themeCss(a, ".pv"), /:root\[data-theme="light"\] \.pv \{/);
});

test("bad input is refused with a plain message", () => {
  assert.throws(() => makeTheme({ brand: [], name: "x" }), /1 to 3/);
  assert.throws(() => makeTheme({ brand: ["#1", "#2", "#3", "#4"], name: "x" }), /1 to 3/);
  assert.throws(() => makeTheme({ brand: ["blue"], name: "x" }), /Not a hex colour/);
});

test("cli/themegen.mjs is up to date with src/lib/themegen.ts", async () => {
  const { stripTypeScriptTypes } = await import("node:module");
  const gen = readFileSync(root + "cli/themegen.mjs", "utf8");
  assert.ok(gen.includes(stripTypeScriptTypes(readFileSync(root + "src/lib/themegen.ts", "utf8"))), "run: npm run themes");
});
