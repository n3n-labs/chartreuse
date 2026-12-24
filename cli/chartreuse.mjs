#!/usr/bin/env node
// Chartreuse CLI: copy charts into your project as source you own (like shadcn). No dependencies; Node 18+.
//   npx chartreuse list [--type compare]
//   npx chartreuse add dumbbell waffle [--dir src] [--overwrite]
//   npx chartreuse render dumbbell [--format mp4|gif|png] [--size 1080x1920] [--data rows.csv] (cli/render.mjs; --help for all options)
//   npx chartreuse mcp                     (the MCP server on stdio, for Claude, Cursor and other agents)
//   npx chartreuse theme --preset newsprint | --from "#hex,#hex" [--font "Inter"] [--name brand]   (cli/theme.mjs)
// Every chart and the core are free and open source (MIT). The CLI reads them from the public site (cli/site.mjs).
import "./node-check.mjs"; // first: names the Node version instead of "fetch is not defined"
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

import { SITE } from "./site.mjs";
import { theme } from "./theme.mjs";
import { takeVia, runTracked } from "./telemetry.mjs"; // anonymous usage counts; off with CHARTREUSE_TELEMETRY=0 (README "Telemetry")
const [cmd, ...rest] = takeVia(process.argv.slice(2));
import { studio } from "./studio.mjs";
import { starNote } from "./star.mjs"; // the one-time star line
const flags = Object.fromEntries(rest.filter((a) => a.startsWith("--")).map((a) => { const [k, v] = a.slice(2).split("="); return [k, v ?? true]; }));
const args = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1] === "--dir" || rest[i - 1] === "--type"));
if (rest.includes("--dir")) flags.dir = rest[rest.indexOf("--dir") + 1];
if (rest.includes("--type")) flags.type = rest[rest.indexOf("--type") + 1];
const die = (msg) => { console.error(msg); process.exit(1); };
// the index bakes the site address it was built with; a CHARTREUSE_URL elsewhere fetches its files from there too
let built = "";
const here = (url) => (built && url.startsWith(built + "/") ? SITE + url.slice(built.length) : url);
const get = async (url) => { url = here(url); let r;
  try { r = await fetch(url); }
  catch (e) { const site = url.startsWith(SITE);
    throw new Error(`Couldn't reach ${url} (${e.cause?.code || e.cause?.message || e.message}).` + (site ? ` Is the Chartreuse site running there? Start it (npm run dev in the chartreuse repo, or serve dist/ on that port) or point CHARTREUSE_URL at a running one.` : "")); }
  const body = await r.json().catch(() => ({})); if (!r.ok) throw new Error(body.error ? `${body.error}${body.next ? `\n${body.next}` : ""}` : `${r.status} from ${url}`); return body; };
const index = () => get(`${SITE}/r/index.json`).then((ix) => { built = String(ix.homepage || "").replace(/\/$/, ""); return ix; });

async function list() {
  const { items } = await index();
  const rows = items.filter((i) => !flags.type || i.family === flags.type);
  for (const i of rows) console.log(`${i.name.padEnd(24)} ${i.family.padEnd(13)} ${i.title}`);
  console.log(`\n${rows.length} charts. Add one: npx chartreuse add <name>`);
}

async function add(names = args, { forRender = false } = {}) {
  if (!names.length) die("Name at least one chart: npx chartreuse add dumbbell");
  const { items, core } = await index(), byName = new Map(items.map((i) => [i.name, i])), root = flags.dir || ".";
  const deps = new Set(), written = [], added = [], blocked = [], missing = []; // missing: unknown names, kept out of telemetry
  const install = (item) => { for (const f of item.files) { const p = join(root, f.target);
      if (existsSync(p) && !flags.overwrite) { console.log(`  kept ${p} (exists; --overwrite to replace)`); continue; }
      mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.content); written.push(p); }
    (item.dependencies || []).forEach((d) => deps.add(d)); };
  if (!existsSync(join(root, "chartreuse/lib/mount.ts")) || flags.overwrite) install(await get(core));
  for (const name of names) {
    const it = byName.get(name); if (!it) { console.error(`No chart "${name}". See: npx chartreuse list`); missing.push(name); continue; }
    try {
      const before = written.length;
      install(await get(it.url));
      if (written.length === before) { console.log(`already installed ${name}`); continue; }
      console.log(`added ${name}`);
      added.push({ id: name, tier: "free" });
    } catch (e) { console.error(`${name}: ${e.message}`); blocked.push({ id: name, tier: "free", reason: "error" }); }
  }
  written.forEach((p) => console.log(`  wrote ${p}`));
  if (deps.size) console.log(`\nInstall: npm i ${[...deps].join(" ")}`);
  if (written.length && !forRender) console.log(`\nUse it:\n  import "./chartreuse/chartreuse.css";\n  import { mount } from "./chartreuse/lib/mount";\n  import render from "./chartreuse/charts/${added[0]?.id ?? names[0]}/index";\n  import meta from "./chartreuse/charts/${added[0]?.id ?? names[0]}/meta.json";\n  import data from "./chartreuse/charts/${added[0]?.id ?? names[0]}/data.json";   // swap in your rows, same fields\n  mount(document.getElementById("chart"), render, { meta, data });`);
  const failed = [...missing, ...blocked.map((b) => b.id)];
  if (written.length) { const star = starNote(process.env, "cli-add"); if (star) console.error(`\n${star}  (shown once; CHARTREUSE_NO_STAR=1 turns it off)`); }
  if (failed.length) { console.error(`\nNot added: ${failed.join(", ")}`); process.exitCode = 1; } // a partial add is a failure: agents and scripts check the exit code
  return { added, blocked };
}

// The MCP server: the bundled build in the package (dist-node/), or the TypeScript source when run inside the repo.
async function mcp() {
  const built = new URL("../dist-node/mcp.mjs", import.meta.url);
  await import(existsSync(built) ? built.href : new URL("../mcp/server.ts", import.meta.url).href);
}

// render <name> before add <name> was the most common first-run failure (PostHog render.failed unknown_chart, Dec 2026),
// so a chart that isn't in the project yet is added first, the same as npx chartreuse add <name> would.
async function render() {
  const m = await import("./render.mjs"), id = args[0];
  let result;
  if (id && !flags.help && !m.findRoot(id, flags.dir).root) {
    const items = await index().then((r) => r.items, () => []); // offline: render's own "Add it first" message follows
    if (items.some((i) => i.name === id)) {
      console.error(`${id} isn't in this project yet, so adding it first (npx chartreuse add ${id}${flags.dir ? ` --dir ${flags.dir}` : ""}).`);
      result = await add([id], { forRender: true });
      if (process.exitCode) return result;
    }
  }
  await m.render(rest);
  return result;
}
const run = { list, add, render, mcp, theme: () => theme(rest), studio: async () => studio(rest) }[cmd];
if (!run) console.log("chartreuse list [--type <data type>]\nchartreuse add <names…> [--dir src] [--overwrite]\nchartreuse render <name> [--format mp4|gif|png] [--size 1080x1920] (--help)\nchartreuse theme --preset <name> | --from \"#hex,#hex\"\nchartreuse studio <name> [--look look.json]   (the Studio link: tweak type, size and motion before you record)\nchartreuse mcp   (MCP server on stdio)\nCharts with motion and sound, by data type. " + SITE);
else runTracked(cmd, rest, run).catch((e) => die(cmd === "render" && !e.quiet ? e.stack || e.message : e.message));
