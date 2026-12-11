// Two manuscripts of Lincoln's Gettysburg Address, transcribed on Wikisource: the Nicolay draft (thought to be the earliest)
// and the Bliss copy (the only one he signed, and the text most often quoted). Public domain.
import { writeFileSync } from "node:fs";
const get = async (title) => { const j = await (await fetch(`https://en.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=text&format=json&formatversion=2`)).json();
  const t = j.parse.text.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&#8203;|&#32;/g, " ").replace(/&#160;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
  const a = t.indexOf("Four score"), b = t.indexOf("from the earth.") + "from the earth.".length; return t.slice(a, b).trim(); };
const nicolay = await get("Gettysburg Address (Nicolay draft)"), bliss = await get("Gettysburg Address (Bliss copy)");
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ before: { name: "Nicolay draft", note: "thought to be the earliest copy, 1863", text: nicolay }, after: { name: "Bliss copy", note: "the only copy Lincoln signed, written in 1864", text: bliss } }, null, 1));
console.log(nicolay.split(" ").length, bliss.split(" ").length);
