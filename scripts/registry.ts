// Build the code registry: every chart as an installable item, in shadcn's registry-item format, so both
// `npx chartreuse@0.1.6 add <id>` and `npx shadcn add <url>` can install it.
//   public/r/index.json     every item: name, data type, title, url
//   public/r/core.json      the runtime every chart needs (lib/*, mount, chartreuse.css), MIT
//   public/r/<id>.json      every chart, MIT (all open source since 2026-12-07)
//   public/r/registry.json  the whole registry in shadcn's registry.json format (items without file contents), for the shadcn
//                           directory, so `npx shadcn add @chartreuse/<id>` works once the namespace is listed (NEHA-115)
// The base address in registryDependencies is the public site (cli/site.mjs); CHARTREUSE_SITE overrides it, e.g. for a local test.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { siteFrom } from "../cli/site.mjs";
import { stampOf } from "../src/lib/example.ts";

const ROOT = new URL("..", import.meta.url).pathname, SRC = join(ROOT, "src");
const SITE = siteFrom(process.env.CHARTREUSE_SITE); // the public site unless CHARTREUSE_SITE says otherwise (cli/site.mjs)
const PUB = join(ROOT, "public", "r");
const SCHEMA = "https://ui.shadcn.com/schema/registry-item.json";
const PKG = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const ver = (name: string) => PKG.dependencies?.[name] ?? PKG.devDependencies?.[name] ?? "latest"; // the site's deps are dev-only: the npm package ships none
const file = (target: string, content: string) => ({ path: target, type: "registry:file", target, content });

