// Exports drop the colour key (2026-12-09): the PNG button copies only the drawing (src/lib/snapshot.ts) and
// `chartreuse render` hides .cr-ctl (cli/render.mjs), so a chart whose only colour key was its coloured toggle chips
// exported a multi-series chart with no way to tell the colours apart (grouped-bars, stacked-bars, legend-filter-scatter).
// Rule: a chart that paints a series colour on a control also draws the key in its SVG (kit seriesKey or legend).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname, CH = join(ROOT, "src/charts");
const charts = readdirSync(CH).flatMap((f) => readdirSync(join(CH, f)).map((c) => join(CH, f, c, "index.ts"))).filter((p) => existsSync(p));

// a control painted with a series colour: chip.style.border… = …ink(i), or chip markup with a coloured swatch
const INKED_CONTROL = /\.style\.(border\w*|background\w*|color|boxShadow)\s*=\s*`[^`]*\$\{[^}]*\bink\w*\(|innerHTML\s*=\s*`[^`]*color:\s*\$\{[^}]*\bink\w*\(/i;
const SVG_KEY = /\b(seriesKey|legend)\(ctx,/;

test("a chart whose chips carry the series colours also draws the key in the drawing, so exports keep it", () => {
  const missing = charts.filter((p) => { const s = readFileSync(p, "utf8"); return INKED_CONTROL.test(s) && !SVG_KEY.test(s); }).map((p) => p.slice(CH.length + 1));
  assert.deepEqual(missing, []);
});

test("the three charts that lost their key in exports now draw it", () => {
  for (const id of ["compare/grouped-bars", "parts/stacked-bars", "relationships/legend-filter-scatter"]) assert.match(readFileSync(join(CH, id, "index.ts"), "utf8"), /seriesKey\(ctx,/, id);
});
