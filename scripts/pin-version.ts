// Pin every "run Chartreuse" instruction to the npm release that is live, so nobody runs an unpinned `npx chartreuse`
// (security reviews: Everything Antigravity scored "an unpinned runtime"; the Hermes catalog asked for it too).
// The version comes from scripts/published-version.json, which changes only after `npm publish` succeeds (so the site
// never points at a version npm doesn't have yet). `npm run catalog` runs this; tests/pin-version.test.ts checks it.
//   npx chartreuse add x          -> npx chartreuse@V add x       (also npx -y chartreuse ...)
//   ["-y", "chartreuse", "mcp"]   -> ["-y", "chartreuse@V", "mcp"] (MCP configs; also URL-encoded one-click links)
//   chartreuse@latest             -> chartreuse@V
//   lmstudio://add_mcp?name=chartreuse&config=<base64>  -> config rebuilt for chartreuse@V (LM Studio's one-click link)
//   cdn.jsdelivr.net/npm/chartreuse/...  -> .../chartreuse@V/... (also unpkg.com, esm.sh)
// Left alone: `npx chartreuse --version` (it asks which version you have), the CLI's own messages (cli/: they come from
// the version already running), the changelog, tests, and internal notes (context/, content/, qa/).
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
export const PUBLISHED: string = JSON.parse(readFileSync(join(ROOT, "scripts/published-version.json"), "utf8")).version;

const TEXT = /\.(md|mdx|json|ts|tsx|mts|mjs|js|cjs|yml|yaml|html|txt|py|toml)$|(^|\/)Dockerfile$/;
const SKIP = /^(CHANGELOG\.md|package-lock\.json|tests\/|context\/|content\/|qa\/|cli\/|scripts\/pin-version\.ts|scripts\/sync-count\.ts|scripts\/published-version\.json)|node_modules\//;
export const pinFiles = (): string[] => execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && TEXT.test(f) && !SKIP.test(f));

const V = String.raw`\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?`;
const NPX = new RegExp(String.raw`(?:(?<=\\n)|(?<![\w-]))npx (-y )?chartreuse(?:@(?:${V}|latest))?(?=[\s"'\`)\],;\\]|$)(?! (?:--version|-v)\b)`, "g");
const ARGS = new RegExp(String.raw`(["'])-y\1(\s*,\s*)\1chartreuse(?:@(?:${V}|latest))?\1`, "g");
const ENC = new RegExp(String.raw`%22-y%22%2C%22chartreuse(?:%40(?:${V}|latest))?%22`, "g");
const LATEST = /\bchartreuse@latest\b/g;
const LMSTUDIO = /(lmstudio:\/\/add_mcp\?name=chartreuse&(?:amp;)?config=)[A-Za-z0-9+/=%]+/g;
/** LM Studio's one-click link carries the MCP entry as base64 JSON (lmstudio.ai/docs/app/mcp/deeplink). */
export const lmstudioConfig = (v = PUBLISHED) => encodeURIComponent(Buffer.from(JSON.stringify({ command: "npx", args: ["-y", `chartreuse@${v}`, "mcp"] })).toString("base64"));
const CDN = new RegExp(String.raw`((?:cdn\.jsdelivr\.net/npm|unpkg\.com|esm\.sh)/)chartreuse(?:@(?:${V}|latest))?(?=[/"'\x60])`, "g");

export function pin(text: string, v = PUBLISHED) {
  return text.replace(NPX, (_m, y = "") => `npx ${y}chartreuse@${v}`)
    .replace(ARGS, (_m, q, sep) => `${q}-y${q}${sep}${q}chartreuse@${v}${q}`)
    .replace(ENC, `%22-y%22%2C%22chartreuse%40${v}%22`)
    .replace(LATEST, `chartreuse@${v}`)
    .replace(LMSTUDIO, (_m, head) => head + lmstudioConfig(v))
    .replace(CDN, `$1chartreuse@${v}`);
}
/** Anything still unpinned (or pinned to another version) in a text. */
export function unpinned(text: string, v = PUBLISHED) { return text === pin(text, v) ? [] : [...new Set(text.split("\n").filter((l) => l !== pin(l, v)))]; }

export function pinAll(v = PUBLISHED) {
  const changed: string[] = [];
  for (const f of pinFiles()) { const p = join(ROOT, f), t = readFileSync(p, "utf8"), out = pin(t, v); if (out !== t) { writeFileSync(p, out); changed.push(f); } }
  return changed;
}
if (import.meta.url === `file://${process.argv[1]}`) { const c = pinAll(); console.log(`pinned to chartreuse@${PUBLISHED}${c.length ? `: ${c.length} files updated` : ": every file already is"}`); }
