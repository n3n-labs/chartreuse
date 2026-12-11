// The home page's forgiving search: everyday words ("movie sales", "monthly revenue", "population by country") become the
// data words the catalogue search already knows, and a query that still matches nothing gets a few good starting charts
// instead of an empty page. Wraps src/lib/search.ts without changing it.
import { search, type Hit } from "./search";
import type { ChartMeta } from "./types";

// [everyday words, what they mean in data terms]
const SAYS: [RegExp, string][] = [
  [/\b(sales?|revenue|profits?|income|earnings?|prices?|costs?|spend(ing)?|salar(y|ies)|wages?|gdp|money|dollars?|budget|turnover|box office|downloads?|views?|clicks?|likes?|followers?|subscribers?|counts?|totals?|amounts?|numbers?)\b/, "compare values per item"],
  [/\b(movies?|films?|songs?|albums?|books?|games?|products?|teams?|brands?|apps?|companies|company|shops?|stores?|players?|cities|countries|states|items?|categories)\b/, "compare values per item"],
  [/\b(monthly|weekly|daily|hourly|yearly|annual|quarterly|months?|weeks?|days?|years?|trends?|growth|history|timeline|since|over the|per year|per month|time series)\b/, "over time"],
  [/\b(population|people|users?|customers?|visitors?|students?|employees?|staff|voters?|votes?|members?)\b/, "compare values per item"],
  [/\b(by|per|across|in each) (country|countries|city|cities|state|states|region|regions|place|county|location)\b|\b(where|map|geograph\w*|locations?|addresses?)\b/, "values by place on a map"],
  [/\b(scores?|grades?|marks?|ratings?|ages?|heights?|weights?|temperatures?|sizes?|durations?|times?|latenc\w*|distribution|spread|range|outliers?)\b/, "distribution of many values"],
  [/\b(share|split|percent\w*|portion|breakdown|make ?up|composition|mix|proportion|market share|pie)\b/, "what share each group makes up"],
  [/\b(funnel|conversion|sign-?ups?|journey|steps?|stages?|pipeline|flow|migration|transfers?|moves?)\b/, "how people flow through a funnel"],
  [/\b(network|graph|connections?|connected|relationships?|links?|friends?|social|agents?|neurons?|nodes?|edges?|who talks to whom|messages?)\b/, "network of relationships"],
  [/\b(text|reviews?|comments?|tweets?|posts?|words?|feedback|survey answers|transcripts?|speech|lyrics)\b/, "words people use most"],
  [/\b(hierarch\w*|org chart|tree|folders?|nested|parts? of parts?|subcategor\w*)\b/, "groups within groups"],
  [/\b(before|after|then and now|change|changed|vs|versus|compare)\b/, "show before and after for each"],
  [/\b(big|huge|tiny|scale|billion|trillion|million)\b/, "how big is a number"],
];
// A good spread of starting points when nothing fits
const START = ["sorted-bars", "highlight-line", "dumbbell", "bubble-map", "waffle", "bar-race"];

export type Forgiven = { hits: Hit[]; guessed: boolean };
export function forgivingSearch(q: string, all: ChartMeta[], n = 9): Forgiven {
  const query = q.trim().toLowerCase(); if (!query) return { hits: [], guessed: false };
  const direct = search(query, all);
  const extra = [...new Set(SAYS.filter(([re]) => re.test(query)).map(([, s]) => s))];
  // everyday words lead when we understood some: their charts first, then the literal matches
  const read = extra.length ? search(`${query} ${extra.join(" ")}`, all).map((h) => ({ ...h, why: h.why.startsWith("Matches") ? `Because it reads as ${extra[0]}` : h.why })) : [];
  const seen = new Set<string>(), hits: Hit[] = [];
  for (const h of [...read, ...direct]) if (!seen.has(h.meta.id)) { seen.add(h.meta.id); hits.push(h); }
  if (hits.length) return { hits: hits.slice(0, n), guessed: false };
  const by = new Map(all.map((m) => [m.id, m]));
  return { hits: START.map((id) => by.get(id)).filter(Boolean).slice(0, n).map((m) => ({ meta: m!, score: 0, why: "A good place to start" })), guessed: true };
}
