// Render every chart with data other than its example: qa/other-data/<id>.json, at 1080x1920 and 844x390, with no hints
// (a chart must read well on its neutral words). Each render must exit 0: no page errors, no NaN or undefined on screen.
//   CR_PROJ=$TMPDIR/cr-proj node qa/other-data.mjs [ids...]     CR_PROJ: a project with chartreuse/ (charts, lib, css)
// tests/other-data.test.ts checks the same fixtures against key matching and the --data checks, without rendering.
import { readdirSync, mkdirSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run = promisify(execFile);

/** --field mappings a fixture needs (its keys could be either way round, so render asks). */
export const FIELDS = { "parallel-coordinates": ["body=animal"], "chernoff-faces": ["country=city"] };

if (import.meta.url === `file://${process.argv[1]}`) {
  const ROOT = new URL("..", import.meta.url).pathname, PROJ = process.env.CR_PROJ, OUT = process.env.CR_OUT || `${process.env.TMPDIR || "/tmp"}/cr-other-data`;
  if (!PROJ) { console.error("set CR_PROJ to a project with chartreuse/ installed"); process.exit(2); }
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(ROOT + "qa/other-data").filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  mkdirSync(OUT, { recursive: true });
  const jobs = ids.flatMap((id) => ["1080x1920", "844x390"].map((size) => ({ id, size })));
  let bad = 0, i = 0;
  const one = async ({ id, size }) => {
    const args = [ROOT + "cli/chartreuse.mjs", "render", id, "--dir", PROJ, "--format", "png", "--size", size, "--out", `${OUT}/${id}-${size}.png`,
      "--data", ROOT + `qa/other-data/${id}.json`, "--title", "Other data", "--illustrative", ...(FIELDS[id] ?? []).flatMap((f) => ["--field", f])];
    try { await run("node", args, { env: { ...process.env, CHARTREUSE_TELEMETRY: "0" }, timeout: 150000 }); }
    catch (e) { bad++; console.log(`✗ ${id} ${size}: ${String(e.stderr || e.message).split("\n").filter((l) => !l.startsWith("note:")).slice(0, 3).join(" | ")}`); }
  };
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < jobs.length) await one(jobs[i++]); }));
  console.log(`${jobs.length - bad}/${jobs.length} renders exit 0; PNGs in ${OUT}`);
  process.exit(bad ? 1 : 0);
}
