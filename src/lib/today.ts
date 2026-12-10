// "Real world data for today" on the home page: once a day the browser fetches one free, keyless public source, works out
// the shape of what came back, picks the chart that fits that shape best and hands it the rows. Which source is used rotates
// by the day of the year. The result is kept in localStorage for the day, so a reload costs nothing; offline (or if the
// source is down) it shows the last day it got, and failing that the chart's own saved example, and says so.
import { CHARTS, byId } from "./registry";
import type { ChartMeta, Field } from "./types";

// The shape of a dataset, in the words the catalogue already uses for fields (src/lib/types.ts).
export type Shape = "places-with-size" | "series-over-time" | "ranked-items";
export type Today = { meta: ChartMeta; data: unknown; date: string; live: boolean; why: string; rows: number; note?: string };

type Got = { shape: Shape; title: string; subtitle: string; howToRead: string; source: ChartMeta["source"]; fields?: Record<string, Partial<Field>>; hints?: Record<string, unknown>; rows: unknown };
type Source = { id: string; fetch: (day: Date) => Promise<Got> };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const getJson = async (url: string) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error(`${r.status}`); return await r.json(); } finally { clearTimeout(t); } };

// ---------------------------------------------------------------- sources (all free, no key, CORS-open)

// USGS: every earthquake of magnitude 4.5 or more in the last 24 hours.
const quakes: Source = { id: "usgs-quakes", fetch: async (day) => {
  const j = await getJson("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson");
  const rows = (j.features as any[]).map((f) => ({ place: String(f.properties.place || "Unnamed"), mag: +(+f.properties.mag).toFixed(1), date: iso(new Date(f.properties.time)), lon: +f.geometry.coordinates[0].toFixed(2), lat: +f.geometry.coordinates[1].toFixed(2), depth: Math.round(f.geometry.coordinates[2]) }))
    .filter((r) => isFinite(r.mag) && isFinite(r.lat) && isFinite(r.lon)).sort((a, b) => b.mag - a.mag).slice(0, 40);
  if (rows.length < 2) throw new Error("too few quakes");
  const top = rows[0];
  return { shape: "places-with-size", rows,
    title: `${rows.length} earthquakes of magnitude 4.5+ shook the world in the last day; the strongest, M${top.mag}, struck ${top.place.replace(/^\d+\s?km [NSEW]+ of /, "near ")}`,
    subtitle: "Earthquakes of magnitude 4.5 or more, last 24 hours", howToRead: "Each circle is one earthquake; its area is the energy it released.",
    source: { title: "Earthquakes, M4.5+ past day (GeoJSON feed)", publisher: "U.S. Geological Survey", url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php", license: "Public domain", retrieved: iso(day) } };
} };

// Open-Meteo: today's hourly temperature in six big cities, one per continent.
const CITIES = [["London", 51.51, -0.13], ["New York", 40.71, -74.01], ["Tokyo", 35.68, 139.69], ["Lagos", 6.52, 3.38], ["São Paulo", -23.55, -46.63], ["Sydney", -33.87, 151.21]] as const;
const weather: Source = { id: "open-meteo", fetch: async (day) => {
  const q = `latitude=${CITIES.map((c) => c[1]).join(",")}&longitude=${CITIES.map((c) => c[2]).join(",")}&hourly=temperature_2m&forecast_days=1&timezone=UTC`;
  const j = await getJson(`https://api.open-meteo.com/v1/forecast?${q}`); const list = Array.isArray(j) ? j : [j];
  const series = list.map((r: any, i: number) => ({ name: CITIES[i][0], values: (r.hourly.temperature_2m as number[]).map((v) => +v.toFixed(1)) }));
  const years = series[0].values.map((_: number, h: number) => h);
  const peak = series.map((s) => ({ name: s.name, max: Math.max(...s.values) })).sort((a, b) => b.max - a.max);
  const hot = peak[0], cold = peak[peak.length - 1];
  return { shape: "series-over-time", rows: { years, series },
    title: `${hot.name} peaks at ${Math.round(hot.max)} °C today while ${cold.name} tops out at ${Math.round(cold.max)} °C`,
    subtitle: `Forecast air temperature, °C, by hour (UTC), ${iso(day)}`, howToRead: "Each line is one city's temperature through today, hour by hour in UTC.",
    fields: { years: { description: "hour of the day, UTC", type: "number" as Field["type"], unit: "h (UTC)", format: "count" }, "series[].values": { description: "air temperature at 2 m, °C", unit: "°C", format: "decimal" } },
    hints: { focus: hot.name, picks: series.map((s) => s.name).join(", ") },
    source: { title: "Hourly weather forecast API", publisher: "Open-Meteo", url: "https://open-meteo.com/", license: "CC BY 4.0", retrieved: iso(day) } };
} };

// Wikipedia: the most-read English articles yesterday.
const wiki: Source = { id: "wikipedia-most-read", fetch: async (day) => {
  const y = new Date(day.getTime() - 864e5), p = (n: number) => String(n).padStart(2, "0");
  const j = await getJson(`https://en.wikipedia.org/api/rest_v1/feed/featured/${y.getUTCFullYear()}/${p(y.getUTCMonth() + 1)}/${p(y.getUTCDate())}`);
  const rows = ((j.mostread?.articles || []) as any[]).filter((a) => a.namespace?.id === 0 || a.namespace === undefined)
    .map((a) => ({ country: ((t: string) => (t.length > 26 ? `${t.slice(0, 25).trim()}…` : t))(String(a.normalizedtitle || a.title)), share: a.views as number })).filter((r) => r.share > 0).slice(0, 10);
  if (rows.length < 3) throw new Error("no most-read list yet");
  return { shape: "ranked-items", rows,
    title: `${rows[0].country} was the most-read page on English Wikipedia yesterday, with ${Math.round(rows[0].share / 1000)} thousand views`,
    subtitle: `Page views of the ten most-read English Wikipedia articles, ${iso(y)}`, howToRead: "Each bar is one article; its length is how many times it was read.",
    fields: { country: { description: "the Wikipedia article" }, share: { description: "page views in one day", unit: "views", format: "count" } },
    source: { title: "Wikimedia featured feed: most read", publisher: "Wikimedia Foundation", url: "https://api.wikimedia.org/wiki/Feed_API/Reference/Featured_content", license: "CC BY-SA 4.0", retrieved: iso(day) } };
} };

const SOURCES = [quakes, weather, wiki];

// ---------------------------------------------------------------- picking the chart

// The charts that can draw each shape, read from their fields: a chart fits when it asks for the same kinds of field.
const WANTS: Record<Shape, (fs: Field[]) => number> = {
  "places-with-size": (fs) => (fs.some((f) => f.name === "lat") && fs.some((f) => f.name === "lon") ? 2 : 0) + (fs.some((f) => f.type === "place") ? 1 : 0) + (fs.some((f) => f.name === "mag" || f.name === "value") ? 1 : 0),
  "series-over-time": (fs) => (fs.some((f) => f.name === "years") ? 2 : 0) + (fs.some((f) => f.name === "series[].values") ? 2 : 0) + (fs.some((f) => f.name === "series[].name") ? 1 : 0),
  "ranked-items": (fs) => (fs.length === 2 && fs[0].type === "category" && fs[1].type === "number" ? 3 : 0),
};
// Charts we have checked with every source's data, best first, used to break ties and as the allowed set.
const FIT: Record<Shape, string[]> = { "places-with-size": ["bubble-map"], "series-over-time": ["highlight-line"], "ranked-items": ["sorted-bars", "lollipop"] };

export function bestChart(shape: Shape): { meta: ChartMeta; why: string } {
  const ranked = FIT[shape].map((id) => byId.get(id)).filter(Boolean).map((m) => ({ m: m!, s: WANTS[shape](m!.fields) })).sort((a, b) => b.s - a.s);
  const m = ranked[0]?.m || CHARTS[0];
  const why = { "places-with-size": "points on the globe, each with a size: a bubble map", "series-over-time": "a few series over the hours of one day: lines, with the hottest picked out", "ranked-items": "one number per item, to rank: sorted bars" }[shape];
  return { meta: m, why };
}

const asMeta = (base: ChartMeta, got: Got): ChartMeta => ({ ...base, title: got.title, subtitle: got.subtitle, howToRead: got.howToRead, source: got.source, hints: got.hints, annotations: [],
  fields: base.fields.map((f) => ({ ...f, ...(got.fields?.[f.name] || {}) }) as Field) });

// ---------------------------------------------------------------- once a day, cached

const count = (rows: unknown) => (Array.isArray(rows) ? rows.length : (rows as { series?: unknown[] })?.series?.length ?? 0);
const KEY = "cr.today.v1";
export function sourceFor(day: Date) { const start = Date.UTC(day.getUTCFullYear(), 0, 0); return SOURCES[Math.floor((day.getTime() - start) / 864e5) % SOURCES.length]; }

export async function today(now = new Date()): Promise<Today> {
  const date = iso(now);
  let saved: { date: string; got: Got } | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch {}
  const show = (got: Got, live: boolean, note?: string): Today => { const { meta, why } = bestChart(got.shape); return { meta: asMeta(meta, got), data: got.rows, date: got.source.retrieved, live, why, note, rows: count(got.rows) }; };
  if (saved?.date === date) return show(saved.got, true);
  // today's source first, then the others, so one source being down doesn't blank the section
  const first = sourceFor(now), order = [first, ...SOURCES.filter((s) => s !== first)];
  for (const s of order) { try { const got = await s.fetch(now); try { localStorage.setItem(KEY, JSON.stringify({ date, got })); } catch {} return show(got, true); } catch {} }
  if (saved) return show(saved.got, false, `Couldn't reach today's data, so this is from ${saved.got.source.retrieved}.`);
  const fallback = byId.get("bubble-map") || CHARTS[0];
  return { meta: fallback, data: undefined, date, live: false, rows: 0, why: bestChart("places-with-size").why, note: "Couldn't reach today's data; this is the chart's saved example." };
}
