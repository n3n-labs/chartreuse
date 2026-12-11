import { test } from "node:test";
import assert from "node:assert/strict";
import { validateLook, lookDiff, defaultLook, physicsFlags, resolvePhysics, seeded } from "../src/lib/look.ts";

test("physics: defaults leave the look unchanged; ranges are checked", () => {
  assert.deepEqual(lookDiff(defaultLook()), { v: 1 });
  const { look, errors } = validateLook({ physics: { gravity: 2, restitution: 0.8, seed: 42 } });
  assert.deepEqual(errors, []); assert.equal(look.physics.gravity, 2); assert.equal(look.physics.restitution, 0.8); assert.equal(look.physics.size, 1);
  const bad = validateLook({ physics: { gravity: 9, size: 0.1, seed: 1.5, wind: 1 } });
  assert.equal(bad.errors.length, 4); assert.equal(bad.look.physics.gravity, 1);
});

test("physics: --physics flags go over the look's, with aliases and 'own'", () => {
  const { physics, errors } = physicsFlags(["gravity=2", "bounciness=0.8", "size=1.5"]);
  assert.deepEqual(errors, []); assert.equal(physics.gravity, 2); assert.equal(physics.restitution, 0.8); assert.equal(physics.size, 1.5);
  assert.equal(physicsFlags(["restitution=own"], { ...physics }).physics.restitution, null);
  assert.equal(physicsFlags(["gravity"]).errors.length, 1);
  assert.match(physicsFlags(["gravity=5"]).errors[0], /physics\.gravity/);
});

test("physics: a chart reads only its keys; the same seed gives the same numbers", () => {
  const p = { gravity: 2, restitution: 0.8, friction: null, drag: null, size: 1.5, count: 1, seed: 9 };
  const a = resolvePhysics(p, ["gravity", "seed"], { restitution: 0.25, seed: 11 });
  assert.equal(a.gravity, 2); assert.equal(a.restitution, 0.25); assert.equal(a.size, 1); assert.equal(a.seed, 9);
  const own = resolvePhysics(undefined, ["gravity", "seed"], { seed: 11 });
  assert.equal(own.seed, 11); assert.equal(own.gravity, 1);
  const r1 = seeded(9), r2 = resolvePhysics(p, ["seed"]).rand;
  assert.deepEqual([r1(), r1(), r1()], [r2(), r2(), r2()]);
});
