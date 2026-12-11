import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { LEGACY, Throttle, LAND_MAX, resolveTheme, audible, clamp01, penta, ROLES, whereOf, rngFor } from "../src/lib/soundsynth.ts";

const root = new URL("..", import.meta.url).pathname;

test("old names map onto roles", () => {
  assert.deepEqual(LEGACY, { whoosh: "appear", pop: "highlight", tick: "step", plink: "land", chime: "done" });
  for (const r of Object.values(LEGACY)) assert.ok((ROLES as string[]).includes(r));
  assert.equal(clamp01(1.4), 1); assert.equal(clamp01(-2), 0); assert.equal(clamp01(undefined), 0.6); assert.equal(clamp01(NaN, 0.3), 0.3);
});

test("the sound set follows the page: token, then ink, then data-tone, then the theme's --tone", () => {
  assert.equal(resolveTheme({}), "quiet"); // quiet is the default; there is no soft set (Neha, 11 Dec)
  assert.equal(resolveTheme({ tone: "bold" }), "bold");
  assert.equal(resolveTheme({ tone: "soft", toneToken: "bold" }), "quiet");
  assert.equal(resolveTheme({ token: "soft", tone: "bold" }), "quiet"); // an old "soft" means quiet
  assert.equal(resolveTheme({ toneToken: " bold" }), "bold");
  assert.equal(resolveTheme({ themeName: "ink", tone: "bold" }), "quiet");
  assert.equal(resolveTheme({ token: " quiet", tone: "bold" }), "quiet");
  assert.equal(resolveTheme({ token: "'bold'" }), "bold");
  assert.equal(resolveTheme({ token: "loud", tone: "bold" }), "bold"); // unknown token: ignored
});

test("quiet keeps the paper whoosh but only the faintest landings dropped; speak is never synthesised", () => {
  assert.equal(audible("appear", "quiet"), true);
  assert.equal(audible("reveal", "quiet"), true);
  assert.equal(audible("land", "quiet", [0.05]), false);
  assert.equal(audible("land", "quiet", [0.8]), true);
  assert.equal(audible("appear", "bold"), true);
  assert.equal(audible("speak", "bold", ["hi"]), false);
  assert.equal(audible("play", "bold", [[]]), false);
  assert.ok(Math.abs(penta(440, 5) - 880) < 1e-9);
});

test("throttle: a gap per role, quiet waits longer, and a burst of landings is capped", () => {
  const t = new Throttle();
  assert.equal(t.allow("step", "bold", 0), true);
  assert.equal(t.allow("step", "bold", 10), false);
  assert.equal(t.allow("step", "bold", 30), true);
  assert.equal(t.allow("highlight", "bold", 30), true); // roles don't block each other
  const q = new Throttle();
  assert.equal(q.allow("step", "quiet", 0), true);
  assert.equal(q.allow("step", "quiet", 50), false);
  const l = new Throttle(); let n = 0;
  for (let ms = 0; ms < 200; ms += 31) if (l.allow("land", "bold", ms)) n++;
  assert.equal(n, LAND_MAX); // 7 tries in 200 ms, 5 allowed
  const p = new Throttle();
  assert.equal(p.allow("play", "bold", 0) && p.allow("play", "bold", 0), true); // play isn't throttled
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
    // steps are silent; the page plays at most one sound every RATE_GAP ms (play is a request and never capped)
    sound.whoosh(); now = 5; sound.pop(3); now = 10; sound.tick(); now = 400; sound.pop(1); now = 420; sound.tick();
    now = 800; attrs.tone = "bold"; sound.plink(2); now = 1200; sound.chime(); sound.reveal(); now = 1300; sound.play([1, 2, 3]);
    now = 1600; sound.land(0.5, { x: 0.25, settle: true }); now = 2000; sound.tap(0.9); now = 2400; sound.roll(2, 0.4);
    assert.deepEqual(log.map((e) => [e.t, e.role, e.theme]), [[0, "appear", "quiet"], [400, "highlight", "quiet"], [800, "land", "bold"], [1200, "done", "bold"], [1300, "play", "bold"], [1600, "land", "bold"], [2000, "tap", "bold"], [2400, "roll", "bold"]]);
    assert.deepEqual(log[5].args, [0.5, { x: 0.25, settle: true }]); assert.deepEqual(log[6].args, [{ x: 0.9 }]); assert.deepEqual(log[7].args, [1, { x: 0.4 }]);
    assert.deepEqual(log[1].args, [1]); assert.deepEqual(log[2].args, [1]); assert.deepEqual(log[4].args, [[1, 2, 3]]);
  } finally { g.window = saved.window; g.document = saved.document; g.getComputedStyle = saved.getComputedStyle; Object.defineProperty(g, "performance", { value: saved.perf, configurable: true }); }
});

