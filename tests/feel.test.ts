import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLook, defaultLook, lookDiff, setFeel, DEFAULT_LOOK, resolvePhysics } from "../src/lib/look.ts";
import { springEase, springOf, feelValues } from "../src/lib/feel.ts";

test("feel: Calm with hover by default; Lively is opt-in; presets and ranges are checked", () => {
  assert.deepEqual(DEFAULT_LOOK.feel, { preset: "calm", springiness: 0, hover: true });
  const lv = setFeel(defaultLook(), "lively");
  assert.equal(lv.feel.springiness, 1); assert.equal(lv.feel.hover, true);
  assert.deepEqual(lookDiff(setFeel(lv, "calm")), { v: 1 });
  assert.deepEqual(validateLook({ feel: { preset: "lively", hover: false } }).errors, []);
  assert.equal(validateLook({ feel: { preset: "circus", springiness: 2 } }).errors.length, 2);
  assert.equal(validateLook({ feel: { hover: "yes" } }).errors.length, 1);
});

test("feel: an old Toy box look loads as Lively without errors", () => {
  const old = { feel: { preset: "toybox", springiness: 0.8, wobble: 0.8, squash: 0.8 }, physics: { restitution: 0.92, friction: 0.01, drag: 0.003, spin: 0.7, trails: 0.5, gravity: 2 } };
  const { look, errors } = validateLook(old);
  assert.deepEqual(errors, []);
  assert.deepEqual(look.feel, { preset: "lively", springiness: 1, hover: true });
  assert.equal(look.physics.restitution, null); assert.equal(look.physics.gravity, 2);
  assert.ok(!("spin" in look.physics) && !("trails" in look.physics));
  assert.deepEqual(validateLook({ feel: { preset: "lively", wobble: 0.4, squash: 0.4 } }).errors, []); // retired keys are dropped
  assert.equal(resolvePhysics(DEFAULT_LOOK.physics, ["gravity"]).gravity, 1);
});

test("feel: springs overshoot at most about 1.5%, settle exactly; reduced motion is Calm with no hover", () => {
  const ease = springEase(springOf(1)), peak = Math.max(...Array.from({ length: 400 }, (_, i) => ease(i / 400)));
  assert.ok(peak > 1.005 && peak < 1.02, `Lively overshoots about 1.5% (${peak})`);
  assert.equal(ease(0), 0); assert.equal(ease(1), 1); assert.ok(Math.abs(ease(0.97) - 1) < 0.01);
  assert.deepEqual(feelValues({ preset: "lively", springiness: 1, hover: true }, true), { springiness: 0, hover: false });
  assert.deepEqual(feelValues(undefined, false), { springiness: 0, hover: true });
});
