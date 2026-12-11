import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_LOOK, defaultLook, validateLook, encodeLook, decodeLook, lookDiff, lookCss, scaleTextEl, textScale, parseSize, renderFlags, addonsOf, type TextEl } from "../src/lib/look.ts";
import { parseRows, toCsv } from "../src/lib/rows.ts";

test("an empty look is the default; a partial one fills the rest", () => {
  assert.deepEqual(validateLook({}), { look: DEFAULT_LOOK, errors: [] });
  const { look, errors } = validateLook({ v: 1, tone: "bold", text: { title: 64, weights: { labels: 700 } }, frame: { size: "1920x1080" } });
  assert.deepEqual(errors, []);
  assert.equal(look.tone, "bold"); assert.equal(look.text.title, 64); assert.equal(look.text.weights.labels, 700);
  assert.equal(look.text.weights.title, null); assert.equal(look.frame.size, "1920x1080"); assert.equal(look.frame.citation, true);
});

test("every problem is listed with its path, and that key keeps its default", () => {
  const { look, errors } = validateLook({ tone: "loud", text: { titel: 40, labels: 9, fonts: { display: "Comic Sans" } }, frame: { size: "1081x1920", title: "yes" }, extra: 1 });
  assert.equal(look.tone, "soft"); assert.equal(look.text.labels, 1); assert.equal(look.frame.size, "1080x1920");
  const has = (re: RegExp) => assert.ok(errors.some((e) => re.test(e)), `expected ${re} in\n${errors.join("\n")}`);
  has(/^tone: is one of soft, bold/); has(/^text\.titel: unknown key \(did you mean text\.title\?\)/); has(/^text\.labels: is a number from 0\.5 to 3/);
  has(/^text\.fonts\.display: is "" .* Inter/); has(/^frame\.size: is "WxH"/); has(/^frame\.title: is true or false/); has(/^extra: unknown key/);
  assert.deepEqual(validateLook([1]).errors, ["look: is an object"]);
});

test("sizes: WxH, even, 200-4096", () => {
  assert.deepEqual(parseSize("1500x600"), [1500, 600]); assert.deepEqual(parseSize("1080×1350"), [1080, 1350]);
  assert.equal(parseSize("1081x1920"), null); assert.equal(parseSize("100x100"), null); assert.equal(parseSize("big"), null);
});

