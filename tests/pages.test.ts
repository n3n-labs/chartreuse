import { test } from "node:test";
import assert from "node:assert/strict";
import { render, esc, clip, chartName } from "../scripts/pages.ts";

const TPL = `<!doctype html><html><head><title>Chartreuse</title>\n    <meta name="description" content="x" />\n<script type="module" src="/assets/a.js"></script></head><body>\n    <div id="root"></div>\n  </body></html>`;
const page = { path: "/for/time/", file: "for/time/index.html", title: "Animated charts for values over time · Chartreuse", description: "Lines & areas", body: `<main class="wrap static"><h1>Animated charts</h1></main>`, jsonld: [{ "@type": "Thing", name: "</script>" }] };

test("a static page carries its head, its text and the app's script", () => {
  const html = render(TPL, page, 200);
  assert.match(html, /<title>Animated charts for values over time · Chartreuse<\/title>/);
  assert.match(html, /<meta name="description" content="Lines &amp; areas" \/>/);
  assert.match(html, /<link rel="canonical" href="[^"]+\/for\/time\/" \/>/);
  assert.match(html, /og:title/);
  assert.match(html, /<main class="wrap static"><h1>Animated charts<\/h1><\/main>/);
  assert.match(html, /src="\/assets\/a\.js"/);
  assert.ok(!html.includes('"</script>"'), "JSON-LD escapes </script>");
  assert.equal((html.match(/<title>/g) || []).length, 1);
});

test("rendering twice replaces, never stacks", () => {
  const twice = render(render(TPL, page, 200), { ...page, title: "Second", body: "<main class=\"static\">B</main>" }, 200);
  assert.equal((twice.match(/<title>/g) || []).length, 1);
  assert.match(twice, /<title>Second<\/title>/);
  assert.ok(!twice.includes("Animated charts</h1>"));
  assert.equal(esc(`<a href="x">`), "&lt;a href=&quot;x&quot;&gt;");
});

test("every page carries a share image, a large Twitter card and indexable robots", () => {
  const html = render(TPL, page, 200);
  assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+\/og\.png" \/>/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image" \/>/);
  assert.match(html, /<meta name="twitter:image" content="[^"]+\/og\.png" \/>/);
  assert.match(html, /<meta name="robots" content="index, follow[^"]*" \/>/);
});

test("descriptions are cut at a whole word, near 155 characters", () => {
  const long = "word ".repeat(80);
  const c = clip(long);
  assert.ok(c.length <= 155, `length ${c.length}`);
  assert.ok(c.endsWith("…") && !c.endsWith(" …"));
  assert.equal(clip("Short and whole."), "Short and whole.");
});

test("chart names read as search terms", () => {
  assert.equal(chartName("Sankey"), "Sankey chart");
  assert.equal(chartName("World choropleth map"), "World choropleth map");
  assert.equal(chartName("Bar chart race"), "Bar chart race");
});

test("chart aliases are known ids and never repeat the chart's own name", async () => {
  const { aliasesFor } = await import("../scripts/pages.ts");
  assert.deepEqual(aliasesFor("ridgeline", "Ridgeline chart").slice(0, 2), ["joyplot", "joy plot"]);
  assert.ok(!aliasesFor("chord", "Chord diagram").includes("chord diagram"));
});
