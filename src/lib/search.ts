import type { ChartMeta, FamilyId } from "./types";

// Natural-language search that runs in the page: words and phrases map to data types, then every chart is scored on its
// name, summary, use-when lines, tags and fields. (A Jev re-rank can sit on top later; this is the instant first pass.)
const CUES: [RegExp, FamilyId, string][] = [
  [/\b(over time|trend|weekly|daily|monthly|yearly|years?|history|growth|timeline|since|season|cycle|before and after|change)\b/i, "time", "it changes over time"],
  [/\b(share|percent|%|proportion|breakdown|split|makes? up|composition|out of|one in|parts?)\b/i, "parts", "it's parts of a whole"],
  [/\b(compare|vs\.?|versus|bigger|ranking|rank|top|best|worst|which|difference|gap|before and after)\b/i, "compare", "it compares values"],
  [/\b(correlat\w*|relationship|against|overlap|together|scatter|depends|link between|two measures|bold\w* .* (outcome|turned out|result))/i, "relationships", "it relates two measures"],
  [/\b(distribution|spread|range|uncertain|odds|chance|risk|forecast|probability|variance|outlier)\b/i, "spread", "it's about spread or odds"],
  [/\b(flow|funnel|pipeline|from .* to|migrat|journey|network|connect|transfer|stages?)\b/i, "flow", "things flow between states"],
  [/\b(nested|hierarch|tree|categories within|sub-?categor|org chart|folders?)\b/i, "hierarchy", "it's nested"],
  [/\b(map|countr|state|region|city|cities|world|geograph|place|where)\b/i, "maps", "it's about places"],
  [/\b(fantasy|island|kingdom|imagin|metro|subway|garden|forest|constellation|city skyline|game board|weather)\b/i, "imagined", "you want an imagined world"],
  [/\b(scale|size|magnitude|huge|tiny|million|billion|trillion|how many fit|tokens?)\b/i, "scale", "it's about size"],
  [/\b(words?|text|quotes?|language|sentence|keywords?|speech|diff)\b/i, "text", "it's about words"],
  [/\b(physics|fun|playful|bounce|drop|pile|balls?|game|toy)\b/i, "play", "you want it playful"],
  [/\b(story|reveal|guess|step|scroll|explain|walk through|narrat)\b/i, "story", "you want to tell it as a story"],
  [/\b(art|generative|pattern|texture|quilt|beautiful|abstract)\b/i, "generative", "you want data art"],
];
const STOP = new Set("a an the of to and or in on for with my our i we have show want how what is are it this that data chart charts graph about".split(" "));

export type Hit = { meta: ChartMeta; score: number; why: string };
export function search(q: string, all: ChartMeta[]): Hit[] {
  const query = q.trim().toLowerCase(); if (!query) return [];
  const fams = CUES.filter(([re]) => re.test(query)).map(([, f, why]) => ({ f, why }));
  const words = query.split(/[^a-z0-9%]+/).filter((w) => w.length > 1 && !STOP.has(w));
  return all.map((m) => {
    const hay = { name: m.name.toLowerCase(), sum: (m.summary + " " + m.useWhen.join(" ")).toLowerCase(), tags: m.tags.join(" ").toLowerCase(), fields: m.fields.map((f) => f.type + " " + f.name).join(" ").toLowerCase() };
    // the data type a query asks for outweighs stray word matches (a topic word like "Kurzweil" says nothing about the form)
    const nameWords = new Set(hay.name.split(/[^a-z0-9%]+/));
    let s = 0; for (const w of words) { if (nameWords.has(w) || (w.length > 4 && hay.name.includes(w))) s += 6; if (hay.tags.includes(w)) s += 2; if (hay.sum.includes(w)) s += 1; if (hay.fields.includes(w)) s += 1; }
    const fam = fams.find((x) => x.f === m.family); if (fam) s += 10 - fams.indexOf(fam);
    if (hay.name === query) s += 20;
    return { meta: m, score: s, why: fam ? `Because ${fam.why}` : words.length ? `Matches "${words.slice(0, 3).join(", ")}"` : "" };
  }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score || (a.meta.kind === "niche" ? -1 : 1));
}