// the chart-facing part of the site's stylesheet: tokens (dark, light) and every .cr-* rule; not the site chrome
const css = readFileSync(join(SRC, "theme.css"), "utf8").split("\n");
const keep: string[] = []; let inTokens = false, open = 0; // open: braces a kept rule still has open (a rule over several lines)
const depth = (l: string) => (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
for (const l of css) {
  if (open > 0) { keep.push(l); open += depth(l); continue; } // the rest of a kept multi-line rule: without it the brace stays open and every later rule is lost
  if (/^(:root|@media \(prefers-color-scheme)/.test(l)) inTokens = true;
  if (inTokens || /^\.cr-|^@property --cr-|^@media \(max-width: 640px\) \{ \.cr-(viz|table)/.test(l) || /^@media \(prefers-reduced-motion/.test(l) || /^@keyframes cr-|^@media \(hover: hover\) \{ \.cr-/.test(l)) { keep.push(l); if (!inTokens) open = Math.max(0, depth(l)); }
  if (inTokens && /^\}/.test(l) || inTokens && /\} \}$/.test(l)) inTokens = false;
}
if (open !== 0 || depth(keep.join("\n")) !== 0) throw new Error("registry: chartreuse.css would have unbalanced braces");
const chartCss = `/* Chartreuse chart styles: Iroshizuku inks, Graphite dark and warm-paper light. Load the fonts (Inter with optical size,
   Hanken Grotesk, Geist, Geist Mono, Shantell Sans for annotations) or the system fallbacks apply. Put the charts inside an element with class "cr-frame"
   (mount() does this). */\n${keep.join("\n")}\n.cr-frame { background: var(--surface); color: var(--fg); font: 15px/1.5 var(--f-body); border-radius: var(--r); padding: 18px; display: flex; flex-direction: column; gap: 12px; }\n`;

const LIB = ["types.ts", "ctx.ts", "fmt.ts", "lines.ts", "kit.ts", "sound.ts", "soundsynth.ts", "cite.ts", "table.ts", "mount.ts", "annotate.ts"];
LIB.push("look.ts"); // the Studio look (own line so other core additions merge cleanly)
LIB.push("feel.ts"); // subtle springs and hover (src/lib/feel.ts)
LIB.push("addons.ts"); // callout and title underline add-ons (src/lib/addons.ts)
LIB.push("textfit.ts"); // phones: SVG text stays readable (docs/mobile.md)
LIB.push("example.ts"); // the example's words stay with the example's data (src/lib/example.ts)
LIB.push("keys.ts"); // keyboard reading of every bound mark (src/lib/keys.ts)
LIB.push("soundgate.ts"); // each chart's sound rules and mute (src/lib/soundgate.ts)
const core = { $schema: SCHEMA, name: "core", type: "registry:lib", title: "Chartreuse core",
  description: "The runtime every Chartreuse chart needs: the draw context, helpers, synthesised sound, mount() and the chart styles.",
  dependencies: [`d3@${ver("d3")}`], devDependencies: ["@types/d3"],
  files: [...LIB.map((f) => file(`chartreuse/lib/${f}`, readFileSync(join(SRC, "lib", f), "utf8"))), file("chartreuse/chartreuse.css", chartCss),
    ...readdirSync(join(SRC, "themes")).filter((f) => f.endsWith(".css")).sort().map((f) => file(`chartreuse/themes/${f}`, readFileSync(join(SRC, "themes", f), "utf8")))], // ready-made themes (scripts/themes.ts)
  meta: { tier: "free", license: "MIT" } };

// an installed meta.json carries a stamp of its example (data and hints), so mount() leaves the example's words off other data
const stamped = (meta: { hints?: unknown; title?: string; howToRead?: string }, data: unknown) => JSON.stringify({ ...meta, example: stampOf(data, meta.hints, [meta.title, meta.howToRead]) }, null, 2) + "\n";

mkdirSync(PUB, { recursive: true });
writeFileSync(join(PUB, "core.json"), JSON.stringify(core, null, 2));
const index: unknown[] = []; let n = 0;
const listing: Record<string, unknown>[] = []; // registry.json items: each item as served, minus file contents
const bare = (it: { files: { content?: string }[] }) => ({ ...it, $schema: undefined, files: it.files.map(({ content: _c, ...f }) => f) });
listing.push(bare(core));
for (const fam of readdirSync(join(SRC, "charts")).sort()) for (const id of readdirSync(join(SRC, "charts", fam)).sort()) {
  const dir = join(SRC, "charts", fam, id); if (!existsSync(join(dir, "index.ts"))) continue;
  const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
  const code = readFileSync(join(dir, "index.ts"), "utf8").replaceAll('from "../../../lib/', 'from "../../lib/');
  const deps = [...new Set([...code.matchAll(/from "([^."][^"]*)"/g)].map((m) => m[1].split("/")[0].startsWith("@") ? m[1].split("/").slice(0, 2).join("/") : m[1].split("/")[0]))]
    .filter((d) => d !== "d3");
  // type packages for those that ship none (topojson-client, matter-js), so `tsc` in the user's project passes
  const types = deps.filter((d) => PKG.devDependencies?.[`@types/${d}`]).map((d) => `@types/${d}`);
  const item = { $schema: SCHEMA, name: id, type: "registry:block", title: meta.name, description: meta.summary,
    dependencies: deps.map((d) => `${d}@${ver(d)}`), ...(types.length ? { devDependencies: types } : {}), registryDependencies: [`${SITE}/r/core.json`],
    files: [file(`chartreuse/charts/${id}/index.ts`, code), file(`chartreuse/charts/${id}/meta.json`, stamped(meta, JSON.parse(readFileSync(join(dir, "data.json"), "utf8")))),
      file(`chartreuse/charts/${id}/data.json`, readFileSync(join(dir, "data.json"), "utf8"))],
    meta: { tier: meta.tier, family: meta.family, license: "MIT", data: meta.source } };
  writeFileSync(join(PUB, `${id}.json`), JSON.stringify(item, null, 2)); n++; listing.push(bare(item));
  index.push({ name: id, title: meta.name, tier: meta.tier, family: meta.family, description: meta.summary, url: `${SITE}/r/${id}.json` });
}
writeFileSync(join(PUB, "index.json"), JSON.stringify({ name: "chartreuse", homepage: SITE, repository: "https://github.com/n3n-labs/chartreuse?utm_source=llms", core: `${SITE}/r/core.json`,
  license: "MIT", items: index }, null, 2));
writeFileSync(join(PUB, "registry.json"), JSON.stringify({ $schema: "https://ui.shadcn.com/schema/registry.json", name: "chartreuse", homepage: SITE, items: listing }, null, 2));
console.log(`registry: ${n} charts in public/r, core ${(JSON.stringify(core).length / 1024).toFixed(0)} KB · base ${SITE}`);
