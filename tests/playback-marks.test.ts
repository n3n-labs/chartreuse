import { test } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners, setMaxListeners } from "node:events";
import { build } from "esbuild";
import { selectAll } from "d3";

// Bundle the same modules as the site. Use real D3 selections and EventTargets without a browser in CI.
const api = build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { startFeel } from "./src/lib/feel";
    export { bind } from "./src/lib/kit";
    export { markLabels, markFor, resetMarks } from "./src/lib/addons";` },
  bundle: true, platform: "node", format: "esm", write: false,
}).then(({ outputFiles }) => import("data:text/javascript;base64," + Buffer.from(outputFiles[0].contents).toString("base64")));

function drawing() {
  const viz = { dataset: {}, querySelectorAll: () => bars, contains: (n: Element) => bars.includes(n) };
  const bar = () => Object.assign(new EventTarget(), {
    closest: () => viz, parentElement: viz, style: { setProperty() {} },
  }) as unknown as Element;
  const bars: Element[] = Array.from({ length: 10 }, bar);
  setMaxListeners(0, ...bars);
  return { viz, bars, bar };
}

test("1,000 frames keep one tooltip and one hover listener per bar", async () => {
  const { bind, startFeel } = await api;
  const { viz, bars } = drawing();
  startFeel(viz, { sound: {}, reduced: false, physical: false });
  const selection = selectAll(bars);
  for (let i = 0; i < 1000; i++) bind({ el: viz }, selection, () => ({ label: "year", value: String(i) }));
  assert.equal(bars.reduce((sum, n) => sum + getEventListeners(n, "pointerenter").length, 0), 20);
});

test("callouts read the latest values, forget removed bars and preserve other layers", async () => {
  const { bind, markLabels, markFor, resetMarks } = await api;
  const { viz, bars, bar } = drawing();
  const layer = bars[0], removed = bars[1];
  bind({ el: viz }, selectAll([layer]), () => ({ label: "axis", value: "A" }));
  bind({ el: viz }, selectAll([removed]), () => ({ label: "old", value: "B" }));
  bars[1] = bar();
  for (let i = 0; i < 1000; i++) {
    bind({ el: viz }, selectAll([bars[1]]), () => ({ label: "live", value: String(i) }));
  }
  assert.deepEqual(markLabels(viz), [{ label: "axis", value: "A" }, { label: "live", value: "999" }]);
  assert.equal(markFor(viz, bars[1])?.value, "999");
  assert.equal(markFor(viz, removed), null);
  resetMarks(viz);
  assert.deepEqual(markLabels(viz), []);
});
