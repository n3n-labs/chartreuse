// Every sentence of Book the First ("Recalled to Life", chapters I–VI) of Dickens's "A Tale of Two Cities" (1859), Project Gutenberg #98, with its length in words.
// Sentences end at . ! or ? (followed by a closing quote if any); "Mr." and "Mrs." are not treated as ends.
import { writeFileSync } from "node:fs";
const raw = (await (await fetch("https://gutenberg.pglaf.org/cache/epub/98/pg98.txt")).text()).replace(/\r/g, "");
const a = raw.indexOf("CHAPTER I.\nThe Period\n"), b = raw.indexOf("Book the Second--the Golden Thread\n", a); // the contents list repeats these headings, so start at chapter I itself
const book = raw.slice(a, b), heads = [...book.matchAll(/^CHAPTER ([IVX]+)\.\n(.+)\n/gm)];
const chapters = [], sentences = [];
heads.forEach((h, c) => { chapters.push(h[2].trim()); const end = c + 1 < heads.length ? heads[c + 1].index : book.length;
  const text = book.slice(h.index + h[0].length, end).replace(/_/g, "").replace(/\s+/g, " ").replace(/\b(Mr|Mrs|Dr|St)\. /g, "$1․ ").trim();
  for (const m of text.match(/[^.!?]+(?:[.!?]+["’”']*|$)/g) || []) { const t = m.trim().replace(/․/g, "."); const words = t.match(/[A-Za-z0-9’'-]+/g) || []; if (!words.length) continue;
    sentences.push([c, words.length, t.length > 70 ? t.slice(0, 68).replace(/\s+\S*$/, "") + "…" : t]); } });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ title: "A Tale of Two Cities", part: "Book the First: Recalled to Life", author: "Charles Dickens", year: 1859, chapters, columns: ["chapter", "words", "text"], sentences }));
const L = sentences.map((s) => s[1]).sort((x, y) => x - y);
console.log(chapters, sentences.length, "first", sentences[0][1], "median", L[Math.floor(L.length / 2)], "max", L.at(-1), sentences.filter((s) => s[1] >= 100).map((s) => s[1] + " " + s[2]));
