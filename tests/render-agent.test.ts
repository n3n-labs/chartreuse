// Agent feedback (16 Dec): a first render should just work. Series names follow --label, the example's unit doesn't leak,
// a browser already on the machine (CHROME) is used, and the site's fonts ship with the CLI.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-ignore: plain JS module
import { unitFields, chromePath, localFonts } from "../cli/render.mjs";

const faceOff = { id: "face-off", fields: [
  { name: "year", type: "year", description: "the year" },
  { name: "india", series: true, type: "number", description: "India's population, people", unit: "people", format: "count" },
  { name: "china", series: true, type: "number", description: "China's population, people", unit: "people", format: "count" }] };

test("--label on a series field names it and drops the example's unit unless --unit is given", () => {
  const f = unitFields(faceOff, { data: "d.csv", label: ["india=Flash 1214"], unit: ["china=points"] }, [{ year: 2026, india: 61.1, china: 39.2 }])!;
  const india = f.find((x: any) => x.name === "india"), china = f.find((x: any) => x.name === "china");
  assert.equal(india.label, "Flash 1214"); assert.equal(india.unit, "");
  assert.equal(china.unit, "points");
});

test("--label and --unit take your own series keys, which the chart keeps", () => {
  const f = unitFields(faceOff, { data: "d.csv", label: ["flash=Flash 1214", "pro=Pro 3"], unit: ["pro=points"] }, [{ year: 2026, flash: 61.1, pro: 39.2 }])!;
  assert.equal(f.find((x: any) => x.name === "flash").label, "Flash 1214");
  const pro = f.find((x: any) => x.name === "pro"); assert.equal(pro.label, "Pro 3"); assert.equal(pro.unit, "points");
  assert.throws(() => unitFields(faceOff, { data: "d.csv", label: ["nope=X"] }, [{ year: 2026, flash: 1, pro: 2 }]), /no field "nope"/);
});

test("CHROME: a path, a macOS .app folder, or the other common names", () => {
  assert.equal(chromePath({}), null);
  assert.equal(chromePath({ CHROME_PATH: "/usr/bin/chromium" }), "/usr/bin/chromium");
  const app = join(mkdtempSync(join(tmpdir(), "cr-app-")), "Google Chrome.app"); mkdirSync(join(app, "Contents", "MacOS"), { recursive: true });
  writeFileSync(join(app, "Contents", "MacOS", "Google Chrome"), "");
  assert.equal(chromePath({ CHROME: app }), join(app, "Contents", "MacOS", "Google Chrome"));
});

test("the site's fonts ship with the CLI: no Fontsource package and no network needed", () => {
  const empty = mkdtempSync(join(tmpdir(), "cr-fonts-"));
  const r = localFonts(["Inter", "Geist Mono", "Hanken Grotesk", "Geist", "Shantell Sans", "Comic Neue"], [empty]);
  assert.deepEqual(r.missing, ["Comic Neue"]);
  assert.match(r.css, /font-family: "Inter"[^}]*data:font\/woff2;base64,/);
});

test("every ready-made theme's fonts ship with the CLI, so any theme renders offline", () => {
  const empty = mkdtempSync(join(tmpdir(), "cr-fonts-"));
  const themes = readdirSync("src/themes").filter((f) => f.endsWith(".css")).map((f) => readFileSync(join("src/themes", f), "utf8"));
  const fams = [...new Set(themes.flatMap((c) => [...c.matchAll(/--f-(?:display|body|mono|hand)\s*:\s*"([^"]+)"/g)].map((m) => m[1])))];
  assert.ok(fams.includes("Playfair Display") && fams.includes("Space Mono"));
  assert.deepEqual(localFonts(fams, [empty]).missing, []);
  const plexMono = localFonts(["IBM Plex Mono"], [empty]).css;
  assert.equal((plexMono.match(/@font-face/g) || []).length, 3); // 400, 500, 600
});

// help and error text point to pages that exist for npm users, not to repo-only docs/*.md
test("render help links to live docs, not repo-only files", () => {
  const code = readFileSync("cli/render.mjs", "utf8").split("\n").filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/\/\/ .*$/, "")).join("\n");
  assert.doesNotMatch(code, /[^/.]docs\/(look-format|addons)\.md/);
  assert.match(code, /https:\/\/chartreuse\.dev\/docs\/reference\/look-format\//);
});

test("your data drops the example's field descriptions unless you --label them", () => {
  const meta = { id: "highlight-bar", fields: [{ name: "country", type: "text", description: "country" }, { name: "kg", type: "number", description: "meat available for consumption, kg per person", unit: "kg" }] };
  const f = unitFields(meta, { data: "d.json" }, [{ country: "A", kg: 1 }])!;
  assert.equal(f.find((x: any) => x.name === "kg").description, "");
  const g = unitFields(meta, { data: "d.json", label: ["kg=GPUs per researcher"] }, [{ country: "A", kg: 1 }])!;
  assert.equal(g.find((x: any) => x.name === "kg").description, "GPUs per researcher");
});

test("your data drops the example's word unit unless you --unit it; symbols stay", () => {
  const meta = { id: "x", fields: [{ name: "kg", type: "number", description: "d", unit: "kg" }, { name: "share", type: "number", description: "s", unit: "%", format: "percent" }] };
  const f = unitFields(meta, { data: "d.json" }, [{ kg: 1, share: 2 }])!;
  assert.equal(f.find((x: any) => x.name === "kg").unit, ""); assert.equal(f.find((x: any) => x.name === "share").unit, "%");
  const g = unitFields(meta, { data: "d.json", unit: ["kg=GPUs"] }, [{ kg: 1, share: 2 }])!;
  assert.equal(g.find((x: any) => x.name === "kg").unit, "GPUs");
});
