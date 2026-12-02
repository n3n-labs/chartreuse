#!/usr/bin/env node
// Create the PostHog dashboards in posthog/dashboards.json, once (docs/metrics.md, "Setup").
//   POSTHOG_PERSONAL_API_KEY=phx_... POSTHOG_PROJECT_ID=12345 node scripts/posthog-dashboards.mjs [--dry-run] [--only "Overview"]
// The personal API key needs the scopes dashboard:write and insight:write (and project:read). POSTHOG_APP_HOST defaults to
// https://us.posthog.com (EU: https://eu.posthog.com). A dashboard whose name already exists is left alone, so running it
// again only adds what is missing; to rebuild one, delete it in PostHog first.
import { readFileSync } from "node:fs";

const argv = process.argv.slice(2), DRY = argv.includes("--dry-run");
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
const KEY = process.env.POSTHOG_PERSONAL_API_KEY, PROJECT = process.env.POSTHOG_PROJECT_ID;
const APP = (process.env.POSTHOG_APP_HOST || "https://us.posthog.com").replace(/\/$/, "");
const spec = JSON.parse(readFileSync(new URL("../posthog/dashboards.json", import.meta.url), "utf8"));
const boards = spec.dashboards.filter((d) => !only || d.name === only);

if (DRY || !KEY || !PROJECT) {
  if (!DRY) console.error("Set POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID (or pass --dry-run). Showing what would be created:\n");
  for (const d of boards) { console.log(`${d.name} (${d.insights.length})`); for (const i of d.insights) console.log(`  - ${i.name}  [${i.query.source.kind}]`); }
  console.log(`\n${boards.length} dashboards, ${boards.reduce((n, d) => n + d.insights.length, 0)} insights → ${APP}/project/${PROJECT || "<id>"}`);
  process.exit(DRY ? 0 : 1);
}

const api = async (method, path, body) => {
  const r = await fetch(`${APP}/api/projects/${PROJECT}${path}`, { method, headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j;
};

const existing = new Map(((await api("GET", "/dashboards/?limit=500")).results || []).filter((d) => !d.deleted).map((d) => [d.name, d.id]));
let made = 0, failed = 0;
for (const d of boards) {
  if (existing.has(d.name)) { console.log(`kept   ${d.name} (exists: ${APP}/project/${PROJECT}/dashboard/${existing.get(d.name)})`); continue; }
  const dash = await api("POST", "/dashboards/", { name: d.name, description: d.description, tags: ["chartreuse"] });
  console.log(`made   ${d.name}: ${APP}/project/${PROJECT}/dashboard/${dash.id}`);
  for (const i of d.insights) {
    try { await api("POST", "/insights/", { name: i.name, description: i.description, query: i.query, dashboards: [dash.id], tags: ["chartreuse"] }); made++; }
    catch (e) { failed++; console.error(`  failed: ${i.name}: ${e.message}`); }
  }
}
console.log(`\n${made} insights created${failed ? `, ${failed} failed (fix them in posthog/dashboards.json and run again after deleting that dashboard)` : ""}.`);
if (failed) process.exitCode = 1;
