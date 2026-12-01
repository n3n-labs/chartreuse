// Project Gutenberg: the opening line of twelve of its most downloaded novels, read from each book's text,
// with download counts and author birth years from Gutendex (the Project Gutenberg catalogue API).
import { writeFileSync } from "node:fs";
const books = [[1342, "It is a truth universally"], [84, "You will rejoice to hear"], [2701, "Call me Ishmael"], [11, "Alice was beginning to get"], [1661, "To Sherlock Holmes she is"],
  [43, "Mr. Utterson the lawyer"], [2554, "On an exceptionally hot evening"], [1260, "There was no possibility"], [5200, "One morning, when Gregor Samsa"], [174, "The studio was filled"],
  [98, "It was the best of times"], [64317, "In my younger and more vulnerable"]];
const cat = await (await fetch("https://gutendex.com/books/?ids=" + books.map((b) => b[0]).join(","))).json();
const mirror = (id) => { const s = String(id); return `https://aleph.pglaf.org/${s.length > 1 ? s.slice(0, -1).split("").join("/") + "/" : ""}${s}/${s}`; };
const rows = [];
for (const [id, start] of books) {
  let t = ""; for (const suf of ["-0.txt", ".txt"]) { const r = await fetch(mirror(id) + suf); if (r.ok) { t = await r.text(); break; } }
  t = t.replace(/\r/g, "").replace(/_/g, "").replace(/\s+/g, " ");
  const i = t.indexOf(start); if (i < 0) { console.log("not found", id); continue; }
  const re = /[.?!]["”’]?\s/g; re.lastIndex = i; let m, end = -1; // a sentence ends at . ? ! unless it is "Mr." or an initial like "S."
  while ((m = re.exec(t))) { if (!/\b(Mr|Mrs|Dr|St|[A-Z])\.$/.test(t.slice(m.index - 3, m.index + 1))) { end = m.index + 1; break; } }
  let line = t.slice(i, end).replace(/["”’]$/, "").trim();
  if (line.length > 190) line = line.slice(0, line.lastIndexOf(" ", 185)).replace(/[,;:]$/, "") + " …";
  const b = cat.results.find((x) => x.id === id);
  rows.push({ id, title: b.title.split(/[;:]/)[0].trim(), author: b.authors.map((a) => a.name).join(" & "), authorBorn: b.authors[0].birth_year, downloads: b.download_count, line });
}
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(rows, null, 1));
console.log(rows.map((r) => `${r.downloads} ${r.authorBorn} ${r.title} | ${r.author}\n   ${r.line}`).join("\n"));
