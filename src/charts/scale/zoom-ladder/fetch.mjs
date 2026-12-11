// Lengths from a water molecule to the visible universe. Wikipedia "Orders of magnitude (length)", detailed list, CC BY-SA 4.0.
import { writeFileSync } from "node:fs";
const b = await (await fetch("https://en.wikipedia.org/w/index.php?title=Orders_of_magnitude_(length)&action=raw", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const s = b.slice(b.indexOf("==Detailed list=="), b.indexOf("== 1 quectometre"));
const clean = (x) => x.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/&nbsp;/g, " ").replace(/'''?/g, "").trim();
const rows = s.split(/\n\|-[^\n]*/).map((row) => row.split("\n").filter((l) => l.startsWith("|") && !l.startsWith("|}")).map((l) => clean(l.slice(1)))).filter((c) => c.length >= 2).map((c) => c.slice(-2));
const SI = { ym: -24, zm: -21, am: -18, fm: -15, pm: -12, nm: -9, "μm": -6, mm: -3, m: 0, km: 3, Mm: 6, Gm: 9, Tm: 12, Pm: 15, Em: 18, Zm: 21, Ym: 24, Rm: 27 };
// [text in the description, short label]
const want = [
  ["Average size of the water molecule", "A water molecule"], ["Diameter of the DNA helix", "The DNA helix"], ["human immunodeficiency virus", "A virus (HIV)"],
  ["red blood cell", "A red blood cell"], ["fog, mist, or cloud water droplet", "A cloud droplet"], ["Thiomargarita namibiensis", "A giant bacterium"],
  ["width of an adult human finger", "A finger's width"], ["Diameter of a compact disc", "A CD"], ["longest pine cones", "The longest pine cone"],
  ["Robert Wadlow", "The tallest-known human"], ["longest known blue whale", "A blue whale"], ["Height of the Eiffel Tower", "The Eiffel Tower"],
  ["Height of Mount Everest", "Mount Everest"], ["Length of a marathon", "A marathon"], ["Karman line", "The edge of space"],
  ["Diameter of the Moon", "The Moon"], ["Equatorial diameter of Earth", "Earth"], ["Moon's orbital distance", "Earth to the Moon"],
  ["Diameter of the Sun", "The Sun"], ["1 astronomical unit", "Earth to the Sun"], ["Orbital distance of Saturn", "Sun to Saturn"],
  ["Voyager 1", "Voyager 1's distance"], ["Distance traveled by light in vacuum in one year", "A light-year"], ["nearest star (Proxima Centauri)", "To the nearest star"],
  ["Average thickness of Milky Way", "The Milky Way's thickness"], ["Diameter of galactic disk of Milky Way", "The Milky Way"], ["Distance to Andromeda", "To Andromeda"],
  ["Diameter of Local Group", "The Local Group"], ["Length of the Sloan Great Wall", "The Sloan Great Wall"], ["diameter (comoving distance) of the visible universe", "The visible universe"],
];
const out = want.map(([k, label]) => { const r = rows.find((c) => c[1].includes(k)); if (!r) throw new Error("missing " + k);
  const m = r[0].match(/([\d.]+)\s*(ym|zm|am|fm|pm|nm|μm|mm|m|km|Mm|Gm|Tm|Pm|Em|Zm|Ym|Rm)\b/); if (!m) throw new Error("bad value " + r[0]);
  return { thing: label, metres: +(+m[1] * Math.pow(10, SI[m[2]])).toPrecision(5), asListed: r[0].replace(/\s+/g, " "), description: r[1].slice(0, 140) }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out.map((r) => [r.thing, r.metres, r.asListed]));
