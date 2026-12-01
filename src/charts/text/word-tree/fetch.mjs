// Project Gutenberg #11, Alice's Adventures in Wonderland: what follows the word "I", up to three words within a clause.
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://aleph.pglaf.org/1/11/11-0.txt")).text(); // Project Gutenberg mirror of www.gutenberg.org/ebooks/11
const body = raw.slice(raw.indexOf("CHAPTER I.", raw.indexOf("CHAPTER XII") + 10), raw.indexOf("*** END OF THE PROJECT GUTENBERG"));
const words = body.replace(/\r/g, "").replace(/[“”"‘_]/g, " ").replace(/’/g, "'").split(/\s+/).filter(Boolean);
const counts = new Map(); let total = 0;
for (let i = 0; i < words.length - 1; i++) {
  if (words[i] !== "I") continue; total++;
  const next = [];
  for (let k = i + 1; k < Math.min(i + 4, words.length); k++) { const w = words[k]; const c = w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, ""); if (c) next.push(c); if (/[.,;:!?)\-]$/.test(w)) break; }
  if (!next.length) continue; const key = next.join(" "); counts.set(key, (counts.get(key) || 0) + 1);
}
const first = new Map(); for (const [p, c] of counts) { const f = p.split(" ")[0]; first.set(f, (first.get(f) || 0) + c); }
const top = new Set([...first].sort((a, b) => b[1] - a[1]).slice(0, 12).map((d) => d[0]));
const rows = [...counts].filter(([p]) => top.has(p.split(" ")[0])).map(([phrase, count]) => ({ phrase, count })).sort((a, b) => b.count - a.count);
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ root: "I", total, rows }, null, 1));
console.log(total, rows.length, [...first].sort((a, b) => b[1] - a[1]).slice(0, 12), rows.slice(0, 15));
