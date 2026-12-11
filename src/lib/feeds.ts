// The pool of feeds behind "Real world data for today" (src/lib/today.ts). Each feed is one free, keyless public source that
// answers browser (CORS) requests: an id, a title, the URL(s) to fetch, a small function that turns the response into rows,
// and the shape of those rows (which decides the chart, see bestChart in today.ts). Pure functions only, so the tests can run
// every feed on a saved sample response (tests/fixtures/feeds/<id>.json, refreshed by scripts/feed-samples.ts).
// Vetting notes (checked 2026-12-11 with an Origin header, like a browser): docs/feed-vetting.md.
import type { ChartMeta, Field } from "./types";

export type Shape = "places-with-size" | "series-over-time" | "ranked-items";
export type Got = { shape: Shape; title: string; subtitle: string; howToRead: string; source: ChartMeta["source"]; fields?: Record<string, Partial<Field>>; hints?: Record<string, unknown>; rows: unknown };
export type Feed = { id: string; title: string; shape: Shape; urls: (day: Date) => string[]; parse: (res: any[], day: Date) => Got };
// res holds one response per URL; a URL that failed is null, and a feed with several URLs may carry on without it.

export const iso = (d: Date) => d.toISOString().slice(0, 10);
const p2 = (n: number) => String(n).padStart(2, "0");
const r1 = (n: number) => +n.toFixed(1);
const clip = (t: string, n = 44) => (t.length > n ? `${t.slice(0, n - 1).trim()}…` : t);
const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 0 });
const src = (title: string, publisher: string, url: string, license: string, day: Date) => ({ title, publisher, url, license, retrieved: iso(day) });
const need = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };

// Field overrides: what the chart's generic fields mean for this feed.
const ranked = (item: string, what: string, unit: string, format: Field["format"]) => ({ country: { description: item }, share: { description: what, unit, format } });
const lines = (x: string, xUnit: string, what: string, unit: string, format: Field["format"]) => ({
  years: { description: x, type: "number" as Field["type"], unit: xUnit, format: "count" as Field["format"] }, "series[].values": { description: what, unit, format } });
const bars = (rows: { country: string; share: number }[]) => rows.sort((a, b) => b.share - a.share);
const hoursUtc = (n: number) => Array.from({ length: n }, (_, h) => h);

// Places used by several feeds: [name, lat, lon].
type Place = readonly [string, number, number];
const CITIES: Place[] = [["London", 51.51, -0.13], ["New York", 40.71, -74.01], ["Tokyo", 35.68, 139.69], ["Lagos", 6.52, 3.38], ["São Paulo", -23.55, -46.63], ["Sydney", -33.87, 151.21]];
const WORLD: Place[] = [["Reykjavik", 64.15, -21.94], ["Hobart", -42.88, 147.33], ["Singapore", 1.35, 103.82], ["Quito", -0.18, -78.47], ["Cairo", 30.04, 31.24], ["Delhi", 28.61, 77.21], ["Mexico City", 19.43, -99.13], ["Nairobi", -1.29, 36.82], ["Oslo", 59.91, 10.75], ["Anchorage", 61.22, -149.9], ["Buenos Aires", -34.6, -58.38], ["Tromsø", 69.65, 18.96]];
const multi = (ps: Place[]) => `latitude=${ps.map((c) => c[1]).join(",")}&longitude=${ps.map((c) => c[2]).join(",")}`;
const asList = (r: any) => (Array.isArray(r) ? r : [r]);

// ---------------------------------------------------------------- earth and sky

