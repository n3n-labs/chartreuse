// Make the public open-source copy: every tracked file except private notes (docs/, content/, context/: launch content and decisions stay private).
// Every chart is free and MIT (all open source since 2026-12-07), so all of them go out.
//   node scripts/export-oss.mjs ../chartreuse-oss      (then commit and push that folder to the public repo)
// This private repo stays the one source of truth; the public repo is regenerated from it on each release.
import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// Files the public copy gets in a different form. The root .mcp.json runs the dev server from a clone; directories that read
// it from the repo (cursor.directory, Glama, mcp.so) would show a command that fails anywhere else, so the public one runs
// the published package.
export const PUBLIC_OVERRIDES = {
  ".mcp.json": JSON.stringify({ mcpServers: { chartreuse: { command: "npx", args: ["-y", "chartreuse@0.1.6", "mcp"] } } }, null, 2) + "\n",
};
// docs/ is private (launch plans, listings) except these reference pages: the app imports some (src/pages/Design.tsx) and
// the README links docs/metrics.md, so the public build fails without them.
export const PUBLIC_DOCS = ["addons.md", "design-language.md", "feed-vetting.md", "look-format.md", "metrics.md", "mobile.md",
  "steps.md", "theme-format.md", "ui-vs-theme.md"].map((f) => `docs/${f}`);
export const skip = (f) => !PUBLIC_DOCS.includes(f) && /^(docs\/|content\/|context\/|qa\/pages)/.test(f);

function main() {
  const out = resolve(process.argv[2] || "../chartreuse-oss");
  if (existsSync(out) && readdirSync(out).some((f) => f !== ".git")) { console.error(`${out} is not empty; give an empty folder or a fresh clone of the public repo.`); process.exit(1); }
  let n = 0;
  for (const f of execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n").filter(Boolean)) {
    if (skip(f)) continue; mkdirSync(dirname(join(out, f)), { recursive: true });
    if (f in PUBLIC_OVERRIDES) writeFileSync(join(out, f), PUBLIC_OVERRIDES[f]); else copyFileSync(f, join(out, f)); n++;
  }
  console.log(`exported ${n} files to ${out}; left out docs/ (but its public reference pages), content/ and context/. Next: cd ${out} && npm i && npm run catalog && npm test`);
}
if (import.meta.url === `file://${process.argv[1]}`) main();
