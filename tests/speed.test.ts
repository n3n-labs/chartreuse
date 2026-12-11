import { test } from "node:test";
import assert from "node:assert/strict";
import { autoSpeed, effectiveSpeed, videoSeconds } from "../cli/estimate.mjs";
import { resolveLook, lookSoundSet } from "../src/lib/look.ts";

test("video length scales with the data: long charts land around 8-15 s, short ones stay at 1x", () => {
  assert.equal(autoSpeed({ steps: 0 }), 1);
  assert.equal(autoSpeed({ steps: 8 }), 1);
  for (const steps of [15, 20, 40, 80]) { const s = videoSeconds({ steps, speed: autoSpeed({ steps }) }); assert.ok(s >= 8 && s <= 15, `${steps} steps: ${s} s`); }
  assert.ok(videoSeconds({ steps: 200, speed: autoSpeed({ steps: 200 }) }) < 25); // the base caps at 3x: Faster takes the longest further
  assert.equal(effectiveSpeed({ steps: 0, faster: 2 }), 2);
  assert.equal(effectiveSpeed({ steps: 80, speed: 1, faster: 1.5 }), 1.5); // a set speed replaces the automatic base
});
test("a look's speed is automatic by default; Faster is 1, 1.5, 2 or 3", () => {
  const l = resolveLook({}); assert.equal(l.motion.speed, null); assert.equal(l.motion.faster, 1);
  assert.equal(resolveLook({ motion: { faster: 3 } }).motion.faster, 3);
  assert.equal(resolveLook({ motion: { faster: 2.5 } }).motion.faster, 1);
});
test("the sound set is part of the look", () => {
  assert.equal(lookSoundSet(resolveLook({ tone: "bold" })), "bold");
  assert.equal(lookSoundSet(resolveLook({ theme: "ink" })), "quiet");
  assert.equal(lookSoundSet(resolveLook({ tone: "bold", motion: { soundTheme: "quiet" } })), "quiet");
  assert.equal(lookSoundSet(resolveLook({ tone: "bold", motion: { soundTheme: "soft" as never } })), "quiet"); // old looks
  assert.equal(lookSoundSet(resolveLook({ tone: "soft" })), "quiet");
});
