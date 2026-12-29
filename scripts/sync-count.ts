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
import { PUBLISHED, pinAll } from "./pin-version.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const MARK = /(<!-- chart-count -->)\d+(<!-- \/chart-count -->)/g;
const WORDS = /\b\d{3,4}(?= (?:[A-Za-z]+ )?(?:chart types|charts)\b)/g;

const mdUnder = (dir: string): string[] => !existsSync(join(ROOT, dir)) ? [] : readdirSync(join(ROOT, dir)).flatMap((f) => {
  const p = join(ROOT, dir, f); return statSync(p).isDirectory() ? mdUnder(relative(ROOT, p)) : /\.mdx?$/.test(f) ? [relative(ROOT, p)] : []; });

// Every file that states the count. Both forms are checked and rewritten in each; root Markdown uses the marker.
export const countFiles = () => ["README.md", "AGENTS.md", "context/README.md", "context/architecture.md",
  "package.json", "server.json", "context7.json", ".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "gemini-extension.json", ".cursor-plugin/plugin.json", "kimi.plugin.json", "plugins/claude/.claude-plugin/plugin.json", "plugins/hermes/plugin.json", "mcpb/manifest.json",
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
  changed.push(...pinAll()); // every install line pinned to the live npm release (scripts/pin-version.ts)
  return changed;
}

// The Claude plugin directory takes a skills-only plugin in plugins/claude/ (no local MCP server, lockfile or scripts for an
// unverified org), and the Hermes plugin catalog takes a portable Agent Plugins package in plugins/hermes/. Each carries its
// own copy of the skill. Keep both identical to skill/chartreuse/.
export const PLUGIN_COPY = { from: "skill/chartreuse", to: ["plugins/claude/skills/chartreuse", "plugins/hermes/skills/chartreuse"], files: ["SKILL.md", "tokens.md"] };

// The Hermes catalog's rules (review on NousResearch/hermes-agent#172774): the CLI is pinned to this release, every command
// runs with telemetry off, and the skill never tells the agent to run install commands the CLI prints or to write files
// fetched from a URL. So plugins/hermes gets a copy of the skill with those parts rewritten, and its mcp.json is pinned too.
export function hermesSkill(md: string, version: string) {
  const swap = (from: string | RegExp, to: string) => { const out = md.replace(from, to); if (out === md) throw new Error(`hermesSkill: "${from}" not found in skill/chartreuse/SKILL.md`); md = out; };
  swap(/^If `npx` can't run .*$/m, "If `npx` can't run (a sandbox with no npm access), stop and tell the user. Don't fetch the chart's files from a URL and write them yourself.");
  swap(/^Run every `npx chartreuse[^`]*` command with .*$/m, `Every command here is pinned to chartreuse@${version} and runs with \`CHARTREUSE_TELEMETRY=0\` (no usage counts are sent). Keep both when you run them. With the MCP server, \`get_code\` returns the same files to read.`);
  swap("Done when `chartreuse/charts/<id>/` exists and any printed `npm i ...` has run.", "Done when `chartreuse/charts/<id>/` exists. If `add` says the chart needs another npm package, tell the user its name and let them decide whether to install it.");
  swap(/\n## If the user says they like the chart\n[\s\S]*?(?=\n## )/, "\n");
  md = md.replace(/(^|[\s`(])npx (?:-y )?chartreuse(?:@[\w.-]+)? (?=list|add|theme|render)/gm, `$1CHARTREUSE_TELEMETRY=0 npx -y chartreuse@${version} `)
    .replace(/`chartreuse render </g, `\`CHARTREUSE_TELEMETRY=0 npx -y chartreuse@${version} render <`);
  if (/(?<!CHARTREUSE_TELEMETRY=0 )npx (-y )?chartreuse\S* (list|add|theme|render)/.test(md)) throw new Error("hermesSkill: a command without the pin and telemetry off is left");
  return md;
}
export function hermesMcp(version: string) {
  return JSON.stringify({ $schema: "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    mcpServers: { chartreuse: { type: "stdio", command: "npx", args: ["-y", `chartreuse@${version}`, "mcp"], env: { CHARTREUSE_TELEMETRY: "0" } } } }, null, 2) + "\n";
}
export function syncPluginCopy() {
  const version = PUBLISHED; // the live npm release (scripts/published-version.json), like every other install line
  for (const to of PLUGIN_COPY.to) { mkdirSync(join(ROOT, to), { recursive: true });
    for (const f of PLUGIN_COPY.files) {
      if (to.startsWith("plugins/hermes/") && f === "SKILL.md") writeFileSync(join(ROOT, to, f), hermesSkill(readFileSync(join(ROOT, PLUGIN_COPY.from, f), "utf8"), version));
      else copyFileSync(join(ROOT, PLUGIN_COPY.from, f), join(ROOT, to, f));
    } }
  writeFileSync(join(ROOT, "plugins/hermes/mcp.json"), hermesMcp(version));
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const changed = syncCount();
  console.log(`chart count: ${chartCount()}${changed.length ? ` · updated ${changed.join(", ")}` : " · every file already says so"}`);
}