test("settling landings have their own budget, so a patter of peg hits never swallows them", () => {
  const t = new Throttle(); let pegs = 0, settles = 0;
  for (let ms = 0; ms < 200; ms += 5) { if (t.allow("land", "bold", ms, [0.3, { x: 0.5 }])) pegs++; if (ms % 40 === 0 && t.allow("land", "bold", ms + 1, [0.6, { settle: true, fill: 0.2 }])) settles++; }
  assert.equal(pegs, LAND_MAX); assert.equal(settles, 5);
  const r = new Throttle(); assert.equal(r.allow("roll", "bold", 0, [1]), true); assert.equal(r.allow("roll", "bold", 50, [1]), false); assert.equal(r.allow("roll", "bold", 95, [1]), true);
});

test("where: x and settle ride along; textures stay out of quiet; hits vary but repeat exactly", () => {
  assert.deepEqual(whereOf([0.6, { x: 0.2, settle: true, fill: 0.5 }]), { x: 0.2, settle: true, fill: 0.5 });
  assert.deepEqual(whereOf([0.6]), {});
  assert.equal(audible("roll", "quiet", [1]), true); // quiet rolls too, an octave lower (11 Dec)
  assert.equal(audible("roll", "bold", [0]), false); assert.equal(audible("roll", "bold", [0.5]), true); assert.equal(audible("tap", "bold", []), true);
  const a = rngFor(1.234, "land", [0.5]), b = rngFor(1.234, "land", [0.5]), c = rngFor(1.235, "land", [0.5]);
  const xs = [a(), a(), a()]; assert.deepEqual(xs, [b(), b(), b()]); assert.notEqual(xs[0], c());
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test("speed: gaps hold in real time, so 2x chart time never stacks steps into noise", () => {
  const t = new Throttle();
  assert.equal(t.allow("step", "bold", 0, [], 2), true);
  assert.equal(t.allow("step", "bold", 40, [], 2), false); // 40 chart ms at 2x = 20 real ms, under the 25 ms gap
  assert.equal(t.allow("step", "bold", 52, [], 2), true);
  const h = new Throttle();
  assert.equal(h.allow("step", "bold", 0, [], 0.5), true); assert.equal(h.allow("step", "bold", 13, [], 0.5), true); // 26 real ms
});

test("the sound rule: at most about 3 sounds a second across the page; a requested play is never capped", async () => {
  const { Rate, RATE_GAP } = await import("../src/lib/soundsynth.ts");
  const r = new Rate(); let n = 0;
  for (let t = 0; t < 3000; t += 20) if (r.allow("highlight", t)) n++;
  assert.ok(n <= 3000 / RATE_GAP + 1 && n >= 3, `${n} sounds in 3 s`);
  assert.equal(r.allow("play", 3001), true); assert.equal(r.allow("play", 3002), true);
});

test("every chart's sound text follows the rule, and its soundPicks are real single-moment voices", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { PICKS } = await import("../src/lib/soundsynth.ts");
  for (const fam of readdirSync(root + "src/charts")) for (const id of readdirSync(root + `src/charts/${fam}`)) {
    const m = JSON.parse(readFileSync(root + `src/charts/${fam}/${id}/meta.json`, "utf8"));
    assert.ok(!/\btick|per step|while playing/i.test(m.sound.replace(/read aloud[^.;]*while playing/i, "")), `${id}: ${m.sound}`);
    assert.ok(/mute it from its card/.test(m.sound), `${id}: says nothing about its mute`);
    for (const [role, pick] of Object.entries(m.soundPicks ?? {})) assert.ok(PICKS[pick as string]?.roles.includes(role as never), `${id}: ${role} → ${pick}`);
  }
});
