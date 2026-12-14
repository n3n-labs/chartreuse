import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as nodeModule from "node:module";
import { makeTheme, checkTheme, parseThemeCss, contrast, deltaE, oklch, fromOklch, paperOverrides, PAPERS, COLOR_TOKENS, LIMITS, TONES, MODES } from "../src/lib/themegen.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (p: string) => readFileSync(root + p, "utf8");
const hard = (r: ReturnType<typeof checkTheme>) => r.checks.filter((c) => c.level === "fail").map((c) => `${c.tone} ${c.mode} ${c.id} ${c.value}`);
const SAMPLES = [["#b5d44a"], ["#ff0000", "#00ff00"], ["#1f6feb", "#f59e0b"], ["#333333"], ["#e91e63", "#ffc107", "#9c27b0"], ["#ffffff"], ["#000000", "#7a7a7a"], ["#ffff00", "#ffee00", "#fff100"]];
const PASTELS = ["#6ca7f5", "#e38d4f", "#16bfa4", "#ad92ec", "#cb9d33", "#e680a1"], DEEP = ["#5892df", "#d07c3d", "#23a28c", "#9d82db", "#b68a1c", "#d67192"];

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
  for (const tone of TONES) for (const m of MODES) for (const k of [...COLOR_TOKENS, "c7", "c7-line", "c7-highlight"] as const) assert.equal(site[tone][m][k], iro[tone][m][k], `${tone} ${m} --${k}`);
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
  assert.ok(read("cli/themegen.mjs").includes(strip(read("src/lib/themegen.ts")).replace(/[ \t]+$/gm, "")), "run: npm run themes");
});

// ---------- ink (black and white) and secondary encoding ----------
import { want, lineLike, patternDefs } from "../src/lib/lines.ts";
import { over, ENCODING_TOKENS, HIGHLIGHT_TOKENS, TONE_FONTS } from "../src/lib/themegen.ts";

test("ink passes every check in both tones and modes, including any-pair separation and highlighters", () => {
  const t = parseThemeCss(read("src/themes/ink.css")), r = checkTheme(t);
  assert.deepEqual(hard(r), []);
  for (const tone of TONES) for (const m of MODES) {
    const ids = r.checks.filter((c) => c.tone === tone && c.mode === m).map((c) => c.id);
    assert.ok(ids.includes("pairs") && ids.includes("highlight"), `${tone} ${m} ${ids}`);
    const n = r.checks.find((c) => c.tone === tone && c.mode === m && c.id === "normal")!;
    assert.ok(n.value >= LIMITS.normal, `neighbours stay at full strength: ${tone} ${m} ${n.value}`);
  }
  for (const row of paperOverrides(t).rows) assert.ok(row.pairs! >= row.pairsNeed!, `${row.paper} ${row.tone} ${row.mode} pairs ${row.pairs}`);
});

test("ink has no hue: every colour in the file is a neutral grey", () => {
  const css = read("src/themes/ink.css");
  const hexes = [...css.matchAll(/#([0-9a-f]{6})(?:[0-9a-f]{2})?\b/gi)].map((m) => m[1].toLowerCase());
  assert.ok(hexes.length > 50);
  for (const h of hexes) assert.ok(h.slice(0, 2) === h.slice(2, 4) && h.slice(2, 4) === h.slice(4, 6), `#${h} is not grey`);
  const t = parseThemeCss(css);
  assert.equal(t.bold.light.c1, "#161616"); // series 1 is the near-black emphasis on light
  assert.ok(oklch(t.bold.dark.c1)[0] > oklch(t.bold.dark.c2)[0]); // and the near-white one on dark
});

test("patterns and dashes: only ink sets them, and the core applies them only when the theme does", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && f !== "papers.css")) {
    const has = /--c\d-(pattern|dash):/.test(read("src/themes/" + f));
    assert.equal(has, f === "ink.css", f);
  }
  const ink = parseThemeCss(read("src/themes/ink.css")).soft.light as Record<string, string>;
  const set = (k: string) => new Set([1, 2, 3, 4, 5, 6].map(String).filter((n) => ink[`c${n}-${k}`]));
  const on = { pattern: set("pattern"), dash: set("dash") }, off = { pattern: new Set<string>(), dash: new Set<string>() };
  assert.deepEqual([...on.pattern], ["4", "5", "6"]); assert.deepEqual([...on.dash], ["4", "5", "6"]);
  assert.equal(want("fill", false, "4", on), "var(--c4-pattern, var(--c4))");
  assert.equal(want("fill", false, "4", off), "var(--c4)");           // other themes: big fills unchanged
  assert.equal(want("fill", false, "1", on), "var(--c1)");            // solid inks stay solid under ink
  assert.equal(want("fill", true, "4", on), "var(--c4-line, var(--c4))"); // small dots: line shade, no pattern
  assert.equal(want("stroke", false, "5", on), "var(--c5-line, var(--c5))");
  assert.ok(lineLike("path", "none") && lineLike("line", null) && !lineLike("rect", "var(--c4)"));
  const defs = patternDefs();
  for (const n of on.pattern) assert.ok(defs.includes(`id="${ink[`c${n}-pattern`].match(/#([\w-]+)/)![1]}"`), `paint server for c${n}`);
});

