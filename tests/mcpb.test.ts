// The one-click MCP bundle (mcpb/manifest.json, packed by scripts/pack-mcpb.mjs) stays in step with the package and the server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { TITLES } from "../mcp/defs.ts";

const read = (p: string) => JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const m = read("mcpb/manifest.json"), pkg = read("package.json");

test("mcpb manifest version matches package.json", () => assert.equal(m.version, pkg.version));

test("mcpb manifest lists exactly the server's tools", () => {
  assert.deepEqual(m.tools.map((t: { name: string }) => t.name).sort(), Object.keys(TITLES).sort());
  for (const t of m.tools) assert.equal(t.description, TITLES[t.name]);
});

test("mcpb server runs the bundled stdio server and tags installs", () => {
  assert.equal(m.server.type, "node");
  assert.equal(m.server.entry_point, "server/index.mjs");
  assert.deepEqual(m.server.mcp_config.args, ["${__dirname}/server/index.mjs"]);
  assert.equal(m.server.mcp_config.env.CHARTREUSE_REF, "mcpb"); // telemetry `ref`: installs from the bundle (Claude Desktop)
  assert.ok(existsSync(new URL("../mcpb/" + m.icon, import.meta.url)));
});