const quakes: Feed = { id: "usgs-quakes", title: "Earthquakes, last 24 hours", shape: "places-with-size",
  urls: () => ["https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson"],
  parse: ([j], day) => {
    const rows = (j.features as any[]).map((f) => ({ place: String(f.properties.place || "Unnamed"), mag: +(+f.properties.mag).toFixed(1), date: iso(new Date(f.properties.time)), lon: +f.geometry.coordinates[0].toFixed(2), lat: +f.geometry.coordinates[1].toFixed(2), depth: Math.round(f.geometry.coordinates[2]) }))
      .filter((r) => isFinite(r.mag) && isFinite(r.lat) && isFinite(r.lon)).sort((a, b) => b.mag - a.mag).slice(0, 40);
    need(rows.length >= 2, "too few quakes");
    const top = rows[0];
    return { shape: "places-with-size", rows,
      title: `${rows.length} earthquakes of magnitude 4.5+ shook the world in the last day; the strongest, M${top.mag}, struck ${top.place.replace(/^\d+\s?km [NSEW]+ of /, "near ")}`,
      subtitle: "Earthquakes of magnitude 4.5 or more, last 24 hours", howToRead: "Each circle is one earthquake; its area is the energy it released.",
      source: src("Earthquakes, M4.5+ past day (GeoJSON feed)", "U.S. Geological Survey", "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php", "Public domain", day) };
  } };

const eonet: Feed = { id: "eonet-events", title: "Natural events open right now", shape: "ranked-items",
  urls: () => ["https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=1000&category=volcanoes,severeStorms,seaLakeIce,floods,dustHaze,landslides,drought,earthquakes,snow,tempExtremes,waterColor,manmade"],
  parse: ([j], day) => {
    const by = new Map<string, number>();
    for (const e of j.events as any[]) { const c = e.categories?.[0]?.title; if (c) by.set(c, (by.get(c) || 0) + 1); }
    const rows = bars([...by].map(([country, share]) => ({ country, share }))).slice(0, 10);
    need(rows.length >= 3, "too few categories");
    const total = rows.reduce((a, r) => a + r.share, 0);
    return { shape: "ranked-items", rows, fields: ranked("the kind of event", "events tracked right now", "events", "count"),
      title: `Leaving wildfires aside, NASA is tracking ${num(total)} natural events right now: ${rows[0].country.toLowerCase()} lead with ${num(rows[0].share)}`,
      subtitle: "Open natural events other than wildfires, by category, NASA EONET", howToRead: "Each bar is one kind of event; its length is how many are open today.",
      source: src("Earth Observatory Natural Event Tracker (EONET v3)", "NASA", "https://eonet.gsfc.nasa.gov/", "Public domain", day) };
  } };

// ---------------------------------------------------------------- weather and sea (Open-Meteo, no key, CORS *)

const temperature: Feed = { id: "open-meteo", title: "Temperature in six cities today", shape: "series-over-time",
  urls: () => [`https://api.open-meteo.com/v1/forecast?${multi(CITIES)}&hourly=temperature_2m&forecast_days=1&timezone=UTC`],
  parse: ([j], day) => {
    const series = asList(j).map((r: any, i: number) => ({ name: CITIES[i][0], values: (r.hourly.temperature_2m as number[]).map(r1) }));
    need(series.length === CITIES.length && series[0].values.length >= 12, "short weather response");
    const peak = series.map((s) => ({ name: s.name, max: Math.max(...s.values) })).sort((a, b) => b.max - a.max), hot = peak[0], cold = peak[peak.length - 1];
    return { shape: "series-over-time", rows: { years: hoursUtc(series[0].values.length), series },
      title: `${hot.name} peaks at ${Math.round(hot.max)} °C today while ${cold.name} tops out at ${Math.round(cold.max)} °C`,
      subtitle: `Forecast air temperature, °C, by hour (UTC), ${iso(day)}`, howToRead: "Each line is one city's temperature through today, hour by hour in UTC.",
      fields: lines("hour of the day, UTC", "h (UTC)", "air temperature at 2 m, °C", "°C", "decimal"),
      hints: { focus: hot.name, picks: series.map((s) => s.name).join(", ") },
      source: src("Hourly weather forecast API", "Open-Meteo", "https://open-meteo.com/", "CC BY 4.0", day) };
  } };

