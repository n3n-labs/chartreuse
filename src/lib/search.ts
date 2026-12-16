import type { ChartMeta, FamilyId } from "./types";
import { profile, type Profile } from "./profile.ts";

// Natural-language search that runs in the page: words and phrases map to data types, then every chart is scored on its
// name, summary, use-when lines, tags and fields. (A Jev re-rank can sit on top later; this is the instant first pass.)
// Strong, specific patterns first (they weigh more: the weight falls with position), then the broad word lists.
// Each also boosts the named chart ids it implies (STRONG below), so "predicted vs actual" lands on a dumbbell.
const STRONG: [RegExp, FamilyId, string, string[]][] = [
  // two moments, not a run of years ("each region between 1950 and 2023", "then and now", "before/after"): a slope or a
  // dumbbell, first, ahead of the "across years" line and the "by region" map below
  [/\bbetween (19|20)\d\d and (19|20)\d\d\b|\b(in|for) (19|20)\d\d (and|vs\.?|versus) (19|20)\d\d\b|\b(19|20)\d\d (vs\.?|versus) (19|20)\d\d\b|\b(between|in|at|on) (the )?(two|2) (years|dates)\b|\b(two|2) (points in time|moments|time points|snapshots)\b|\bthen and now\b|\bbefore ?(and|\/|vs\.?) ?after\b|\b(start|first) and (end|last)\b/i, "compare", "it compares two points in time", ["slope-chart", "dumbbell", "change-arrows"]],
  [/\b(predicted|expected|planned|forecast|promised|said)\b.{0,60}\b(actual|happened|came|arrived|real|delivered)\b|\bbefore and after\b|\b(two|both) (values|points)\b/i, "compare", "each item has two values to compare", ["dumbbell", "slope-chart", "change-arrows"]],
  [/\bagainst (his|her|their|a|the|its)? ?[\w-]* ?(claim|target|goal|benchmark|promise|threshold|line)\b/i, "compare", "values sit against a reference line", ["bullet-chart", "deviation-dots", "highlight-bar"]],
  // a regular time step or a span ("monthly sales over two years", "daily visits", "per quarter"): a line first
  [/\b(hourly|daily|weekly|monthly|quarterly|yearly|annual(ly)?|over time|over the (last|past) \w+|(per|by|each|every) (hour|day|week|month|quarter|year)|(over|across|for|in) (the (last|past) )?(\w+ )?(days|weeks|months|quarters|years|decades))\b/i, "time", "it changes over time", ["line-crosshair", "area", "small-multiple-lines", "step-line"]],
  // a number for each country or state: a choropleth, or sorted bars when the ranking matters
  [/\b(by|per|for each|each|across) (country|countries|nation|nations|state|states|region|regions|continent|continents)\b/i, "maps", "each value belongs to a place", ["world-choropleth", "sorted-bars", "bubble-map"]],
  // agent runs and the graphs and budgets they leave behind (any task graph, event log, token budget or embedding fits)
  [/\b(critical path|dependency graph|dependencies|dag|depends on|waits? for|task graph|build graph|ci pipeline|workflow graph|pert)\b/i, "flow", "tasks wait for other tasks", ["task-graph", "gantt", "sankey"]],
  [/\b(context window|context length|token budget|prompt size|compaction|tokens? (per|in|by) (call|turn|prompt|step))\b/i, "time", "a budget fills up call by call", ["context-budget", "stacked-area"]],
  [/\b(process (map|mining)|event logs?|hand-?offs?|back and forth|review loops?|directly.follows|signal flow|impulses?)\b/i, "flow", "steps hand over to steps, with loops", ["signal-flow", "run-strips", "state-transitions"]],
  [/\b(trajector\w*|agent runs?|many runs|sequences of steps|retries|retry loops?)\b/i, "flow", "you have many runs of steps", ["run-strips", "signal-flow"]],
  [/\b(clusters?|embeddings?|umap|t-?sne|topic (map|clusters?)|segments?)\b/i, "relationships", "points group into clusters", ["cluster-map", "scatter"]],
  [/\b\d[\d,]*\b[^.]{0,40}\b(right|yes|won|passed|true)\b[^.]{0,60}\b\d[\d,]*\b[^.]{0,40}\b(wrong|no|lost|failed|false|late)\b|\bof (his|her|their|the|all)?\s?\d[\d,]* \w+,? \d/i, "parts", "the counts add up to one whole", ["stacked-100", "waffle", "unit-dots", "physics-drop"]],
  [/\b(19|20)\d\d\b.{0,30}\b(19|20)\d\d\b|\bfrom (19|20)\d\d\b/i, "time", "it runs across years", ["line-crosshair", "area", "log-line", "annotated-line"]],
  // styles, not data types: they point at the playful forms directly, whatever data type those belong to
  [/\b(fantasy|imagin\w*|invented|storybook|kingdom|island)\b/i, "maps", "you want an imagined world", ["kingdom-map", "archipelago", "isometric-city", "metro-map", "weather-map"]],
  [/\b(physics|playful|bounc\w*|marbles?|balls?|toy)\b/i, "compare", "you want it playful", ["physics-drop", "marble-race", "gravity-sort", "coin-stack", "galton-board"]],
  [/\b(guess|quiz|reveal|scrolly|walk (them|readers?) through)\b/i, "time", "you want readers to take part", ["guess-reveal", "quiz-card", "reveal-wipe", "scrolly-scene", "story-steps"]],
  [/\b(data art|generative|textile|quilt|abstract)\b/i, "time", "you want data art", ["warming-stripes", "data-quilt", "data-weave", "spirograph", "flow-field"]],
  // swarms: many agents (or workers) at once. Who hands work to whom goes to the delegation tree; how parallel it ran, to
  // activity lanes. Both sit above the network row so "parallel subagents" or "agent swarm" lands here first.
  [/\b(parallel (sub)?agents?|parallel (workers?|jobs|tasks|threads|work)|concurren\w*|swim ?lanes?|(running|ran|busy) at (the same time|once)|how parallel|utili[sz]ation)\b/i, "time", "it's work running in parallel", ["activity-lanes", "span-waterfall", "gantt"]],
  [/\b(swarms?|delegat\w*|fan[- ]?out|fan[- ]?in|orchestrator[- ](and[- ])?workers?|(multi-?agent|agent) (architecture|diagram)|subagent (tree|diagram|org chart))\b/i, "hierarchy", "it's who hands work to whom", ["delegation-tree", "activity-lanes", "message-network"]],
  // networks: "graph" alone is a stop word (it usually means "chart"), so the words people use for a node-and-link graph
  // (and for AI agents talking to each other) point here, and a query that is only "graph" or "graphs" counts as one
  [/^\s*graphs?\s*$|\b(networks?|nodes?|edges?|links between|neurons?|neural|synap\w*|(multi-?)?agents?|orchestrat\w*|hub and spoke|knowledge graph|graph of|who talks to whom|messages between|agent traces?|traces? of (an )?agents?|subagents?)\b/i, "flow", "it's a network of nodes and links", ["message-network", "agent-network", "message-sequence", "span-waterfall", "force-network", "edge-bundling", "arc-diagram"]],
  [/\blog(arithmic)? scale\b|\bexponential\b|\bdoubl\w+\b|\borders? of magnitude\b/i, "time", "it grows exponentially", ["log-line", "log-bars", "scale-journey"]],
];
const CUES: [RegExp, FamilyId, string][] = [
  [/\b(over time|trend|weekly|daily|monthly|yearly|years?|history|growth|timeline|since|season|cycle|before and after|change)\b/i, "time", "it changes over time"],
  [/\b(share|percent|%|proportion|breakdown|split|makes? up|composition|out of|one in|parts?)\b/i, "parts", "it's parts of a whole"],
  [/\b(compare|vs\.?|versus|bigger|ranking|rank|ranked|sort|sorted|order|ordered|largest|smallest|top|best|worst|which|difference|gap|before and after)\b/i, "compare", "it compares values"],
  [/\b(correlat\w*|relationship|against|overlap|together|scatter|depends|link between|two measures|bold\w* .* (outcome|turned out|result))/i, "relationships", "it relates two measures"],
  [/\b(distribution|spread|range|uncertain|odds|chance|risk|forecast|probability|variance|outlier)\b/i, "spread", "it's about spread or odds"],
  [/\b(flow|funnel|pipeline|from .* to|migrat\w*|journey|network|connect|transfer|stages?)\b/i, "flow", "things flow between states"],
  [/\b(nested|hierarch\w*|tree|categories within|sub-?categor\w*|org chart|folders?)\b/i, "hierarchy", "it's nested"],
  [/\b(map|countr\w*|states?|regions?|city|cities|world|geograph\w*|place|where|earthquakes?|weather)\b/i, "maps", "each value belongs to a place"],
  [/\b(scale|size|magnitude|huge|tiny|million|billion|trillion|how many fit|tokens?)\b/i, "scale", "it's about size"],
  [/\b(words?|text|quotes?|language|sentence|keywords?|speech|diff)\b/i, "text", "it's about words"],
];
// The plain, readable charts of each data type. When a query names the type, these rise a little above the novelty charts
// that happen to share a topic word ("population", "budget"), unless it asks for something playful or imagined.
const STAPLES: Partial<Record<FamilyId, string[]>> = {
  time: ["line-crosshair", "area", "small-multiple-lines"], compare: ["sorted-bars", "grouped-bars", "dot-plot"],
  parts: ["stacked-100", "treemap", "waffle"], maps: ["bubble-map", "world-choropleth"], spread: ["histogram", "box-plot"],
  relationships: ["scatter", "labelled-scatter"], flow: ["sankey", "funnel"], hierarchy: ["treemap", "collapsible-tree"],
};
const PLAYFUL = /\b(fantasy|imagin\w*|invented|storybook|kingdom|island|physics|playful|bounc\w*|marbles?|balls?|toy|fun|data art|generative|textile|quilt|abstract)\b/i;
const STOP = new Set("a an the of to and or in on for with my our i we have show want how what is are it this that data chart charts graph about".split(" "));

