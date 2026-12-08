// Make the public open-source copy: every tracked file except private notes (docs/, content/: launch content and decisions stay private).
// Every chart is free and MIT (all open source since 2026-12-07), so all of them go out.
//   node scripts/export-oss.mjs ../chartreuse-oss      (then commit and push that folder to the public repo)
// This private repo stays the one source of truth; the public repo is regenerated from it on each release.
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const out = resolve(process.argv[2] || "../chartreuse-oss");
if (existsSync(out) && readdirSync(out).some((f) => f !== ".git")) { console.error(`${out} is not empty; give an empty folder or a fresh clone of the public repo.`); process.exit(1); }
const skip = (f) => /^(docs\/|content\/|qa\/pages)/.test(f);
let n = 0;
for (const f of execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean)) {
  if (skip(f)) continue; mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(f, join(out, f)); n++;
}
console.log(`exported ${n} files to ${out}; left out docs/ and content/. Next: cd ${out} && npm i && npm run catalog && npm test`);