const AIR: Place[] = [["Delhi", 28.61, 77.21], ["Beijing", 39.9, 116.4], ["Cairo", 30.04, 31.24], ["Mexico City", 19.43, -99.13], ["London", 51.51, -0.13], ["Sydney", -33.87, 151.21]];
const airDay: Feed = { id: "air-quality-day", title: "Air quality through the day", shape: "series-over-time",
  urls: () => [`https://air-quality-api.open-meteo.com/v1/air-quality?${multi(AIR)}&hourly=pm2_5&forecast_days=1&timezone=UTC`],
  parse: ([j], day) => {
    // a missing hour carries the last real reading forward (never 0, which would read as clean air); a city with no readings is skipped
    const fill = (vs: (number | null)[]) => { let last: number | null = vs.find((v) => v != null) ?? null; return last == null ? [] : vs.map((v) => (last = v ?? last, r1(last as number))); };
    const series = asList(j).map((r: any, i: number) => ({ name: AIR[i][0], values: fill(r.hourly.pm2_5 as (number | null)[]) })).filter((s) => s.values.length);
    need(series.length >= 4 && series[0].values.length >= 12 && series.every((s) => s.values.length === series[0].values.length), "short air response");
    const peak = series.map((s) => ({ name: s.name, max: Math.max(...s.values) })).sort((a, b) => b.max - a.max), dirty = peak[0], clean = peak[peak.length - 1];
    return { shape: "series-over-time", rows: { years: hoursUtc(series[0].values.length), series },
      title: `${dirty.name}'s air reaches ${Math.round(dirty.max)} µg/m³ of fine dust today; ${clean.name}'s never passes ${Math.max(1, Math.round(clean.max))}`,
      subtitle: `Forecast fine particles (PM2.5), µg/m³, by hour (UTC), ${iso(day)}`, howToRead: "Each line is one city's fine dust through today; higher is dirtier air.",
      fields: lines("hour of the day, UTC", "h (UTC)", "PM2.5 concentration, µg/m³", "µg/m³", "decimal"),
      hints: { focus: dirty.name, picks: series.map((s) => s.name).join(", ") },
      source: src("Air quality forecast API (CAMS)", "Open-Meteo", "https://open-meteo.com/en/docs/air-quality-api", "CC BY 4.0", day) };
  } };

const AIR12: Place[] = [["Delhi", 28.61, 77.21], ["Lahore", 31.55, 74.34], ["Dhaka", 23.81, 90.41], ["Beijing", 39.9, 116.4], ["Cairo", 30.04, 31.24], ["Lagos", 6.52, 3.38], ["Mexico City", 19.43, -99.13], ["Jakarta", -6.2, 106.85], ["Paris", 48.86, 2.35], ["London", 51.51, -0.13], ["Los Angeles", 34.05, -118.24], ["Sydney", -33.87, 151.21]];
const airNow: Feed = { id: "air-quality-now", title: "Dirtiest and cleanest air right now", shape: "ranked-items",
  urls: () => [`https://air-quality-api.open-meteo.com/v1/air-quality?${multi(AIR12)}&current=pm2_5`],
  parse: ([j], day) => {
    const rows = bars(asList(j).map((r: any, i: number) => ({ country: AIR12[i][0], share: r1(r.current?.pm2_5 ?? NaN) })).filter((r) => isFinite(r.share)));
    need(rows.length >= 8, "short air response");
    const a = rows[0], b = rows[rows.length - 1];
    return { shape: "ranked-items", rows, fields: ranked("the city", "fine particles (PM2.5), µg/m³", "µg/m³", "decimal"),
      title: `Right now ${a.country} breathes ${Math.round(a.share)} µg/m³ of fine dust, ${b.share >= 1 ? `${Math.round(a.share / b.share)}× ${b.country}` : `while ${b.country}'s air is nearly clean`}`,
      subtitle: "Fine particles (PM2.5) in 12 cities, µg/m³, now", howToRead: "Each bar is one city; its length is the concentration of fine dust in the air.",
      source: src("Air quality API (CAMS)", "Open-Meteo", "https://open-meteo.com/en/docs/air-quality-api", "CC BY 4.0", day) };
  } };