export type Hit = { meta: ChartMeta; score: number; why: string };
export function search(q: string, all: ChartMeta[]): Hit[] {
  const query = q.trim().toLowerCase(); if (!query) return [];
  // two points in time (STRONG[0]) is a comparison of two moments, not a run of years: drop the "across years" line cue and
  // lift its slope and dumbbell above the place and ranking forms a "by region" query also brings
  const twoPoints = STRONG[0][0].test(query);
  const strong = STRONG.filter(([re, , why]) => re.test(query) && !(twoPoints && why === "it runs across years")), boost = new Map<string, { s: number; why: string }>();
  strong.forEach(([, , why, ids], k) => ids.forEach((id, j) => { if (!boost.has(id)) boost.set(id, { s: 16 - k - j * 2 + (twoPoints && k === 0 ? 8 : 0), why: `Because ${why}` }); }));
  const fams = [...strong.map(([, f, why]) => ({ f, why })), ...CUES.filter(([re]) => re.test(query)).map(([, f, why]) => ({ f, why }))];
  // numbers and topic words say little about the form: only words of 3+ letters count
  const words = query.split(/[^a-z%]+/).filter((w) => w.length > 2 && !STOP.has(w));
  // a phone, a reel or a vertical video: charts marked "works on mobile" (meta.mobile, docs/mobile.md) rise
  const plain = !PLAYFUL.test(query), staple = new Map<string, number>();
  if (plain) fams.forEach(({ f }, k) => STAPLES[f]?.forEach((id, j) => { if (!staple.has(id)) staple.set(id, Math.max(1, 5 - k - j)); }));
  const phone = /\b(phones?|mobile|reels?|vertical|9:16|shorts|tiktok)\b/i.test(query);
  return all.map((m) => {
    const hay = { name: m.name.toLowerCase(), sum: (m.summary + " " + m.useWhen.join(" ")).toLowerCase(), tags: [...m.tags, ...(m.labels ?? []).map((l) => l.replace("-", " "))].join(" ").toLowerCase(), fields: m.fields.map((f) => f.type + " " + f.name).join(" ").toLowerCase() };
    // the data type a query asks for outweighs stray word matches (a topic word like "Kurzweil" says nothing about the form)
    const nameWords = new Set(hay.name.split(/[^a-z0-9%]+/));
    let s = 0; for (const w of words) { if (nameWords.has(w) || (w.length > 4 && hay.name.includes(w))) s += 6; if (hay.tags.includes(w)) s += 2; if (hay.sum.includes(w)) s += 1; if (hay.fields.includes(w)) s += 1; }
    const fam = fams.find((x) => x.f === m.family); if (fam) s += 10 - fams.indexOf(fam);
    if (hay.name === query) s += 20;
    const b = boost.get(m.id); if (b) s += b.s;
    s += staple.get(m.id) ?? 0;
    const fits = m.mobile === "works" || m.mobile === "adapts";
    if (phone && fits) s += 8 + (m.ratios?.includes("9:16") ? 2 : 0);
    return { meta: m, score: s, why: b ? b.why : fam ? `Because ${fam.why}` : phone && fits ? "Because it works on mobile" : words.length ? `Matches "${words.slice(0, 3).join(", ")}"` : "" };
  }).filter((h) => h.score > 0).sort((a, b) => b.score - a.score);
}

