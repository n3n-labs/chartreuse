// Writes the real chart count (scripts/chart-count.ts) into the files that must stay static: package.json and the other
// listing files, the agent skill's description, the docs' Markdown, and the README and other root Markdown.
// `npm run catalog` runs it; tests/chart-count.test.ts fails when any of these files disagrees with the real count.
//   Markdown bodies at the root:  <!-- chart-count -->N<!-- /chart-count --> (invisible when rendered)
//   JSON, frontmatter, docs:      "N chart types", "N animated chart types", "N charts", "N Chartreuse charts"
// Never type the count in these files: run `npm run catalog` and it updates everywhere.
import { copyFileSync, mkdirSync } from "node:fs";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { chartCount } from "./chart-count.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const MARK = /(<!-- chart-count -->)\d+(<!-- \/chart-count -->)/g;
const WORDS = /\b\d{3,4}(?= (?:[A-Za-z]+ )?(?:chart types|charts)\b)/g;

const mdUnder = (dir: string): string[] => !existsSync(join(ROOT, dir)) ? [] : readdirSync(join(ROOT, dir)).flatMap((f) => {
  const p = join(ROOT, dir, f); return statSync(p).isDirectory() ? mdUnder(relative(ROOT, p)) : /\.mdx?$/.test(f) ? [relative(ROOT, p)] : []; });

// Every file that states the count. Both forms are checked and rewritten in each; root Markdown uses the marker.
export const countFiles = () => ["README.md", "AGENTS.md", "context/README.md", "context/architecture.md",
  "package.json", "server.json", "context7.json", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "gemini-extension.json", ".cursor-plugin/plugin.json", "plugins/claude/.claude-plugin/plugin.json", "plugins/hermes/plugin.json", "mcpb/manifest.json",
  "skill/chartreuse/SKILL.md", ...mdUnder("site-docs/src/content/docs")].filter((f) => existsSync(join(ROOT, f)));

// Every count a file states
export function countsIn(file: string, text = readFileSync(join(ROOT, file), "utf8")) {
  return [...[...text.matchAll(MARK)].map((m) => m[0].match(/\d+/)![0]), ...(text.match(WORDS) ?? [])].map(Number);
}
// "file: says N" for every count that disagrees with n
export function staleCounts(n = chartCount()): string[] {
  return countFiles().flatMap((f) => countsIn(f).filter((c) => c !== n).map((c) => `${f}: says ${c}, there are ${n}`));
}
export function syncCount(n = chartCount()): string[] {
  const changed: string[] = [];
  for (const f of countFiles()) { const p = join(ROOT, f);
    const text = readFileSync(p, "utf8");
    const next = text.replace(MARK, `$1${n}$2`).replace(WORDS, String(n));
    if (next !== text) { writeFileSync(p, next); changed.push(f); } }
  syncPluginCopy();
  return changed;
}

// The Claude plugin directory takes a skills-only plugin in plugins/claude/ (no local MCP server, lockfile or scripts for an
// unverified org), and the Hermes plugin catalog takes a portable Agent Plugins package in plugins/hermes/. Each carries its
// own copy of the skill. Keep both identical to skill/chartreuse/.
export const PLUGIN_COPY = { from: "skill/chartreuse", to: ["plugins/claude/skills/chartreuse", "plugins/hermes/skills/chartreuse"], files: ["SKILL.md", "tokens.md"] };
export function syncPluginCopy() {
  for (const to of PLUGIN_COPY.to) { mkdirSync(join(ROOT, to), { recursive: true });
    for (const f of PLUGIN_COPY.files) copyFileSync(join(ROOT, PLUGIN_COPY.from, f), join(ROOT, to, f)); }
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const changed = syncCount();
  console.log(`chart count: ${chartCount()}${changed.length ? ` · updated ${changed.join(", ")}` : " · every file already says so"}`);
}
