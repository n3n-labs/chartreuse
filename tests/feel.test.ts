import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLook, defaultLook, lookDiff, setFeel, DEFAULT_LOOK, resolvePhysics } from "../src/lib/look.ts";
import { springEase, springOf, kick, feelValues } from "../src/lib/feel.ts";

test("feel: Lively by default; presets and ranges are checked", () => {
  assert.equal(DEFAULT_LOOK.feel.preset, "lively");
  const toy = setFeel(defaultLook(), "toybox");
  assert.equal(toy.physics.restitution, 0.92); assert.equal(toy.physics.spin, 0.7);
  assert.deepEqual(lookDiff(setFeel(toy, "lively")), { v: 1 }); // back to Lively puts the physics back
  assert.deepEqual(validateLook({ feel: { preset: "toybox", squash: 1 } }).errors, []);
  assert.equal(validateLook({ feel: { preset: "circus", wobble: 2 } }).errors.length, 2);
  assert.deepEqual(validateLook({ physics: { spin: 0.5, trails: 1 } }).errors, []);
  assert.equal(resolvePhysics({ ...DEFAULT_LOOK.physics, spin: 0.5 }, ["spin"]).spin, 0.5);
  assert.equal(resolvePhysics({ ...DEFAULT_LOOK.physics, spin: 0.5 }, ["gravity"]).spin, 0);
});

test("feel: springs overshoot a little, settle exactly; Calm and reduced motion are still", () => {
  const ease = springEase(springOf(0.5)), peak = Math.max(...Array.from({ length: 200 }, (_, i) => ease(i / 200)));
  assert.ok(peak > 1.02 && peak < 1.1, `Lively overshoots about 5% (${peak})`);
  assert.equal(ease(0), 0); assert.equal(ease(1), 1); assert.ok(Math.abs(ease(0.97) - 1) < 0.01);
  const toy = springEase(springOf(0.8)), tp = Math.max(...Array.from({ length: 200 }, (_, i) => toy(i / 200)));
  assert.ok(tp > peak && tp < 1.25, `Toy box overshoots more (${tp})`);
  const k = kick(springOf(0.5)); assert.ok(Math.abs(k.at(0)) < 1e-9 && Math.abs(k.at(k.T)) < 0.05);
  assert.deepEqual(feelValues({ preset: "toybox", springiness: 0.8, wobble: 0.8, squash: 0.8 }, true), { springiness: 0, wobble: 0, squash: 0, toy: false });
  assert.equal(feelValues(undefined, false).springiness, 0.5);
});