// What the MCP's suggest_charts and the /charts search box share: plain words, optionally a data sample. The sample's
// profile adds its cues to the words and lifts charts of the data types it fits.
export function suggest(need: string, sample: string | undefined, all: ChartMeta[]): { hits: Hit[]; profile: Profile | null } {
  const prof = sample ? profile(sample) : null;
  let hits = search([need, ...(prof?.cues ?? [])].join(" "), all);
  if (prof) {
    // the data's field types against each chart's: shared types lift a chart, types the data lacks lower it (date and year
    // count as one; a gantt needs a category per bar and a start and an end, a 12-month sales column doesn't fit it)
    const t = (x: string) => (x === "date" || x === "year" ? "time" : x === "place" ? "category" : x), have = new Set(prof.fields.map((f) => t(f.type)));
    hits = hits.map((h) => { const need = h.meta.fields.filter((f) => f.type !== "id").map((f) => t(f.type)), want = new Set(need);
      const shape = [...want].filter((x) => have.has(x)).length * 3 - [...want].filter((x) => !have.has(x)).length * 5 - Math.max(0, need.length - prof.fields.length);
      return { ...h, score: h.score + (prof.families.includes(h.meta.family) ? 4 : 0) + shape }; }).sort((a, b) => b.score - a.score);
  }
  return { hits, profile: prof };
}
