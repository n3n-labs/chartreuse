import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { LEGACY, Throttle, LAND_MAX, resolveTheme, audible, clamp01, penta, ROLES } from "../src/lib/soundsynth.ts";

const root = new URL("..", import.meta.url).pathname;

test("old names map onto roles", () => {
  assert.deepEqual(LEGACY, { whoosh: "appear", pop: "highlight", tick: "step", plink: "land", chime: "done" });
  for (const r of Object.values(LEGACY)) assert.ok((ROLES as string[]).includes(r));
  assert.equal(clamp01(1.4), 1); assert.equal(clamp01(-2), 0); assert.equal(clamp01(undefined), 0.6); assert.equal(clamp01(NaN, 0.3), 0.3);
});

test("the sound set follows the page: token, then ink, then data-tone, then the theme's --tone", () => {
  assert.equal(resolveTheme({}), "soft");
  assert.equal(resolveTheme({ tone: "bold" }), "bold");
  assert.equal(resolveTheme({ tone: "soft", toneToken: "bold" }), "soft");
  assert.equal(resolveTheme({ toneToken: " bold" }), "bold");
  assert.equal(resolveTheme({ themeName: "ink", tone: "bold" }), "quiet");
  assert.equal(resolveTheme({ token: " quiet", tone: "bold" }), "quiet");
  assert.equal(resolveTheme({ token: "'bold'" }), "bold");
  assert.equal(resolveTheme({ token: "loud", tone: "bold" }), "bold"); // unknown token: ignored
});

test("quiet plays fewer sounds; speak is never synthesised", () => {
  assert.equal(audible("appear", "quiet"), false);
  assert.equal(audible("reveal", "quiet"), false);
  assert.equal(audible("land", "quiet", [0.1]), false);
  assert.equal(audible("land", "quiet", [0.8]), true);
  assert.equal(audible("appear", "soft"), true);
  assert.equal(audible("speak", "bold", ["hi"]), false);
  assert.equal(audible("play", "soft", [[]]), false);
  assert.ok(Math.abs(penta(440, 5) - 880) < 1e-9);
});

test("throttle: a gap per role, quiet waits longer, and a burst of landings is capped", () => {
  const t = new Throttle();
  assert.equal(t.allow("step", "soft", 0), true);
  assert.equal(t.allow("step", "soft", 10), false);
  assert.equal(t.allow("step", "soft", 30), true);
  assert.equal(t.allow("highlight", "soft", 30), true); // roles don't block each other
  const q = new Throttle();
  assert.equal(q.allow("step", "quiet", 0), true);
  assert.equal(q.allow("step", "quiet", 50), false);
  const l = new Throttle(); let n = 0;
  for (let ms = 0; ms < 200; ms += 31) if (l.allow("land", "soft", ms)) n++;
  assert.equal(n, LAND_MAX); // 7 tries in 200 ms, 5 allowed
  const p = new Throttle();
  assert.equal(p.allow("play", "soft", 0) && p.allow("play", "soft", 0), true); // play isn't throttled
});

test("sound records every event with its clock time and set, even with sound off; old names record as roles", async () => {
  const r = await build({ entryPoints: [root + "src/lib/sound.ts"], bundle: true, write: false, format: "esm", platform: "neutral", logLevel: "silent" });
  let now = 0; const log: any[] = [], attrs: Record<string, string> = {};
  const g = globalThis as any, saved = { window: g.window, document: g.document, getComputedStyle: g.getComputedStyle, perf: g.performance };
  g.window = { __crSoundLog: log }; g.document = { documentElement: { dataset: attrs } }; g.getComputedStyle = () => ({ getPropertyValue: () => "" });
  Object.defineProperty(g, "performance", { value: { now: () => now }, configurable: true });
  try {
    const { sound } = await import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
    assert.equal(sound.on, false);
    sound.whoosh(); now = 5; sound.pop(3); now = 10; sound.tick(); now = 20; sound.tick(); // the second tick is throttled
    now = 500; attrs.tone = "bold"; sound.plink(2); now = 600; sound.chime(); sound.reveal(); sound.land(0.3); now = 900; sound.play([1, 2, 3]);
    assert.deepEqual(log.map((e) => [e.t, e.role, e.theme]), [[0, "appear", "soft"], [5, "highlight", "soft"], [10, "step", "soft"], [500, "land", "bold"], [600, "done", "bold"], [600, "reveal", "bold"], [600, "land", "bold"], [900, "play", "bold"]]);
    assert.deepEqual(log[1].args, [3]); assert.deepEqual(log[3].args, [1]); assert.deepEqual(log[7].args, [[1, 2, 3]]);
  } finally { g.window = saved.window; g.document = saved.document; g.getComputedStyle = saved.getComputedStyle; Object.defineProperty(g, "performance", { value: saved.perf, configurable: true }); }
});
