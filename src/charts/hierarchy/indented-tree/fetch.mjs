import { writeFileSync } from "node:fs";
// Mammal Diversity Database (American Society of Mammalogists), CC BY 4.0.
const text = await (await fetch("https://raw.githubusercontent.com/mammaldiversity/mammaldiversity.github.io/master/assets/data/mdd.csv")).text();
const parse = (t) => { const rows = []; let row = [], c = "", q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === "\"") { if (t[i + 1] === "\"") { c += ch; i++; } else q = false; } else c += ch; } else if (ch === "\"") q = true; else if (ch === ",") { row.push(c); c = ""; } else if (ch === "\n") { row.push(c); rows.push(row); row = []; c = ""; } else if (ch !== "\r") c += ch; } if (c || row.length) { row.push(c); rows.push(row); } return rows; };
const [h, ...rs] = parse(text); const ix = Object.fromEntries(h.map((k, i) => [k, i]));
const living = rs.filter((r) => r.length > 10 && r[ix.extinct] === "0").map((r) => ({ order: r[ix.order], family: r[ix.family], genus: r[ix.genus], common: r[ix.mainCommonName] }));
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d));
const title = (s) => s[0] + s.slice(1).toLowerCase();
// Living mammal species: order > family, counted.
const t = {}; for (const r of living) { const o = (t[title(r.order)] ||= {}); o[title(r.family)] = (o[title(r.family)] || 0) + 1; }
const d = { name: "Mammals", children: Object.entries(t).map(([name, f]) => ({ name, children: Object.entries(f).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value) })).sort((a, b) => b.children.reduce((s, x) => s + x.value, 0) - a.children.reduce((s, x) => s + x.value, 0)) };
out(d); console.log(living.length, d.children.map((o) => o.name + ":" + o.children.reduce((s, x) => s + x.value, 0)).join(" "));
