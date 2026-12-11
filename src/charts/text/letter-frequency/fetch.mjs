// Letter counts in two novels from Project Gutenberg: "Gadsby" by Ernest Vincent Wright (1939, #47342), written without the letter e,
// and Jane Austen's "Pride and Prejudice" (1813, #1342) as an ordinary English novel to compare against. Body text only, licence boilerplate removed.
import { writeFileSync } from "node:fs";
const body = async (n) => { const raw = await (await fetch(`https://gutenberg.pglaf.org/cache/epub/${n}/pg${n}.txt`)).text(); let b = raw.slice(raw.indexOf("*** START OF"), raw.indexOf("*** END OF")); return b.slice(b.indexOf("\n") + 1); };
const count = (t, from, to) => { const a = t.indexOf(from), b = to ? t.indexOf(to, a) : t.length; if (a < 0 || b < 0) throw new Error(`markers not found: ${from} / ${to}`); const s = t.slice(a, b).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); const c = Object.fromEntries("abcdefghijklmnopqrstuvwxyz".split("").map((l) => [l, 0]));
  let words = 0; for (const ch of s) if (ch in c) c[ch]++; words = (s.match(/[a-z]+/g) || []).length; return { counts: c, letters: Object.values(c).reduce((a, b) => a + b, 0), words }; };
const gadsby = await body(47342), pride = await body(1342);
// Gadsby: from the first line of chapter I to "FINIS", leaving out the introduction (which uses e freely) and the transcriber's notes
const g = count(gadsby, "If Youth, throughout", "FINIS"), p = count(pride, "It is a truth universally", null);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ books: [
  { title: "Gadsby", author: "Ernest Vincent Wright", year: 1939, ebook: 47342, ...g },
  { title: "Pride and Prejudice", author: "Jane Austen", year: 1813, ebook: 1342, ...p } ] }, null, 1));
console.log(g.letters, g.words, g.counts.e, p.letters, p.words, p.counts.e);
