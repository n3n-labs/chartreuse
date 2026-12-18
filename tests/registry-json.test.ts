// public/r/registry.json: the whole registry in shadcn's registry.json format, for the shadcn directory (NEHA-115)
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

test("registry.json lists core and every chart, with file targets and no contents", () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/registry.ts"], { stdio: "pipe" });
  const r = JSON.parse(readFileSync("public/r/registry.json", "utf8"));
  assert.equal(r.$schema, "https://ui.shadcn.com/schema/registry.json");
  assert.equal(r.name, "chartreuse");
  assert.match(r.homepage, /^https?:\/\//);
  const charts = readdirSync("src/charts").flatMap((f) => readdirSync(join("src/charts", f)).filter((id) => existsSync(join("src/charts", f, id, "index.ts"))));
  assert.equal(r.items.length, charts.length + 1);
  assert.equal(r.items[0].name, "core");
  for (const it of r.items) {
    assert.ok(it.name && it.type && it.files.length, it.name);
    for (const f of it.files) { assert.equal(f.content, undefined, `${it.name}: ${f.path}`); assert.ok(f.target); }
    assert.ok(existsSync(join("public/r", `${it.name}.json`)), `${it.name}.json is served`);
  }
});
