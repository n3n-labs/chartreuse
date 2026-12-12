// quadrant-icons: icons come only from its own small map or the row's own SVG, cleaned to plain shapes, and every icon
// keeps its name beside it (Neha, 11 Dec 2026): right by default, left near the right edge, nudged or shortened, never dropped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const root = new URL("..", import.meta.url).pathname, DIR = root + "src/charts/relationships/quadrant-icons/";
const load = async () => {
  const r = await build({ entryPoints: [DIR + "index.ts"], bundle: true, write: false, format: "esm", platform: "node", logLevel: "silent" });
  return import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
};

test("every example icon is in the chart's own map, and the map stays small and stroke-only", async () => {
  const { ICONS, iconShapes } = await load();
  const data = JSON.parse(readFileSync(DIR + "data.json", "utf8"));
  for (const r of data) assert.ok(ICONS[r.icon] && iconShapes(r.icon), `${r.food}: ${r.icon}`);
  assert.ok(Object.keys(ICONS).length <= 20, "a hand-picked set, not a whole icon library");
  for (const [k, v] of Object.entries(ICONS) as [string, string][]) assert.doesNotMatch(v, /fill=|style=|href|<script|on\w+=/i, k);
  assert.doesNotMatch(readFileSync(DIR + "index.ts", "utf8"), /from "lucide/, "no icon package");
});

test("own SVG keeps only shape elements with geometry; script, events, links and unknown names draw the dot", async () => {
  const { iconShapes } = await load();
  const own = iconShapes('<svg viewBox="0 0 48 48"><path d="M4 4h40v40z" onclick="x()" style="fill:red"/><script>alert(1)</script><a href="https://x.y"><circle cx="24" cy="24" r="8"/></a><image href="a.png"/><use href="#a"/></svg>');
  assert.deepEqual(own.box, [0, 0, 48, 48]);
  assert.deepEqual(own.shapes, [{ tag: "path", attrs: { d: "M4 4h40v40z" } }, { tag: "circle", attrs: { cx: "24", cy: "24", r: "8" } }]);
  assert.deepEqual(iconShapes("M4 12h16").shapes, [{ tag: "path", attrs: { d: "M4 12h16" } }]);
  for (const bad of ["no-such-icon", "", null, 3, '<path d="javascript:alert(1)"/>', '<script>alert(1)</script>', "<p>" + "x".repeat(9000) + "</p>", "constructor", "__proto__"]) assert.equal(iconShapes(bad), null, String(bad));
});

test("every icon keeps its name beside it: right first, left near the right edge, shortened before it collides, never dropped", async () => {
  const { placeLabels } = await load();
  const measure = (s: string) => s.length * 7;
  const bounds = { x: 0, y: 0, w: 340, h: 400 };
  // one icon in open space: name to its right; one at the right edge: to its left
  const [a, b] = placeLabels([{ name: "Apples", x: 60, y: 100 }, { name: "Bananas", x: 330, y: 300 }], { fs: 13, r: 14, measure, bounds });
  assert.equal(a.side, "right"); assert.ok(a.box.x > 60); assert.equal(b.side, "left"); assert.ok(b.box.x + b.box.w < 330);
  // a tight crowd: every item still has a label, at full font, inside the bounds, and those that found room overlap nothing
  const items = Array.from({ length: 24 }, (_v, i) => ({ name: `Item with a long name ${i}`, x: 40 + (i % 6) * 50, y: 60 + Math.floor(i / 6) * 36 }));
  const placed = placeLabels(items, { fs: 11.5, r: 13, measure, bounds, maxChars: 16 });
  assert.equal(placed.length, items.length);
  for (const p of placed as any[]) { assert.ok(p && p.text.length >= 4, "never dropped or cut to nothing"); assert.ok(p.box.x >= 0 && p.box.x + p.box.w <= 340, p.text); }
  assert.ok(placed.some((p: any) => p.text.endsWith("…")), "long names are shortened");
  const clear = placed.filter((p: any) => p.clear), hit = (u: any, v: any) => u.x < v.x + v.w && v.x < u.x + u.w && u.y < v.y + v.h && v.y < u.y + u.h;
  for (const p of clear) for (const q of clear) if (p !== q) assert.ok(!hit(p.box, q.box), `${p.text} / ${q.text}`);
  // past the documented range (fold), a name with no clear spot is left to the tap, and none that is drawn overlaps
  const folded = placeLabels(items, { fs: 11.5, r: 13, measure, bounds, maxChars: 16, fold: true });
  assert.ok(folded.some((p: any) => p === null) && folded.every((p: any) => p === null || p.clear));
});

test("labels are hand-written in the theme's hand font, at least 11 CSS px on phones, with a paper halo", () => {
  const src = readFileSync(DIR + "index.ts", "utf8");
  assert.match(src, /var\(--f-hand, "Shantell Sans"/);
  assert.match(src, /\(d\.length > 12 \? 11\.5 : 13\) \* Math\.max\(1, W \/ ctx\.width\)/);
  assert.match(src, /paint-order", "stroke"\)\.style\("stroke", "var\(--surface\)"/);
  assert.match(src, /getComputedTextLength/, "widths measured in the label's own font");
});
