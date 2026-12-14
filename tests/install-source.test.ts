// Exercise the real CLI with a local registry and a local event sink. No network services or user config.
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("a homepage copy counts as an install only when chart files are written", async t => {
  const dir = mkdtempSync(join(tmpdir(), "chart-install-"));
  const installed: string[] = [];
  const server = createServer(async (req, res) => {
    if (req.url === "/batch/") {
      let body = "";
      for await (const chunk of req) body += chunk;
      for (const e of JSON.parse(body).batch) if (e.event === "chart.installed") installed.push(e.properties.via);
      res.end("{}");
    } else if (req.url === "/r/index.json") {
      res.end(JSON.stringify({ core: base + "/core", items: [{ name: "bar-race", url: base + "/bars" }] }));
    } else {
      const target = req.url === "/core" ? "chartreuse/lib/mount.ts" : "chartreuse/charts/bar-race/index.ts";
      res.end(JSON.stringify({ files: [{ target, content: "export {}" }] }));
    }
  });
  t.after(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  const base = "http://127.0.0.1:" + addr.port;
  const run = (...args: string[]) => promisify(execFile)(process.execPath,
    [new URL("../cli/chartreuse.mjs", import.meta.url).pathname, "add", "bar-race", ...args], {
      cwd: dir, env: { CHARTREUSE_CONFIG_DIR: dir, CHARTREUSE_TELEMETRY_FORCE: "1",
        CHARTREUSE_URL: base, CHARTREUSE_POSTHOG_HOST: base, CHARTREUSE_POSTHOG_KEY: "test" },
    });
  await run("--via", "home");
  await run("--via", "home");
  assert.deepEqual(installed, ["home"]);
  await run("--overwrite", "--via=home-agent");
  assert.deepEqual(installed, ["home", "home-agent"]);
});