const STATIONS: [string, string][] = [["San Francisco", "9414290"], ["New York", "8518750"], ["Seattle", "9447130"], ["Boston", "8443970"], ["Honolulu", "1612340"], ["Miami", "8723214"]];
const tides: Feed = { id: "noaa-tides", title: "Tides in six US ports", shape: "series-over-time",
  urls: (day) => { const d = iso(day).replaceAll("-", ""); return STATIONS.map(([, s]) => `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=chartreuse&begin_date=${d}&end_date=${d}&datum=MLLW&station=${s}&time_zone=gmt&units=metric&interval=h&format=json`); },
  parse: (res, day) => {
    const series = res.map((r, i) => ({ name: STATIONS[i][0], values: ((r?.predictions || []) as any[]).map((p) => r1(+p.v)) })).filter((s) => s.values.length >= 12 && s.values.every(isFinite));
    need(series.length >= 4, "too few stations"); // NOAA answers 504 now and then: a port that fails is skipped
    const n = Math.min(...series.map((s) => s.values.length)); series.forEach((s) => (s.values.length = n));
    const range = series.map((s) => ({ name: s.name, r: Math.max(...s.values) - Math.min(...s.values) })).sort((a, b) => b.r - a.r), big = range[0], small = range[range.length - 1];
    return { shape: "series-over-time", rows: { years: hoursUtc(n), series },
      title: `${big.name}'s sea rises and falls ${big.r.toFixed(1)} m today, ${small.r.toFixed(1)} m in ${small.name}`,
      subtitle: `Predicted tide height above chart datum, m, by hour (UTC), ${iso(day)}`, howToRead: "Each line is one port's predicted water level through today; peaks are high tide.",
      fields: lines("hour of the day, UTC", "h (UTC)", "predicted water level above the lowest tide datum, m", "m", "decimal"),
      hints: { focus: big.name, picks: series.map((s) => s.name).join(", ") },
      source: src("CO-OPS tide predictions API", "NOAA", "https://api.tidesandcurrents.noaa.gov/api/prod/", "Public domain", day) };
  } };

const SEAS: Place[] = [["Drake Passage", -58, -62], ["North Atlantic", 55, -25], ["Bay of Biscay", 45, -6], ["South Atlantic", -36, 10], ["Tasman Sea", -40, 160], ["Gulf of Mexico", 25, -90], ["Mediterranean", 36, 15], ["Bay of Bengal", 14, 88], ["South China Sea", 15, 114], ["North Sea", 56, 3]];
const waves: Feed = { id: "marine-waves", title: "Wave heights at sea right now", shape: "ranked-items",
  urls: () => [`https://marine-api.open-meteo.com/v1/marine?${multi(SEAS)}&current=wave_height`],
  parse: ([j], day) => {
    const rows = bars(asList(j).map((r: any, i: number) => ({ country: SEAS[i][0], share: r1(r.current?.wave_height ?? NaN) })).filter((r) => isFinite(r.share)));
    need(rows.length >= 6, "short marine response");
    const a = rows[0], b = rows[rows.length - 1];
    return { shape: "ranked-items", rows, fields: ranked("the stretch of sea", "significant wave height, m", "m", "decimal"),
      title: `Waves are ${a.share} m high in the ${a.country} right now, ${b.share} m in the ${b.country}`,
      subtitle: "Significant wave height at ten stretches of sea, m, now", howToRead: "Each bar is one stretch of sea; its length is how high the waves are.",
      source: src("Marine weather API", "Open-Meteo", "https://open-meteo.com/en/docs/marine-weather-api", "CC BY 4.0", day) };
  } };

