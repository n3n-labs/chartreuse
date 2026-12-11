// Fastest land animals, from Wikipedia "Fastest animals" (CC BY-SA 4.0). Writes data.json.
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://en.wikipedia.org/api/rest_v1/page/html/Fastest_animals", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const txt = (s) => s.replace(/<sup[\s\S]*?<\/sup>/g, "").replace(/<[^>]*>/g, "").replace(/&#160;|&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// tables in page order: fastest organism, invertebrates, fish, amphibians, reptiles, birds, mammals
const tables = [...html.matchAll(/<table class="wikitable[\s\S]*?<\/table>/g)].map((t) => [...t[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => txt(c[1]))));
const group = ["Invertebrates", "Fish", "Amphibians", "Reptiles", "Birds", "Mammals"];
const land = tables.slice(1).flatMap((t, i) => t.slice(1).filter((r) => /Land/.test(r[2])).map((r) => ({ animal: r[0], speed: r[1], group: group[i] })));
// Land runners, one marble each; speeds as the source gives them (low and high of the range).
const want = ["Cheetah", "Pronghorn", "Ostrich", "Domestic Horse", "Greyhound (domestic dog)", "Lion", "Brown bear (Grizzly bear) American black bear", "Perentie"];
const nice = { "Greyhound (domestic dog)": "Greyhound", "Brown bear (Grizzly bear) American black bear": "Grizzly bear", "Domestic Horse": "Horse" };
const out = want.map((w) => land.find((r) => r.animal === w)).map((r) => { const m = r.speed.match(/([\d.]+)(?:–([\d.]+))? km\/h/); return { animal: nice[r.animal] || r.animal, group: r.group, low: +m[1], high: +(m[2] || m[1]) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
