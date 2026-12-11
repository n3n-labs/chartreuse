// Every sentence of Dickens's "A Christmas Carol" (Project Gutenberg #46), scored with the AFINN-165 sentiment lexicon:
// a sentence's score is the sum of its words' scores (-5 very negative to +5 very positive; words not in the lexicon count 0).
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://gutenberg.pglaf.org/cache/epub/46/pg46.txt")).text();
const lex = new Map((await (await fetch("https://raw.githubusercontent.com/fnielsen/afinn/master/afinn/data/AFINN-en-165.txt")).text()).trim().split("\n").map((l) => { const [w, s] = l.split("\t"); return [w, +s]; }));
let body = raw.slice(raw.indexOf("*** START OF"), raw.indexOf("*** END OF")); body = body.slice(body.indexOf("\n") + 1);
// the five staves, from their capitalised headings ("STAVE I:  MARLEY'S GHOST")
const heads = ["STAVE I:", "STAVE II:", "STAVE III:", "STAVE IV:", "STAVE V:"].map((h) => body.indexOf(h));
const titles = [];
const sentences = [];
heads.forEach((start, s) => { const end = s < 4 ? heads[s + 1] : body.length; const chunk = body.slice(start, end).replace(/\r/g, "");
  const lines = chunk.split("\n"); titles.push(lines[0].replace(/^STAVE [IV]+:\s*/, "").trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace("Of The", "of the").replace("Of It", "of It"));
  const text = lines.slice(1).join("\n").replace(/\[Illustration[^\]]*\]/g, " ").replace(/_/g, "").replace(/\s+/g, " ").trim();
  for (const m of text.match(/[^.!?]+[.!?]+["’”']*/g) || []) { const t = m.trim(); const words = t.toLowerCase().match(/[a-z']+/g) || []; if (words.length < 3) continue;
    let sc = 0; for (const w of words) sc += lex.get(w.replace(/^'|'$/g, "")) || 0;
    sentences.push({ stave: s, score: sc, words: words.length, text: t.length > 64 ? t.slice(0, 62).replace(/\s+\S*$/, "") + "…" : t }); } });
// compact rows: [stave, score, words, opening of the sentence]
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ title: "A Christmas Carol", author: "Charles Dickens", year: 1843, staves: titles, columns: ["stave", "score", "words", "text"], sentences: sentences.map((x) => [x.stave, x.score, x.words, x.text]) }));
const by = [0, 1, 2, 3, 4].map((s) => { const xs = sentences.filter((x) => x.stave === s); return [xs.length, (xs.reduce((a, b) => a + b.score, 0) / xs.length).toFixed(2), (xs.filter((x) => x.score < 0).length / xs.length).toFixed(2)]; });
console.log(sentences.length, titles, by);