const daylight: Feed = { id: "daylight-hours", title: "Hours of daylight around the world", shape: "ranked-items",
  urls: () => [`https://api.open-meteo.com/v1/forecast?${multi(WORLD)}&daily=daylight_duration&forecast_days=1&timezone=UTC`],
  parse: ([j], day) => {
    const rows = bars(asList(j).map((r: any, i: number) => ({ country: WORLD[i][0], share: r1((r.daily?.daylight_duration?.[0] ?? NaN) / 3600) })).filter((r) => isFinite(r.share)));
    need(rows.length >= 8, "short daylight response");
    const a = rows[0], b = rows[rows.length - 1];
    return { shape: "ranked-items", rows, fields: ranked("the city", "hours between sunrise and sunset today", "h", "decimal"),
      title: b.share < 0.5 ? `${b.country} gets no daylight at all today, while ${a.country} gets ${a.share} hours` : `${a.country} gets ${a.share} hours of daylight today; ${b.country} gets ${b.share}`,
      subtitle: `Daylight today in twelve cities, hours, ${iso(day)}`, howToRead: "Each bar is one city; its length is the hours between sunrise and sunset.",
      source: src("Weather forecast API (daylight_duration)", "Open-Meteo", "https://open-meteo.com/", "CC BY 4.0", day) };
  } };

const gusts: Feed = { id: "wind-gusts", title: "Windiest places today", shape: "ranked-items",
  urls: () => [`https://api.open-meteo.com/v1/forecast?${multi(WORLD)}&daily=wind_gusts_10m_max&forecast_days=1&timezone=UTC`],
  parse: ([j], day) => {
    const rows = bars(asList(j).map((r: any, i: number) => ({ country: WORLD[i][0], share: Math.round(r.daily?.wind_gusts_10m_max?.[0] ?? NaN) })).filter((r) => isFinite(r.share)));
    need(rows.length >= 8, "short wind response");
    const a = rows[0], b = rows[rows.length - 1];
    return { shape: "ranked-items", rows, fields: ranked("the city", "strongest gust forecast today, km/h", "km/h", "count"),
      title: `${a.country} will see gusts of ${a.share} km/h today, ${b.share} km/h in ${b.country}`,
      subtitle: `Strongest forecast wind gust in twelve cities, km/h, ${iso(day)}`, howToRead: "Each bar is one city; its length is the strongest gust expected today.",
      source: src("Weather forecast API (wind_gusts_10m_max)", "Open-Meteo", "https://open-meteo.com/", "CC BY 4.0", day) };
  } };

// ---------------------------------------------------------------- reading and the web

const wikiRead: Feed = { id: "wikipedia-most-read", title: "Most-read Wikipedia articles", shape: "ranked-items",
  urls: (day) => { const y = new Date(day.getTime() - 864e5); return [`https://en.wikipedia.org/api/rest_v1/feed/featured/${y.getUTCFullYear()}/${p2(y.getUTCMonth() + 1)}/${p2(y.getUTCDate())}`]; },
  parse: ([j], day) => {
    const y = new Date(day.getTime() - 864e5);
    const rows = ((j.mostread?.articles || []) as any[]).filter((a) => a.namespace?.id === 0 || a.namespace === undefined)
      .map((a) => ({ country: clip(String(a.normalizedtitle || a.title), 60), share: a.views as number })).filter((r) => r.share > 0).slice(0, 10);
    need(rows.length >= 3, "no most-read list yet");
    return { shape: "ranked-items", rows, fields: ranked("the Wikipedia article", "page views in one day", "views", "count"),
      title: `${rows[0].country} was the most-read page on English Wikipedia yesterday, with ${Math.round(rows[0].share / 1000)} thousand views`,
      subtitle: `Page views of the ten most-read English Wikipedia articles, ${iso(y)}`, howToRead: "Each bar is one article; its length is how many times it was read.",
      source: src("Wikimedia featured feed: most read", "Wikimedia Foundation", "https://api.wikimedia.org/wiki/Feed_API/Reference/Featured_content", "CC BY-SA 4.0", day) };
  } };