test("every preset: highlighters keep text >= 4.5:1, fonts follow the tone unless the theme owns its type", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && f !== "papers.css")) {
    const t = parseThemeCss(read("src/themes/" + f));
    for (const tone of TONES) for (const m of MODES) {
      const s = t[tone][m];
      for (const k of HIGHLIGHT_TOKENS) { if (k === "c7-highlight" && !s.c7) continue; assert.match(s[k]!, /^#[0-9a-f]{8}$/, `${f} ${tone} ${m} ${k}`); assert.ok(contrast(s.fg, over(s[k]!, s.surface)) >= LIMITS.text, `${f} ${tone} ${m} ${k}`); }
      assert.match(s["f-hand"]!, /^"Shantell Sans"/, f);
      if (!["newsprint.css", "mono.css", "blueprint.css"].includes(f)) {
        assert.ok(s["f-display"].startsWith(`"${TONE_FONTS[tone].display}"`) && s["f-body"].startsWith(`"${TONE_FONTS[tone].body}"`) && s["f-mono"].startsWith(`"${TONE_FONTS[tone].mono}"`), `${f} ${tone} fonts`);
      }
    }
  }
  assert.equal(ENCODING_TOKENS.length, 12);
});

// ---------- depth effects (nebula) ----------
import { parseFx, fxFilter, fxDefs, FX_MAX } from "../src/lib/lines.ts";

test("depth effects: only nebula sets --fx-*, it passes every check, and the core applies them only while set", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && f !== "papers.css"))
    assert.equal(/--fx-(glow|gradient|shadow|panel):/.test(read("src/themes/" + f)), f === "nebula.css", f);
  const t = parseThemeCss(read("src/themes/nebula.css"));
  assert.deepEqual(hard(checkTheme(t)), []);
  const d = t.soft.dark as Record<string, string>, l = t.soft.light as Record<string, string>;
  const fx = parseFx((k) => d[k.slice(2)] || ""), lfx = parseFx((k) => l[k.slice(2)] || "");
  assert.ok(fx.glow && fx.gradient && fx.shadow && lfx.glow && lfx.gradient && lfx.shadow);
  assert.equal(fx.gradient![1], 0, "dark fills never deepen below their checked contrast");
  const on = { pattern: new Set<string>(), dash: new Set<string>(), fx }, off = { pattern: new Set<string>(), dash: new Set<string>() };
  assert.equal(want("fill", false, "2", on), "url(#cr-grad-2)");
  assert.equal(want("fill", false, "2", off), "var(--c2)");
  assert.equal(want("fill", true, "2", on), "var(--c2-line, var(--c2))"); // small dots: line shade, no gradient
  assert.equal(fxFilter("rect", false, true, false, fx, false, false), "lift");
  assert.equal(fxFilter("circle", true, true, false, fx, false, false), "glow");
  assert.equal(fxFilter("path", false, false, true, fx, false, false), "glow");
  assert.equal(fxFilter("line", true, false, true, fx, false, false), "");   // a flat line would vanish under a filter
  assert.equal(fxFilter("rect", false, true, false, fx, true, false), "");   // reduced motion: no filters
  assert.equal(fxFilter("rect", false, true, false, fx, false, true), "");   // dense charts: no filters
  assert.equal(fxFilter("rect", false, true, false, undefined, false, false), "");
  assert.ok(FX_MAX >= 300 && FX_MAX <= 500);
  const defs = fxDefs(fx);
  for (const id of ["cr-grad-1", "cr-grad-6", "cr-lift", "cr-glow"]) assert.ok(defs.includes(`id="${id}"`), id);
  assert.equal(fxDefs(undefined), "");
});