test("URL round trip: encode then decode gives the same look; the link carries only the changes", () => {
  const l = defaultLook(); l.theme = "newsprint"; l.text.title = 72; l.text.fonts.display = "Fraunces"; l.frame.size = "1500x600"; l.frame.eyebrow = false; l.motion.speed = 1.5;
  const s = encodeLook(l);
  assert.match(s, /^[\w-]+$/, "base64url: safe in a query string");
  assert.deepEqual(decodeLook(s), { look: l, errors: [] });
  assert.deepEqual(lookDiff(l), { v: 1, theme: "newsprint", paper: "warm", text: { title: 72, fonts: { display: "Fraunces" } }, frame: { size: "1500x600", eyebrow: false }, motion: { speed: 1.5 } });
  assert.deepEqual(decodeLook(encodeLook(defaultLook())).look, DEFAULT_LOOK);
  assert.deepEqual(decodeLook('{"v":1,"mode":"light"}').look.mode, "light");
  assert.match(decodeLook("%%%").errors[0], /couldn't be read/);
});

test("render flags come from the site part of the look", () => {
  const l = defaultLook(); assert.deepEqual(renderFlags(l), []);
  Object.assign(l, { theme: "ink", tone: "bold", paper: "frost", pattern: "graph", mode: "light" });
  assert.deepEqual(renderFlags(l), ["--theme ink", "--tone bold", "--paper frost", "--pattern graph", "--mode light"]);
});

test("CSS: px of the output become CSS px at the render's 1.5, scoped to the frame, only what changed", () => {
  assert.equal(lookCss(defaultLook(), ".f"), "");
  const l = defaultLook(); l.text.title = 72; l.text.weights.title = 800; l.text.weights.labels = 700; l.frame.title = false; l.frame.howToRead = false; l.annotations = false; l.text.fonts.body = "DM Sans";
  const css = lookCss(l, ".f", { dpr: 1.5, video: true });
  assert.match(css, /\.f \.cr-title \{ font-size: 48px !important; font-weight: 800 !important; \}/);
  assert.match(css, /\.f \.cr-viz svg text:not\(\.v\):not\(\.big\):not\(\[class\*="cr-n"\]\) \{ font-weight: 700 !important; \}/);
  assert.match(css, /\.f \{ --f-body: "DM Sans", /);
  assert.match(css, /\.f \.cr-n \{ display: none !important; \}/);
  assert.doesNotMatch(css, /\.f \.cr-head \{ display/, "the eyebrow still shows, so the header stays");
});

// a stand-in for an SVG text: style.fontSize, class list, attributes
function el(fontSize = "", cls: string[] = []): TextEl & { attrs: Map<string, string> } {
  const attrs = new Map<string, string>();
  return { attrs, style: { fontSize }, classList: Object.assign(cls.slice(), { contains: (c: string) => cls.includes(c) }) as any,
    getAttribute: (n) => attrs.get(n) ?? null, setAttribute: (n, v) => void attrs.set(n, v), removeAttribute: (n) => void attrs.delete(n) };
}

test("text pass: scales from the original, never compounds across redraws and re-applies", () => {
  const css = () => "12px"; // the stylesheet's size, for texts without an inline one
  const a = el("", ["lab"]);
  scaleTextEl(a, 1.5, css); assert.equal(a.style.fontSize, "18px");
  scaleTextEl(a, 1.5, css); scaleTextEl(a, 1.5, css); assert.equal(a.style.fontSize, "18px", "re-applying the same look");
  scaleTextEl(a, 2, css); assert.equal(a.style.fontSize, "24px", "a new scale starts from 12, not 18");
  scaleTextEl(a, 1, css); assert.equal(a.style.fontSize, "", "back to 1: the stylesheet's size again");
  assert.equal(a.getAttribute("data-cr-fs"), null);

  const b = el("20px", ["big"]);
  scaleTextEl(b, 1.25, css); assert.equal(b.style.fontSize, "25px");
  b.style.fontSize = "30px"; // the chart redraws with a size of its own
  scaleTextEl(b, 1.25, css); assert.equal(b.style.fontSize, "37.5px", "the chart's new size is the new original");
  scaleTextEl(b, 1.25, css); assert.equal(b.style.fontSize, "37.5px");
  scaleTextEl(b, 1, css); assert.equal(b.style.fontSize, "30px", "back to 1: the chart's own inline size");

  const c = el("1.2em"); scaleTextEl(c, 2, css); assert.equal(c.style.fontSize, "2.4em", "units are kept");
});

test("text pass: which scale a text takes", () => {
  const t = { ...defaultLook().text, labels: 1.1, values: 1.2, big: 1.3 };
  assert.equal(textScale(el("", ["big"]), t), 1.3); assert.equal(textScale(el("", ["v"]), t), 1.2);
  assert.equal(textScale(el("", ["lab"]), t), 1.1); assert.equal(textScale(el(""), t), 1.1);
  assert.equal(textScale(el("", ["cr-n-hand"]), t), 1, "annotations keep their size");
});

test("pasted rows: CSV typed by the fields, JSON checked, problems named", () => {
  const meta = JSON.parse(readFileSync(new URL("../src/charts/compare/dumbbell/meta.json", import.meta.url), "utf8"));
  const example = JSON.parse(readFileSync(new URL("../src/charts/compare/dumbbell/data.json", import.meta.url), "utf8"));
  const ok = parseRows("region,y1950,y2023\nNorth,40,70\nSouth,35,68.5\n", meta, example);
  assert.deepEqual(ok.errors, []); assert.deepEqual(ok.data, [{ region: "North", y1950: 40, y2023: 70 }, { region: "South", y1950: 35, y2023: 68.5 }]);
  assert.match(parseRows("region,y1950\nA,1", meta, example).errors[0], /row 1, y2023: missing/);
  assert.match(parseRows("region,y1950,y2023\nA,x,3", meta, example).errors[0], /row 1, y1950: "y1950" is "x", not a number/);
  assert.match(parseRows('{"a":1}', meta, example).errors[0], /it is an object; dumbbell's data is a list/);
  // any key names: similar names pair by name, the last key of a kind pairs up, and two numbers named unlike the chart's
  // could be either way round, so it asks
  assert.match(parseRows("place,start,end\nNorth,40,70\n", meta, example).errors[0], /which is which of your number keys "start", "end"\? Pass --field y1950=/);
  const named = parseRows("area,y1950_pct,y2023_pct\nNorth,40,70\n", meta, example);
  assert.deepEqual(named.data, [{ region: "North", y1950: 40, y2023: 70 }]); assert.match(named.warnings[0], /area → region/);
  assert.deepEqual(parseRows('[{"region":"A","y1950":1,"y2023":2}]', meta, example).errors, []);
  assert.match(parseRows("", meta, example).errors[0], /Paste rows/);
  assert.equal(toCsv([{ a: 1, b: "x, y" }]), 'a,b\n1,"x, y"\n');
});

test("look.addons: null keeps the chart's own, a list is checked item by item", () => {
  assert.equal(validateLook({}).look.addons, null);
  const ok = [{ type: "callout", at: "2024", text: "{label}: {value}" }, { type: "underline", words: "warmest", in: "title", ink: 1 }];
  assert.deepEqual(validateLook({ addons: ok }), { look: { ...validateLook({}).look, addons: ok }, errors: [] });
  const bad = validateLook({ addons: [{ type: "callout", at: "", text: "" }, { type: "underline", words: "x", ink: 9 }, { type: "badge" }] });
  assert.equal(bad.look.addons, null);
  assert.equal(bad.errors.length, 4, bad.errors.join("; "));
  assert.deepEqual(addonsOf([{ kind: "arrow", on: "x" }, ok[0]]), [ok[0]]);
});

// agent test 2026-12-05: a look naming another theme but no paper got Iroshizuku's warm paper
test("a look with another theme and no paper keeps the theme's own background", async () => {
  const { validateLook, lookDiff, encodeLook, decodeLook } = await import("../src/lib/look.ts");
  assert.equal(validateLook({ theme: "blueprint" }).look.paper, "own");
  assert.equal(validateLook({ theme: "blueprint", paper: "warm" }).look.paper, "warm");
  assert.equal(validateLook({}).look.paper, "warm");
  const chosen = validateLook({ theme: "blueprint", paper: "warm" }).look; // a warm paper picked on purpose survives the round trip
  assert.equal(lookDiff(chosen).paper, "warm");
  assert.equal(decodeLook(encodeLook(chosen)).look.paper, "warm");
});

test("portrait renders use the phone layout's DPR for look sizes", async () => {
  const { renderDpr } = await import("../src/lib/look.ts");
  assert.equal(renderDpr(1080, 1920), 1080 / 390);
  assert.equal(renderDpr(1920, 1080), 1.5);
  assert.equal(renderDpr(1080, 1080), 1.5);
});
