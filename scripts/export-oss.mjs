// Make the public open-source copy: every tracked file except the Pro charts and private notes (docs/, content/: launch content and decisions stay private).
//   node scripts/export-oss.mjs ../chartreuse-oss      (then commit and push that folder to the public repo)
// This private repo stays the one source of truth; the public repo is regenerated from it on each release.
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const out = resolve(process.argv[2] || "../chartreuse-oss");
if (existsSync(out) && readdirSync(out).some((f) => f !== ".git")) { console.error(`${out} is not empty; give an empty folder or a fresh clone of the public repo.`); process.exit(1); }
const pro = new Set();
for (const f of execFileSync("git", ["ls-files", "src/charts"], { encoding: "utf8" }).split("\n").filter((f) => f.endsWith("meta.json")))
  if (JSON.parse(readFileSync(f, "utf8")).tier === "pro") pro.add(dirname(f) + "/");
const skip = (f) => [...pro].some((d) => f.startsWith(d)) || /^(docs\/|content\/|qa\/pages)/.test(f);
let n = 0;
for (const f of execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean)) {
  if (skip(f)) continue; mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(f, join(out, f)); n++;
}
// tests that name Pro charts: keep the free answers only
const t = join(out, "tests/search.test.ts"); if (existsSync(t)) writeFileSync(t, readFileSync(t, "utf8").replace(/\n  \["a fantasy map of my data".*\],/, ""));
console.log(`exported ${n} files to ${out}; left out ${pro.size} Pro charts. Next: cd ${out} && npm i && npm run catalog && npm test`);