// ---------- the seventh ink (Iroshizuku's Ajisai periwinkle beside Kon-peki c1) ----------
import { SEVENTH_RESET, inksOf } from "../src/lib/themegen.ts";
import { inkSlot, ink as inkCss, line as lineCss } from "../src/lib/lines.ts";

test("c7: Iroshizuku has a seventh ink, darker than c1, apart from c6 in full and from c1 for colour-blind readers", () => {
  const t = parseThemeCss(read("src/themes/iroshizuku.css"));
  const want = { "soft dark": ["#576dc6", "#576dc6"], "bold dark": ["#576dc6", "#576dc6"], "soft light": ["#6a80d4", "#586cbf"], "bold light": ["#586cbf", "#586cbf"] } as Record<string, [string, string]>;
  for (const tone of TONES) for (const m of MODES) {
    const s = t[tone][m];
    assert.deepEqual([s.c7, s["c7-line"]], want[`${tone} ${m}`], `${tone} ${m}`);
    assert.equal(inksOf(s).length, 7);
    assert.ok(oklch(s.c7!)[0] < oklch(s.c1)[0] - 0.09 && oklch(s["c7-line"]!)[0] < oklch(s["c1-line"])[0] - 0.09, `${tone} ${m}: c7 darker than c1`);
    for (const [a, b] of [["c7", "c6"], ["c7-line", "c6-line"]] as const) assert.ok(deltaE(s[a]!, s[b]) >= LIMITS.normal, `${tone} ${m} ${a}-${b}`);
    for (const [a, b] of [["c7", "c1"], ["c7", "c6"], ["c7-line", "c1-line"], ["c7-line", "c6-line"]] as const)
      for (const k of ["protan", "deutan"] as const) assert.ok(deltaE(s[a]!, s[b], k) >= LIMITS.cvd, `${tone} ${m} ${a}-${b} ${k}`);
  }
  const r = checkTheme(t), sev = r.checks.filter((c) => c.id === "seventh");
  assert.equal(sev.length, 4);
  for (const c of sev) assert.ok(c.level !== "fail" && c.value >= LIMITS.cvd, `${c.tone} ${c.mode} seventh ${c.value}`); // under ΔE 15: a warning
  // the colour-blind neighbour checks cover c7-c1: a c7 equal to c1 must fail them
  const same = { ...t.soft.dark, c7: t.soft.dark.c1, "c7-line": t.soft.dark.c1 };
  assert.equal(checkTheme({ soft: { dark: same, light: t.soft.light }, bold: t.bold }).checks.find((c) => c.tone === "soft" && c.mode === "dark" && c.id === "cvd-deutan")!.level, "fail");
  for (const row of paperOverrides(t).rows) assert.ok(row.normal >= LIMITS.normal && row.cvd >= LIMITS.cvd && row.line >= LIMITS.line, `${row.paper} ${row.tone} ${row.mode}`);
});

test("c7 is optional: six-ink presets have none, unset it, and read back without it", () => {
  for (const f of readdirSync(root + "src/themes").filter((f) => f.endsWith(".css") && !["iroshizuku.css", "papers.css"].includes(f))) {
    const css = read("src/themes/" + f), t = parseThemeCss(css);
    assert.ok(css.includes(SEVENTH_RESET), f);
    for (const tone of TONES) for (const m of MODES) { assert.equal(t[tone][m].c7, undefined, f); assert.equal(inksOf(t[tone][m]).length, 6, f); }
  }
  assert.ok(!read("src/themes/iroshizuku.css").includes(SEVENTH_RESET));
  assert.ok(makeTheme({ brand: ["#1f6feb"], name: "x" }).css.includes(SEVENTH_RESET)); // generated themes have six inks
});

test("series 7 takes c7 (c1 where a theme has six); the six-ink cycle is otherwise unchanged", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, -1].map(inkSlot), ["1", "2", "3", "4", "5", "6", "7", "2", "6", "1", "2", "6"]);
  assert.equal(inkCss("7"), "var(--c7, var(--c1))");
  assert.equal(lineCss("7"), "var(--c7-line, var(--c7, var(--c1-line, var(--c1))))");
  const off = { pattern: new Set<string>(), dash: new Set<string>() };
  assert.equal(want("fill", false, "7", off), "var(--c7, var(--c1))");
  assert.equal(want("stroke", false, "7", off), lineCss("7"));
  assert.ok(patternDefs().includes('id="cr-hatch-7"'));
});
