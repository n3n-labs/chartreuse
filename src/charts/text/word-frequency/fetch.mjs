// Project Gutenberg #84, Frankenstein (1818 text): the most used words once common function words are removed.
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://aleph.pglaf.org/8/84/84-0.txt")).text(); // Project Gutenberg mirror of www.gutenberg.org/ebooks/84
const body = raw.slice(raw.indexOf("Letter 1", raw.indexOf("Chapter 24")), raw.indexOf("*** END OF THE PROJECT GUTENBERG"));
const stop = new Set(("a about above after again against all am an and any are as at be because been before being below between both but by could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up upon very was we were what when where which while who whom why will with would you your yours yourself yourselves "
  + "one yet might may shall must thus even every still also us ever let many much never thou thee thy thine said can towards soon").split(" "));
const words = body.toLowerCase().replace(/’/g, "'").match(/[a-zæ][a-zæ']*/g).map((w) => w.replace(/'s$/, "").replace(/'$/, ""));
const counts = new Map(); for (const w of words) if (!stop.has(w) && w.length > 1) counts.set(w, (counts.get(w) || 0) + 1);
const rows = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([word, count]) => ({ word, count }));
// what the creator calls his creation
const names = ["monster", "creature", "fiend", "dæmon", "wretch"].map((word) => ({ word, count: counts.get(word) || 0 }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify({ totalWords: words.length, rows, names }, null, 1));
console.log(names);
console.log(words.length, rows);
