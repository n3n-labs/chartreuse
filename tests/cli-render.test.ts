// CLI fixes for 0.1.1 (clean-install check of 0.1.0): `render` says "needs d3: npm i d3" instead of a raw ERR_MODULE_NOT_FOUND
// stack, and finds charts that `add --dir src` wrote to src/chartreuse. Offline: the project is built by hand in a temp folder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain .mjs
import { chartRoots, findRoot } from "../cli/render.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const scratch = () => mkdtempSync(join(tmpdir(), "cr-cli-"));

// what `add` leaves under <dir>/chartreuse: a chart (importing d3, like most) and the core's mount.ts
function project(dir: string, importLine = `import { max } from "d3";`) {
  const c = join(dir, "chartreuse");
  mkdirSync(join(c, "charts/dumbbell"), { recursive: true }); mkdirSync(join(c, "lib"), { recursive: true });
  writeFileSync(join(c, "charts/dumbbell/index.ts"), `${importLine}\nexport default () => max([1]);\n`);
  writeFileSync(join(c, "charts/dumbbell/meta.json"), JSON.stringify({ id: "dumbbell", title: "t", fields: [] }));
  writeFileSync(join(c, "charts/dumbbell/data.json"), "[]");
  writeFileSync(join(c, "lib/mount.ts"), "export const mount = () => {};\n");
  writeFileSync(join(c, "chartreuse.css"), "");
}
// a copy of the published package: its cli/ with no node_modules but the render tools, as `npx` has it
function pkg(dir: string) {
  cpSync(join(ROOT, "cli"), join(dir, "cli"), { recursive: true }); writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  mkdirSync(join(dir, "node_modules"));
  for (const m of ["esbuild", "playwright-core", "ffmpeg-static", "@esbuild"]) { try { symlinkSync(join(ROOT, "node_modules", m), join(dir, "node_modules", m)); } catch {} }
  return join(dir, "cli/chartreuse.mjs");
}
const run = (bin: string, cwd: string, ...args: string[]) =>
  spawnSync(process.execPath, [bin, ...args], { cwd, encoding: "utf8", env: { ...process.env, CHARTREUSE_TELEMETRY: "0", CHARTREUSE_URL: "http://127.0.0.1:9" } }); // no registry: nothing is auto-added

