import { writeFileSync } from "node:fs";
// Mammal Diversity Database (American Society of Mammalogists), CC BY 4.0.
const text = await (await fetch("https://raw.githubusercontent.com/mammaldiversity/mammaldiversity.github.io/master/assets/data/mdd.csv")).text();
const parse = (t) => { const rows = []; let row = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === "\"") { if (t[i + 1] === "\"") { c += ch; i++; } else q = false; } else c += ch; } else if (ch === "\"") q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else if (ch !== "\r") c += ch; } if (c || row.length) { row.push(c); rows.push(row); } return rows; };
const [h, ...rs] = parse(text); const ix = Object.fromEntries(h.map((k, i) => [k, i]));
const living = rs.filter((r) => r.length > 10 && r[ix.extinct] === "0").map((r) => ({ order: r[ix.order], family: r[ix.family], genus: r[ix.genus], common: r[ix.mainCommonName], suborder: r[ix.suborder] }));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const title = (s) => s[0] + s.slice(1).toLowerCase();
// Carnivora: family > genus, the number of living species in each genus, and one example common name.
const c = living.filter((r) => r.order.toUpperCase() === "CARNIVORA");
const fams = {}, sub = {}; for (const r of c) { sub[title(r.family)] = title(r.suborder); const f = (fams[title(r.family)] ||= {}); (f[r.genus] ||= { name: r.genus, value: 0, example: r.common }).value++; }
const d = { name: "Carnivora", children: Object.entries(fams).map(([name, g]) => ({ name, suborder: sub[name], children: Object.values(g).sort((a, b) => b.value - a.value) })).sort((a, b) => b.children.length - a.children.length) };
out(d); console.log(c.length, d.children.map((f) => f.name + ":" + f.children.length).join(" "));
