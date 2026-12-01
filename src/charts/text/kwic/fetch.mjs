// Every use of five words for Victor's creation in Mary Shelley's "Frankenstein" (1818 text, Project Gutenberg #84), with the words around each.
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://gutenberg.pglaf.org/cache/epub/84/pg84.txt")).text();
let body = raw.slice(raw.indexOf("*** START OF"), raw.indexOf("*** END OF")); body = body.slice(body.indexOf("\n") + 1);
body = body.slice(body.lastIndexOf("Letter 1")).replace(/\r/g, "").replace(/_/g, "");
// chapter (or letter) boundaries, so each line can say where it is
const marks = [...body.matchAll(/^(Letter \d+|Chapter \d+)\s*$/gm)].map((m) => ({ at: m.index, name: m[1] }));
const text = body.replace(/\s+/g, " ");
// map positions in the flattened text back to chapters by counting characters
const flatAt = []; { let i = 0, j = 0; const n = body.length; const map = new Int32Array(n + 1); let prevSpace = false;
  for (i = 0; i < n; i++) { const sp = /\s/.test(body[i]); if (sp && prevSpace) { map[i] = j; continue; } map[i] = j; j++; prevSpace = sp; } marks.forEach((m) => flatAt.push({ at: map[m.at], name: m.name })); }
const where = (p) => { let name = flatAt[0].name; for (const m of flatAt) if (m.at <= p) name = m.name; return name; };
const WORDS = ["creature", "monster", "fiend", "dæmon", "wretch"], out = {};
for (const w of WORDS) { out[w] = [];
  for (const m of text.matchAll(new RegExp(`\\b(${w}s?)\\b`, "gi"))) { const p = m.index, L = text.slice(Math.max(0, p - 60), p), R = text.slice(p + m[0].length, p + m[0].length + 60);
    out[w].push({ at: where(p), pos: +(p / text.length).toFixed(4), left: L.replace(/^\S*\s/, ""), word: m[0], right: R.replace(/\s\S*$/, "") }); } }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ title: "Frankenstein; or, The Modern Prometheus", author: "Mary Wollstonecraft Shelley", year: 1818, words: WORDS, hits: out }));
console.log(WORDS.map((w) => `${w} ${out[w].length}`).join(", "), out.monster.slice(0, 2));
