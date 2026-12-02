#!/usr/bin/env node
// Chartreuse CLI: copy charts into your project as source you own (like shadcn). No dependencies; Node 18+.
//   npx chartreuse list [--type compare] [--free | --pro]
//   npx chartreuse add dumbbell waffle [--dir src] [--overwrite]
// Free charts and the core are MIT. Pro charts ($49 once, MIT once bought) come from the private GitHub repo that buying
// Pro gives your GitHub account access to; the CLI reads them with your GitHub login (GITHUB_TOKEN, or `gh auth token`).
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";

const SITE = (process.env.CHARTREUSE_URL || "http://127.0.0.1:5274").replace(/\/$/, ""); // the launch build sets the real domain
const [cmd, ...rest] = process.argv.slice(2);
const flags = Object.fromEntries(rest.filter((a) => a.startsWith("--")).map((a) => { const [k, v] = a.slice(2).split("="); return [k, v ?? true]; }));
const args = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1] === "--dir" || rest[i - 1] === "--type"));
if (rest.includes("--dir")) flags.dir = rest[rest.indexOf("--dir") + 1];
if (rest.includes("--type")) flags.type = rest[rest.indexOf("--type") + 1];
const ghToken = () => { if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN; try { return execFileSync("gh", ["auth", "token"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const PRO_HELP = `Pro charts come with Chartreuse Pro ($49 once): ${SITE}/pricing. After buying, accept the GitHub invite, then sign in with \`gh auth login\` (or set GITHUB_TOKEN).`;
const die = (msg) => { console.error(msg); process.exit(1); };
const get = async (url, auth) => { const r = await fetch(url, { headers: auth ? { authorization: `Bearer ${auth}`, accept: "application/vnd.github.raw+json", "user-agent": "chartreuse-cli" } : {} });
  if (auth && (r.status === 404 || r.status === 403 || r.status === 401)) throw new Error(`no access to the Pro repo with this GitHub login. ${PRO_HELP}`);
  const body = await r.json().catch(() => ({})); if (!r.ok) throw new Error(body.error ? `${body.error}${body.next ? `\n${body.next}` : ""}` : `${r.status} from ${url}`); return body; };
const index = () => get(`${SITE}/r/index.json`);

async function list() {
  const { items } = await index();
  const rows = items.filter((i) => (!flags.type || i.family === flags.type) && (!flags.free || i.tier === "free") && (!flags.pro || i.tier === "pro"));
  for (const i of rows) console.log(`${i.name.padEnd(24)} ${i.tier === "pro" ? "Pro " : "free"}  ${i.family.padEnd(13)} ${i.title}`);
  console.log(`\n${rows.length} charts. Add one: npx chartreuse add <name>`);
}

async function add() {
  if (!args.length) die("Name at least one chart: npx chartreuse add dumbbell");
  const { items, core } = await index(), byName = new Map(items.map((i) => [i.name, i])), root = flags.dir || ".";
  const deps = new Set(), written = [];
  const install = (item) => { for (const f of item.files) { const p = join(root, f.target);
      if (existsSync(p) && !flags.overwrite) { console.log(`  kept ${p} (exists; --overwrite to replace)`); continue; }
      mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.content); written.push(p); }
    (item.dependencies || []).forEach((d) => deps.add(d)); };
  if (!existsSync(join(root, "chartreuse/lib/mount.ts")) || flags.overwrite) install(await get(core));
  for (const name of args) {
    const it = byName.get(name); if (!it) { console.error(`No chart "${name}". See: npx chartreuse list`); continue; }
    const tok = it.tier === "pro" ? ghToken() : "";
    if (it.tier === "pro" && !tok) { console.error(`"${name}" is a Pro chart. ${PRO_HELP}`); continue; }
    try { install(await get(it.url, tok)); console.log(`added ${name}`); } catch (e) { console.error(`${name}: ${e.message}`); }
  }
  written.forEach((p) => console.log(`  wrote ${p}`));
  if (deps.size) console.log(`\nInstall: npm i ${[...deps].join(" ")}`);
  if (written.length) console.log(`\nUse it:\n  import "./chartreuse/chartreuse.css";\n  import { mount } from "./chartreuse/lib/mount";\n  import render from "./chartreuse/charts/${args[0]}/index";\n  import meta from "./chartreuse/charts/${args[0]}/meta.json";\n  import data from "./chartreuse/charts/${args[0]}/data.json";   // swap in your rows, same fields\n  mount(document.getElementById("chart"), render, { meta, data });`);
}

const run = { list, add }[cmd];
if (!run) console.log("chartreuse list | add <names…> [--dir src] [--overwrite]\nCharts with motion and sound, by data type. " + SITE);
else run().catch((e) => die(e.message));