test("render without d3 says what to install, with no stack trace, for png, gif and mp4", () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app"));
  try {
    const bin = pkg(join(d, "pkg")); project(join(d, "app"));
    writeFileSync(join(d, "app/rows.csv"), "label,a,b\nx,1,2\n");
    for (const format of ["png", "gif", "mp4"]) {
      const r = run(bin, join(d, "app"), "render", "dumbbell", "--data", "rows.csv", "--format", format);
      assert.notEqual(r.status, 0, format);
      assert.match(r.stderr, /dumbbell needs d3: npm i d3/, format);
      assert.doesNotMatch(r.stderr + r.stdout, /ERR_MODULE_NOT_FOUND|\n\s+at /, `${format}: no stack trace`);
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("render names every missing package in one line", () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app"));
  try {
    const bin = pkg(join(d, "pkg")); project(join(d, "app"), `import "topojson-client"; import { max } from "d3";`);
    const r = run(bin, join(d, "app"), "render", "dumbbell", "--format", "png");
    assert.equal(r.status, 1);
    assert.match(r.stderr, /dumbbell needs (d3, topojson-client|topojson-client, d3): npm i /);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("render finds a chart that `add --dir src` wrote to ./src/chartreuse, and says where", () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app/src"), { recursive: true });
  try {
    const bin = pkg(join(d, "pkg")); project(join(d, "app/src"), `import { max } from "d3-not-installed";`);
    const r = run(bin, join(d, "app"), "render", "dumbbell", "--format", "png");
    assert.doesNotMatch(r.stderr, /No chart/);
    assert.match(r.stderr, /using the chartreuse\/ folder in .*\/app\/src/);
    assert.match(r.stderr, /dumbbell needs d3-not-installed/); // got past the lookup
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("render --dir <folder> finds a chart added with that --dir", () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app/web/lib2"), { recursive: true });
  try {
    const bin = pkg(join(d, "pkg")); project(join(d, "app/web/lib2"), `import { max } from "d3-not-installed";`);
    const r = run(bin, join(d, "app"), "render", "dumbbell", "--dir", "web/lib2", "--format", "png");
    assert.match(r.stderr, /using the chartreuse\/ folder in .*\/app\/web\/lib2/);
    assert.match(r.stderr, /dumbbell needs d3-not-installed/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("render lists the folders it searched when no one has the chart", () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app"));
  try {
    const bin = pkg(join(d, "pkg"));
    const r = run(bin, join(d, "app"), "render", "dumbbell", "--dir", "elsewhere");
    assert.equal(r.status, 1);
    for (const p of ["elsewhere", ".", "src"]) assert.ok(r.stderr.includes(join(d, "app", p === "." ? "" : p, "chartreuse/charts").replace("//", "/")) || r.stderr.includes(join(d, "app", p, "chartreuse", "charts")), p);
    assert.match(r.stderr, /npx chartreuse add dumbbell/);
    assert.doesNotMatch(r.stderr, /\n\s+at /);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("chartRoots: --dir first, then here, then src; findRoot reports what it searched", () => {
  assert.deepEqual(chartRoots(undefined, "/p"), ["/p", "/p/src"]);
  assert.deepEqual(chartRoots("out", "/p"), ["/p/out", "/p", "/p/src"]);
  assert.deepEqual(chartRoots("src", "/p"), ["/p/src", "/p"]);
  assert.equal(findRoot("nope", undefined, "/nonexistent").root, undefined);
});

test("render adds a chart that isn't in the project yet, then renders it", async () => {
  const d = scratch(); mkdirSync(join(d, "pkg")); mkdirSync(join(d, "app"));
  const file = (target: string, content: string) => ({ target, content });
  const reg: Record<string, unknown> = {
    "/r/index.json": { homepage: "", core: "/r/core.json", items: [{ name: "dumbbell", family: "compare", title: "t", url: "/r/dumbbell.json" }] },
    "/r/core.json": { files: [file("chartreuse/lib/mount.ts", "export const mount = () => {};\n"), file("chartreuse/chartreuse.css", "")] },
    "/r/dumbbell.json": { files: [file("chartreuse/charts/dumbbell/index.ts", `import { max } from "d3";\nexport default () => max([1]);\n`),
      file("chartreuse/charts/dumbbell/meta.json", JSON.stringify({ id: "dumbbell", title: "t", fields: [] })), file("chartreuse/charts/dumbbell/data.json", "[]")] },
  };
  const server = createServer((q, r) => { const b = reg[q.url || ""]; r.writeHead(b ? 200 : 404, { "content-type": "application/json" }); r.end(JSON.stringify(b ?? {})); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  for (const it of Object.values(reg) as any[]) if (it.items) for (const i of it.items) i.url = url + i.url; (reg["/r/index.json"] as any).core = url + "/r/core.json";
  try {
    const bin = pkg(join(d, "pkg"));
    const r = await new Promise<{ status: number | null; stderr: string }>((ok) => {
      const c = spawn(process.execPath, [bin, "render", "dumbbell", "--format", "png"], { cwd: join(d, "app"), env: { ...process.env, CHARTREUSE_TELEMETRY: "0", CHARTREUSE_NO_STAR: "1", CHARTREUSE_URL: url } });
      let stderr = ""; c.stderr.on("data", (b) => (stderr += b)); c.on("close", (status) => ok({ status, stderr }));
    });
    assert.match(r.stderr, /dumbbell isn't in this project yet, so adding it first/);
    for (const f of ["charts/dumbbell/index.ts", "lib/mount.ts"]) assert.ok(existsSync(join(d, "app", "chartreuse", f)), f);
    assert.match(r.stderr, /npm i d3/); // it got as far as rendering: the next step is the usual "needs d3"
  } finally { server.close(); rmSync(d, { recursive: true, force: true }); }
});
