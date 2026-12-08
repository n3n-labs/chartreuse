// Where the MCP server reads the catalogue: this repo's public/ when it exists (after `npm run catalog`), otherwise the site
// at CHARTREUSE_URL (the installed npm package ships no catalogue). Remote reads are cached for the life of the process.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { siteFrom } from "../cli/site.mjs";

export const SITE = siteFrom(process.env.CHARTREUSE_URL); // the public site unless CHARTREUSE_URL says otherwise (cli/site.mjs)
// mcp/source.ts in the repo, or dist-node/mcp.mjs in the package: public/ is one level up either way
const PUB = join(fileURLToPath(new URL("..", import.meta.url)), "public");
const LOCAL = existsSync(join(PUB, "catalog.json"));
const cache = new Map<string, Promise<string | null>>();

// One file under public/ (or the site), as text; null when it doesn't exist.
function read(path: string): Promise<string | null> {
  if (LOCAL) { const f = join(PUB, path); return Promise.resolve(existsSync(f) ? readFileSync(f, "utf8") : null); }
  if (!cache.has(path)) cache.set(path, fetch(`${SITE}/${path}`).then(async (r) => {
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`${r.status} from ${SITE}/${path}`);
    const body = await r.text();
    return /^\s*<!doctype html/i.test(body) ? null : body; // a single-page-app fallback answered: the file isn't there
  }).catch((e) => { cache.delete(path); throw new Error(`Could not reach Chartreuse at ${SITE} (${(e as Error).message}). Set CHARTREUSE_URL to the site.`); }));
  return cache.get(path)!;
}
const json = async (path: string) => { const t = await read(path); return t == null ? null : JSON.parse(t); };
const safe = (id: string) => /^[a-z0-9-]+$/.test(id);

export const catalog = async () => { const c = await json("catalog.json"); if (!c) throw new Error(`No catalog.json at ${LOCAL ? PUB : SITE}`); return c; };
export const manifest = async (id: string) => (safe(id) ? json(`charts/${id}.json`) : null);
export const chartMarkdown = async (id: string) => (safe(id) ? read(`charts/${id}.md`) : null);
export const exampleData = async (id: string) => (safe(id) ? read(`charts/${id}.data.json`) : null);
export const registryItem = async (id: string) => (safe(id) ? (await read(`r/${id}.json`)) ?? `No registry item for "${id}" at ${LOCAL ? PUB : SITE}/r/ (run \`npm run registry\`).` : `No chart "${id}".`);
