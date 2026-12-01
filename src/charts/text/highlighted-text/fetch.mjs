// The Bliss copy of Lincoln's Gettysburg Address (Wikisource, public domain), with five groups of words to highlight.
// The groups are word lists chosen for this example; the counts come from the text.
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://en.wikisource.org/w/api.php?action=parse&page=Gettysburg%20Address%20(Bliss%20copy)&prop=text&format=json&formatversion=2")).json();
const t = j.parse.text.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/&#8203;|&#32;/g, " ").replace(/&#160;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ");
const text = t.slice(t.indexOf("Four score"), t.indexOf("from the earth.") + "from the earth.".length).trim();
const categories = [
  { name: "We, us, our", words: ["we", "us", "our"], note: "the speaker and the listeners together" },
  { name: "Here", words: ["here"], note: "the battlefield, this place" },
  { name: "Dedication", words: ["dedicate", "dedicated", "consecrate", "consecrated", "hallow", "devotion"], note: "making something sacred, or giving yourself to it" },
  { name: "Life and death", words: ["dead", "died", "living", "lives", "live", "birth", "perish"], note: "the living, the dead, and a nation born again" },
  { name: "Nation", words: ["nation"], note: "the country itself" },
];
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ title: "Gettysburg Address (Bliss copy)", author: "Abraham Lincoln", year: 1863, text, categories }, null, 1));
const words = text.toLowerCase().match(/[a-z]+/g); console.log(words.length, categories.map((c) => `${c.name} ${words.filter((w) => c.words.includes(w)).length}`).join(", "));
