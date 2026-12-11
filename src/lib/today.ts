// "Real world data for today" on the home page: once a day the browser fetches one free, keyless public source, works out
// the shape of what came back, picks the chart that fits that shape best and hands it the rows. The pool of sources is in
// feeds.ts; which one is today's comes from a shuffle seeded by the UTC date (rotation.ts), so everyone sees the same one and it
// doesn't repeat for two weeks. The result is kept in localStorage for the day, so a reload costs nothing. If today's source
// is down the next one in the shuffle is tried, then the last day it saved, then the chart's own saved example, with a note.
import { CHARTS, byId } from "./registry";
import type { ChartMeta, Field } from "./types";
import { FEEDS, iso, type Feed, type Got, type Shape } from "./feeds";
import { feedOrder } from "./rotation";

export type { Shape };
export type Today = { meta: ChartMeta; data: unknown; date: string; live: boolean; why: string; rows: number; note?: string; feed?: string };

const getJson = async (url: string) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(`${r.status}`); return await r.json(); } finally { clearTimeout(t); } };
export const fetchFeed = async (f: Feed, day: Date, get = getJson): Promise<Got> => { const res = (await Promise.allSettled(f.urls(day).map((u) => get(u)))).map((r) => (r.status === "fulfilled" ? r.value : null)); return f.parse(res, day); };

// ---------------------------------------------------------------- picking the chart

// The charts that can draw each shape, read from their fields: a chart fits when it asks for the same kinds of field.
const WANTS: Record<Shape, (fs: Field[]) => number> = {
  "places-with-size": (fs) => (fs.some((f) => f.name === "lat") && fs.some((f) => f.name === "lon") ? 2 : 0) + (fs.some((f) => f.type === "place") ? 1 : 0) + (fs.some((f) => f.name === "mag" || f.name === "value") ? 1 : 0),
  "series-over-time": (fs) => (fs.some((f) => f.name === "years") ? 2 : 0) + (fs.some((f) => f.name === "series[].values") ? 2 : 0) + (fs.some((f) => f.name === "series[].name") ? 1 : 0),
  "ranked-items": (fs) => (fs.length === 2 && fs[0].type === "category" && fs[1].type === "number" ? 3 : 0),
};
// Charts we have checked with every source's data, best first, used to break ties and as the allowed set.
// On a phone (under 520px) a chart that draws its own phone layout is used when there is one: highlight-line only scrolls sideways there.
const PHONE: Partial<Record<Shape, string>> = { "series-over-time": "line-crosshair" };
const FIT: Record<Shape, string[]> = { "places-with-size": ["bubble-map"], "series-over-time": ["highlight-line", "line-crosshair"], "ranked-items": ["sorted-bars", "lollipop"] };

export function bestChart(shape: Shape, phone = typeof window !== "undefined" && window.innerWidth < 520): { meta: ChartMeta; why: string } {
  const ranked = (phone && PHONE[shape] ? [PHONE[shape]!] : FIT[shape]).map((id) => byId.get(id)).filter(Boolean).map((m) => ({ m: m!, s: WANTS[shape](m!.fields) })).sort((a, b) => b.s - a.s);
  const m = ranked[0]?.m || CHARTS[0];
  const why = { "places-with-size": "points on the globe, each with a size: a bubble map", "series-over-time": "a few series over time: lines, with the standout picked out", "ranked-items": "one number per item, to rank: sorted bars" }[shape];
  return { meta: m, why };
}

const asMeta = (base: ChartMeta, got: Got): ChartMeta => ({ ...base, title: got.title, subtitle: got.subtitle, howToRead: got.howToRead, source: got.source, hints: got.hints, annotations: [],
  fields: base.fields.map((f) => ({ ...f, ...(got.fields?.[f.name] || {}) }) as Field) });

// ---------------------------------------------------------------- once a day, cached

const count = (rows: unknown) => (Array.isArray(rows) ? rows.length : (rows as { series?: unknown[] })?.series?.length ?? 0);
const KEY = "cr.today.v2";
export const sourceFor = (day: Date): Feed => FEEDS[feedOrder(day, FEEDS.length)[0]];

export async function today(now = new Date(), get = getJson): Promise<Today> {
  const date = iso(now);
  let saved: { date: string; id: string; got: Got } | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
  const show = (got: Got, live: boolean, id: string, note?: string): Today => { const { meta, why } = bestChart(got.shape); return { meta: asMeta(meta, got), data: got.rows, date: got.source.retrieved, live, why, note, rows: count(got.rows), feed: id }; };
  if (saved?.date === date && saved.got) return show(saved.got, true, saved.id);
  // today's feed first, then the ones after it in the shuffle, so one source being down doesn't blank the section
  for (const i of feedOrder(now, FEEDS.length).slice(0, 3)) { const f = FEEDS[i];
    try { const got = await fetchFeed(f, now, get); try { localStorage.setItem(KEY, JSON.stringify({ date, id: f.id, got })); } catch {} return show(got, true, f.id); } catch {} }
  if (saved?.got) return show(saved.got, false, saved.id, `Couldn't reach today's data, so this is from ${saved.got.source.retrieved}.`);
  const fallback = byId.get("bubble-map") || CHARTS[0];
  return { meta: fallback, data: undefined, date, live: false, rows: 0, why: bestChart("places-with-size").why, note: "Couldn't reach today's data; this is the chart's saved example." };
}
