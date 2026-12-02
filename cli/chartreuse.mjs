#!/usr/bin/env node
// Chartreuse CLI: copy charts into your project as source you own (like shadcn). No dependencies; Node 18+.
//   npx chartreuse list [--type compare] [--free | --pro]
//   npx chartreuse add dumbbell waffle [--dir src] [--overwrite]
//   npx chartreuse login <licence key>          (Pro; or set CHARTREUSE_KEY)
// Free charts and the core are MIT. Pro charts need a licence key; the key goes in the Authorization header only.
import { mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const SITE = (process.env.CHARTREUSE_URL || "http://127.0.0.1:5274").replace(/\/$/, ""); // the launch build sets the real domain
const KEYFILE = join(homedir(), ".config", "chartreuse", "key");
const [cmd, ...rest] = process.argv.slice(2);
const flags = Object.fromEntries(rest.filter((a) => a.startsWith("--")).map((a) => { const [k, v] = a.slice(2).split("="); return [k, v ?? true]; }));
const args = rest.filter((a, i) => !a.startsWith("--") && !(rest[i - 1] === "--dir" || rest[i - 1] === "--type"));
if (rest.includes("--dir")) flags.dir = rest[rest.indexOf("--dir") + 1];
if (rest.includes("--type")) flags.type = rest[rest.indexOf("--type") + 1];
const key = () => process.env.CHARTREUSE_KEY || (existsSync(KEYFILE) ? readFileSync(KEYFILE, "utf8").trim() : "");
const die = (msg) => { console.error(msg); process.exit(1); };
const get = async (url, auth) => { const r = await fetch(url, { headers: auth ? { authorization: `Bearer ${auth}` } : {} });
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
    if (it.tier === "pro" && !key()) { console.error(`"${name}" is a Pro chart. Get a licence at ${SITE}/pricing, then: npx chartreuse login <key>`); continue; }
    try { install(await get(it.url, it.tier === "pro" ? key() : "")); console.log(`added ${name}`); } catch (e) { console.error(`${name}: ${e.message}`); }
  }
  written.forEach((p) => console.log(`  wrote ${p}`));
  if (deps.size) console.log(`\nInstall: npm i ${[...deps].join(" ")}`);
  if (written.length) console.log(`\nUse it:\n  import "./chartreuse/chartreuse.css";\n  import { mount } from "./chartreuse/lib/mount";\n  import render from "./chartreuse/charts/${args[0]}/index";\n  import meta from "./chartreuse/charts/${args[0]}/meta.json";\n  import data from "./chartreuse/charts/${args[0]}/data.json";   // swap in your rows, same fields\n  mount(document.getElementById("chart"), render, { meta, data });`);
}

async function login() {
  const k = args[0] || die("Paste your key: npx chartreuse login <key>");
  const r = await fetch(`${SITE}/api/check`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: k }) });
  const b = await r.json().catch(() => ({})); if (!b.ok) die(`That key didn't work: ${b.why || r.status}.`);
  mkdirSync(dirname(KEYFILE), { recursive: true }); writeFileSync(KEYFILE, k); chmodSync(KEYFILE, 0o600);
  console.log(`Pro unlocked on this machine (key saved to ${KEYFILE}).`);
}

const run = { list, add, login }[cmd];
if (!run) console.log("chartreuse list | add <names…> [--dir src] [--overwrite] | login <key>\nCharts with motion and sound, by data type. " + SITE);
else run().catch((e) => die(e.message));
