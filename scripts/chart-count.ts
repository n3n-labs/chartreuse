// The chart count: the one place it comes from. Never type the number anywhere.
// A chart is a folder src/charts/<family>/<id>/ with meta.json and index.ts, the same rule src/lib/registry.ts uses in the
// browser (src/lib/count.ts exports CHART_COUNT there). Node-side users: scripts/catalog.ts (llms.txt, catalog.json),
// scripts/sync-count.ts (README, package.json and the other static files), vite.config.ts (index.html) and
// site-docs/astro.config.mjs (the docs' descriptions).
import { readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

export function chartIds(root = ROOT): string[] {
  const ch = join(root, "src/charts"), ids: string[] = [];
  if (!existsSync(ch)) return ids;
  for (const fam of readdirSync(ch)) { const fd = join(ch, fam); if (!statSync(fd).isDirectory()) continue;
    for (const id of readdirSync(fd)) { const d = join(fd, id);
      if (statSync(d).isDirectory() && existsSync(join(d, "meta.json")) && existsSync(join(d, "index.ts"))) ids.push(id); } }
  return ids.sort();
}
export const chartCount = (root = ROOT) => chartIds(root).length;
