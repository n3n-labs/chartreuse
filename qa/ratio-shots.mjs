// Renders every chart at each video/image format (16:9, 1:1, 4:5, 9:16) with `chartreuse render --format png`, light mode,
// into qa/shots/mobile/<id>-r<ratio>.png, for Jev to judge per format (qa/mobile-jev.py; docs/mobile.md).
//   CR_URL=http://127.0.0.1:5285 CR_PROJ=$TMPDIR/cr-proj node qa/ratio-shots.mjs [ids...]
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);
const ROOT = new URL("..", import.meta.url).pathname, OUT = ROOT + "qa/shots/mobile/";
// 9:16 comes from the audit's own render (<id>-story.png, qa/mobile-audit.mjs); CR_RATIOS=all adds 1:1, 4:5 and 9:16 here
const ALL = { "16:9": "1920x1080", "1:1": "1080x1080", "4:5": "1080x1350", "9:16": "1080x1920" };
export const SIZES = process.env.CR_RATIOS === "all" ? ALL : { "16:9": ALL["16:9"] };
export const file = (id, r) => `${OUT}${id}-r${r.replace(":", "x")}.png`;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : JSON.parse(readFileSync(ROOT + "public/catalog.json", "utf8")).charts.map((c) => c.id);
const env = { ...process.env, CHARTREUSE_TELEMETRY: "0", CHARTREUSE_PRO: "1", CHARTREUSE_URL: process.env.CR_URL || "http://127.0.0.1:5285" };
mkdirSync(OUT, { recursive: true });
// CR_SKIP=1: keep renders that already exist (resume an interrupted run)
const jobs = ids.flatMap((id) => Object.entries(SIZES).map(([r, size]) => ({ id, r, size }))).filter((j) => !(process.env.CR_SKIP && existsSync(file(j.id, j.r))));
let i = 0, done = 0; const failed = [];
async function worker() {
  while (i < jobs.length) { const { id, r, size } = jobs[i++];
    try { await run("node", [ROOT + "cli/chartreuse.mjs", "render", id, "--format", "png", "--size", size, "--mode", "light", "--dir", process.env.CR_PROJ, "--out", file(id, r)], { env, timeout: 120000 }); }
    catch (e) { failed.push(`${id} ${r}: ${String(e.stderr || e.message).slice(0, 160)}`); }
    if (++done % 50 === 0) console.log(`${done}/${jobs.length}`); } }
await Promise.all(Array.from({ length: +(process.env.CR_JOBS || 6) }, worker));
console.log(JSON.stringify({ rendered: jobs.length - failed.length, failed }, null, 1));
