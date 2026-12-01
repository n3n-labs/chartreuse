// The Flare ActionScript visualisation toolkit: its class hierarchy and which classes import which, from vega-datasets.
import { writeFileSync } from "node:fs";
const base = "https://cdn.jsdelivr.net/npm/vega-datasets@2.8.0/data/";
const tree = await (await fetch(base + "flare.json")).json(), deps = await (await fetch(base + "flare-dependencies.json")).json();
const byId = new Map(tree.map((n) => [n.id, n]));
const path = (n) => { const p = []; while (n) { p.unshift(n.name); n = byId.get(n.parent); } return p; };
const isLeaf = new Set(tree.map((n) => n.id)); tree.forEach((n) => n.parent && isLeaf.delete(n.parent));
const leaves = tree.filter((n) => isLeaf.has(n.id)).map((n) => ({ id: n.id, path: path(n).slice(1) })).sort((a, b) => a.path.join(".").localeCompare(b.path.join(".")));
const idx = new Map(leaves.map((l, i) => [l.id, i]));
const links = deps.filter((d) => idx.has(d.source) && idx.has(d.target)).map((d) => [idx.get(d.target), idx.get(d.source)]); // [importer, imported]: in vega-datasets the target imports the source
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ root: "flare", classes: leaves.map((l) => l.path.join(".")), imports: links }));
const inc = new Map(); links.forEach(([, t]) => inc.set(t, (inc.get(t) || 0) + 1));
const top = [...inc].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([i, n]) => `${leaves[i].path.join(".")} ${n}`);
const pk = new Map(); leaves.forEach((l) => pk.set(l.path[0], (pk.get(l.path[0]) || 0) + 1));
console.log(leaves.length, links.length, top, [...pk]);
