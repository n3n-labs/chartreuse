// How the 30 modules of D3 7.9.0 depend on each other: each module's package.json "dependencies", as installed from npm.
import { readFileSync, writeFileSync } from "node:fs";
const nm = new URL("../../../../node_modules/", import.meta.url);
const pkg = (name) => JSON.parse(readFileSync(new URL(`${name}/package.json`, nm)));
const d3 = pkg("d3"), mods = Object.keys(d3.dependencies);
const nodes = mods.map((m) => { const p = pkg(m); return { id: m, version: p.version, deps: Object.keys(p.dependencies || {}).filter((x) => mods.includes(x)) }; });
const links = nodes.flatMap((n) => n.deps.map((t) => [n.id, t]));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ package: "d3", version: d3.version, modules: nodes.map(({ id, version }) => ({ id, version })), links }, null, 1));
console.log(d3.version, nodes.length, links.length);