const ordinal = (c: number) => `${c}${c % 100 >= 11 && c % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[c % 10] || "th"}`;
const wikiDay: Feed = { id: "wikipedia-on-this-day", title: "On this day in history, by century", shape: "ranked-items",
  urls: (day) => [`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${p2(day.getUTCMonth() + 1)}/${p2(day.getUTCDate())}`],
  parse: ([j], day) => {
    const by = new Map<string, number>(); let n = 0;
    for (const e of (j.selected || []) as any[]) { const y = +e.year; if (!isFinite(y) || y < 1) continue; n++; const k = `${ordinal(Math.floor((y - 1) / 100) + 1)} century`; by.set(k, (by.get(k) || 0) + 1); }
    const rows = bars([...by].map(([country, share]) => ({ country, share }))).slice(0, 10);
    need(n >= 8 && rows.length >= 3, "too few events");
    const d = `${day.getUTCDate()} ${day.toLocaleString("en-US", { month: "long", timeZone: "UTC" })}`;
    return { shape: "ranked-items", rows, fields: ranked("the century", "events Wikipedia selects for this date", "events", "count"),
      title: `Of ${n} events Wikipedia remembers for ${d}, ${rows[0].share} fall in the ${rows[0].country}`,
      subtitle: `Events selected for ${d}, by century`, howToRead: "Each bar is one century; its length is how many of today's anniversaries happened then.",
      source: src("Wikimedia featured feed: on this day", "Wikimedia Foundation", "https://api.wikimedia.org/wiki/Feed_API/Reference/Featured_content", "CC BY-SA 4.0", day) };
  } };

const hn: Feed = { id: "hacker-news", title: "Hacker News front page", shape: "ranked-items",
  urls: () => ["https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30"],
  parse: ([j], day) => {
    const rows = bars(((j.hits || []) as any[]).filter((h) => h.title && isFinite(h.points)).map((h) => ({ country: clip(String(h.title)), share: h.points as number }))).slice(0, 10);
    need(rows.length >= 5, "short front page");
    const total = rows.reduce((a, r) => a + r.share, 0);
    return { shape: "ranked-items", rows, fields: ranked("the story", "points (upvotes)", "points", "count"),
      title: `“${rows[0].country}” leads Hacker News with ${num(rows[0].share)} points; the top ten share ${num(total)}`,
      subtitle: "The ten highest-scoring stories on the Hacker News front page", howToRead: "Each bar is one story; its length is the votes it has.",
      source: src("HN Search API (front page)", "Algolia / Y Combinator", "https://hn.algolia.com/api", "Free, attribution", day) };
  } };

// ---------------------------------------------------------------- money

const COINS = ["bitcoin", "ethereum", "ripple", "solana", "dogecoin"];
const cryptoCap: Feed = { id: "crypto-market-cap", title: "Biggest cryptocurrencies", shape: "ranked-items",
  urls: () => ["https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10"],
  parse: ([j], day) => {
    const rows = ((j as any[]) || []).filter((c) => c.market_cap > 0).map((c) => ({ country: String(c.name), share: Math.round(c.market_cap / 1e9) })).slice(0, 10);
    need(rows.length >= 5, "short market list");
    const total = rows.reduce((a, r) => a + r.share, 0), top = rows[0];
    return { shape: "ranked-items", rows, fields: ranked("the coin", "market value, billion US dollars", "$bn", "count"),
      title: `${top.country} is ${Math.round((top.share / total) * 100)}% of the top ten cryptocurrencies, worth $${num(top.share)} billion of $${num(total)} billion`,
      subtitle: "Market value of the ten largest cryptocurrencies, billion US dollars", howToRead: "Each bar is one coin; its length is what all of it is worth.",
      source: src("CoinGecko markets API", "CoinGecko", "https://www.coingecko.com/en/api", "Free, attribution", day) };
  } };

