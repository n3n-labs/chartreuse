// Every "run Chartreuse" line names the live npm release (scripts/pin-version.ts; security reviews asked for it).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pin, unpinned, pinFiles, PUBLISHED } from "../scripts/pin-version.ts";

test("pin() rewrites every form, and leaves pinned lines alone", () => {
  assert.equal(pin("npx chartreuse add x", "1.2.3"), "npx chartreuse@1.2.3 add x");
  assert.equal(pin("`npx -y chartreuse mcp`", "1.2.3"), "`npx -y chartreuse@1.2.3 mcp`");
  assert.equal(pin('"args": ["-y", "chartreuse", "mcp"]', "1.2.3"), '"args": ["-y", "chartreuse@1.2.3", "mcp"]');
  assert.equal(pin("%22-y%22%2C%22chartreuse%22%2C%22mcp%22", "1.2.3"), "%22-y%22%2C%22chartreuse%401.2.3%22%2C%22mcp%22");
  assert.equal(pin("npm install -g chartreuse@latest", "1.2.3"), "npm install -g chartreuse@1.2.3");
  assert.equal(pin("https://cdn.jsdelivr.net/npm/chartreuse/dist-web/x.js", "1.2.3"), "https://cdn.jsdelivr.net/npm/chartreuse@1.2.3/dist-web/x.js");
  assert.equal(pin("npx chartreuse@1.0.0 add x", "1.2.3"), "npx chartreuse@1.2.3 add x", "an old pin moves to the live release");
  assert.equal(pin("npx chartreuse --version", "1.2.3"), "npx chartreuse --version", "asking for your version stays as is");
  assert.equal(pin("npx chartreuse-other add", "1.2.3"), "npx chartreuse-other add");
  assert.equal(pin(String.raw`<pre>a\nnpx chartreuse theme</pre>`, "1.2.3"), String.raw`<pre>a\nnpx chartreuse@1.2.3 theme</pre>`);
});

test("no README, doc, manifest, MCP config, skill or site page tells anyone to run an unpinned chartreuse", () => {
  const bad = pinFiles().flatMap((f) => unpinned(readFileSync(f, "utf8")).map((l) => `${f}: ${l.trim().slice(0, 120)}`));
  assert.deepEqual(bad, [], `run npm run catalog (pins to chartreuse@${PUBLISHED})`);
});

test("the pin is a real release: scripts/published-version.json changes only after npm publish", () => {
  assert.match(PUBLISHED, /^\d+\.\d+\.\d+$/);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")).version.split(".").map(Number), pub = PUBLISHED.split(".").map(Number);
  assert.ok(pub[0] < pkg[0] || (pub[0] === pkg[0] && (pub[1] < pkg[1] || (pub[1] === pkg[1] && pub[2] <= pkg[2]))), "the pin can't be ahead of package.json");
});

test("the LM Studio one-click link carries the pinned version", async () => {
  const { pin, lmstudioConfig, PUBLISHED: V } = await import("../scripts/pin-version.ts");
  const html = (await import("node:fs")).readFileSync("public/add/lmstudio/index.html", "utf8");
  const cfg = decodeURIComponent(html.match(/config=([A-Za-z0-9+/=%]+)/)![1]);
  assert.deepEqual(JSON.parse(Buffer.from(cfg, "base64").toString()), { command: "npx", args: ["-y", `chartreuse@${V}`, "mcp"] });
  assert.equal(pin("lmstudio://add_mcp?name=chartreuse&config=OLD", "9.9.9"), `lmstudio://add_mcp?name=chartreuse&config=${lmstudioConfig("9.9.9")}`);
});
