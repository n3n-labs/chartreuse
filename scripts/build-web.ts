// Bundle every chart for the browser, so a page with no build step (a Claude.ai artifact, CodePen, a plain HTML file)
// can import one from a CDN that mirrors npm (jsDelivr, unpkg, esm.sh):
//   import { mount, render } from "https://cdn.jsdelivr.net/npm/chartreuse@<v>/dist-web/bar-race.js";
//   mount(el, render, { meta, data });   // meta and data: https://chartreuse.dev/charts/bar-race.json / .data.json
// One file per chart plus shared chunks (D3 and the core load once). Styles: dist-web/chartreuse.css.
import { build } from "esbuild";
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "dist-web");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// One tiny entry per chart: the chart's render plus mount(), so each URL is self-describing.
const tmp = join(out, ".entries");
mkdirSync(tmp, { recursive: true });
const entryPoints: Record<string, string> = {};
for (const family of readdirSync(join(root, "src/charts"))) {
  const dir = join(root, "src/charts", family);
  for (const id of readdirSync(dir)) {
    const file = join(dir, id, "index.ts");
    if (!existsSync(file)) continue;
    const entry = join(tmp, `${id}.ts`);
    writeFileSync(entry, `export { mount } from ${JSON.stringify(join(root, "src/lib/mount.ts"))};\nexport { default as render } from ${JSON.stringify(file)};\n`);
    entryPoints[id] = entry;
  }
}

await build({
  entryPoints, outdir: out, bundle: true, splitting: true, format: "esm", platform: "browser", target: "es2020",
  minify: true, legalComments: "none", logLevel: "warning", chunkNames: "chunks/[hash]", loader: { ".css": "text" },
  banner: { js: "// Chartreuse (MIT) https://chartreuse.dev" },
});
rmSync(tmp, { recursive: true, force: true });
// The same styles the registry ships (public/r/core.json, written by `npm run registry`): chartreuse.css and the themes.
const core = JSON.parse(readFileSync(join(root, "public/r/core.json"), "utf8")) as { files: { path: string; content: string }[] };
for (const f of core.files.filter((f) => f.path.endsWith(".css"))) {
  const dest = join(out, f.path.replace(/^chartreuse\//, ""));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, f.content);
}
console.log(`build:web: dist-web/ (${Object.keys(entryPoints).length} charts)`);