const cryptoWeek: Feed = { id: "crypto-week", title: "A week of crypto prices", shape: "series-over-time",
  urls: () => [`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COINS.join(",")}&sparkline=true`],
  parse: ([j], day) => {
    const series = ((j as any[]) || []).map((c) => { const s = ((c.sparkline_in_7d?.price || []) as number[]).filter((_, i, a) => i % 4 === 0 || i === a.length - 1); const b = s[0]; return { name: String(c.name), values: s.map((v) => r1((v / b) * 100)) }; }).filter((s) => s.values.length >= 12 && s.values.every(isFinite));
    need(series.length >= 4, "short sparkline");
    const n = Math.min(...series.map((s) => s.values.length)); series.forEach((s) => (s.values = s.values.slice(-n)));
    const end = series.map((s) => ({ name: s.name, v: s.values[n - 1] })).sort((a, b) => b.v - a.v), up = end[0], down = end[end.length - 1];
    const word = (v: number) => (v >= 100 ? `up ${Math.round(v - 100)}%` : `down ${Math.round(100 - v)}%`);
    return { shape: "series-over-time", rows: { years: Array.from({ length: n }, (_, i) => i), series },
      title: `Over the past week ${up.name} is ${word(up.v)} and ${down.name} is ${word(down.v)}`,
      subtitle: "Price of five big coins over seven days, 100 = a week ago", howToRead: "Each line is one coin's price, rescaled so every coin starts at 100 a week ago.",
      fields: lines("time steps through the last seven days, oldest first", "step", "price, 100 = the price seven days ago", "index", "decimal"),
      hints: { focus: up.name, picks: series.map((s) => s.name).join(", ") },
      source: src("CoinGecko markets API (7-day sparkline)", "CoinGecko", "https://www.coingecko.com/en/api", "Free, attribution", day) };
  } };

const MONEY = ["EUR", "GBP", "JPY", "CHF", "CAD", "AUD"];
const fx: Feed = { id: "exchange-rates", title: "The dollar against six currencies", shape: "series-over-time",
  urls: (day) => [`https://api.frankfurter.dev/v1/${iso(new Date(day.getTime() - 35 * 864e5))}..?base=USD&symbols=${MONEY.join(",")}`],
  parse: ([j], day) => {
    const dates = Object.keys(j.rates || {}).sort().slice(-24); need(dates.length >= 12, "short rate history");
    const series = MONEY.map((m) => { const raw = dates.map((d) => j.rates[d][m]); return { name: m, values: raw.map((v: number) => r1((v / raw[0]) * 100)) }; }).filter((s) => s.values.every(isFinite));
    need(series.length >= 4, "missing currencies");
    const end = series.map((s) => ({ name: s.name, v: s.values[s.values.length - 1] })).sort((a, b) => b.v - a.v), up = end[0], down = end[end.length - 1];
    const word = (v: number) => `${v >= 100 ? "up" : "down"} ${Math.abs(v - 100).toFixed(1)}%`;
    return { shape: "series-over-time", rows: { years: dates.map((_, i) => i), series },
      title: `Since ${dates[0]} the dollar is ${word(up.v)} against the ${up.name} and ${word(down.v)} against the ${down.name}`,
      subtitle: `US dollar in six currencies, ${dates[0]} to ${dates[dates.length - 1]}, 100 = the first day`, howToRead: "Each line is the dollar's value in one currency, rescaled so every line starts at 100.",
      fields: lines("trading days since the first date shown", "day", "dollar value in this currency, 100 = the first day", "index", "decimal"),
      hints: { focus: up.name, picks: series.map((s) => s.name).join(", ") },
      source: src("Frankfurter exchange rates (European Central Bank reference rates)", "Frankfurter / ECB", "https://frankfurter.dev/", "Free, no key", day) };
  } };

export const FEEDS: Feed[] = [quakes, temperature, wikiRead, wikiDay, eonet, hn, cryptoCap, cryptoWeek, fx, airDay, airNow, tides, waves, daylight, gusts];
