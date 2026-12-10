import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { id: string; name: string; v: (number | null)[] };
type Data = { years: (number | string)[]; rows: Row[] };

// The base map is drawn in the colours of the real world (sea, shallows, forest, desert, ice), pale enough that the data's
// one ink stands out. They are physical colours, not categories, so they are fixed here as oklch, one set per paper.
const terrain = (dark: boolean) => (dark
  ? { sea: "oklch(0.29 0.035 238)", shallow: "oklch(0.33 0.04 230)", wave: "oklch(0.45 0.05 235)", coast: "oklch(0.55 0.05 235)", north: "oklch(0.36 0.04 155)", temperate: "oklch(0.38 0.045 135)", tropic: "oklch(0.36 0.05 150)", arid: "oklch(0.40 0.025 95)", ice: "oklch(0.62 0.012 230)", border: "oklch(0.24 0.02 150)" }
  : { sea: "oklch(0.905 0.035 228)", shallow: "oklch(0.945 0.025 215)", wave: "oklch(0.76 0.05 232)", coast: "oklch(0.62 0.06 235)", north: "oklch(0.86 0.05 155)", temperate: "oklch(0.895 0.06 130)", tropic: "oklch(0.84 0.07 148)", arid: "oklch(0.905 0.05 82)", ice: "oklch(0.985 0.004 230)", border: "oklch(0.70 0.04 140)" });
// Countries that are mostly desert get sand instead of green (base map only; the data never depends on it).
const ARID = new Set(["012", "434", "818", "478", "466", "562", "148", "729", "732", "682", "887", "512", "784", "634", "414", "368", "400", "364", "004", "586", "795", "860", "398", "496", "036", "516", "072", "706", "262", "232", "376", "760"]);
const ICE = new Set(["304"]); // Greenland
// A seeded random, so the sea's waves sit in the same places on every visit.
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx: Ctx) => {
  const D = ctx.data as Data, years = D.years, last = years.length - 1, by = new Map(D.rows.map((r) => [r.id, r]));
  const fv = num(ctx, "v"), all = D.rows.flatMap((r) => r.v.filter((x): x is number => x != null));
  // the line a place crosses: hints.mark, or else a round number near the top quarter of the last year's values
  const lastVals = D.rows.map((r) => r.v[last]).filter((x): x is number => x != null);
  const q = d3.quantile(lastVals.slice().sort(d3.ascending), 0.75) ?? d3.max(all) ?? 1;
  const mark = hint<number>(ctx, "mark") ?? (q > 0 ? +d3.tickStep(0, q, 2).toPrecision(2) : 1);
  const at = (v: number | null | undefined) => v != null && v >= mark;
  // up to three steps: the line, twice it and four times it, keeping only the steps the data reaches (a share stops at 100%)
  const top = Math.min(d3.max(all) ?? mark, fv.format === "percent" ? 100 : Infinity);
  const tiers = [mark, mark * 2, mark * 4].filter((t, k) => k === 0 || t <= top), tier = (v: number) => d3.bisectRight(tiers, v) - 1;
  const dark = (d3.hsl(ctx.tokens.surface || "white").l || 1) < 0.45, C = terrain(dark);
  // three steps of one ink: softer at the line, full at twice it, strongest at four times it
  const lit = (t: number) => (tiers.length === 1 ? ctx.ink(1) : t === 0 ? `color-mix(in oklab, ${ctx.ink(1)} 62%, var(--surface))` : t === 1 ? ctx.ink(1) : `color-mix(in oklab, ${ctx.ink(1)} 72%, var(--fg))`);
  const count = (i: number) => D.rows.filter((r) => at(r.v[i])).length;
  const counts = years.map((_y, i) => count(i)), withData = (i: number) => D.rows.filter((r) => r.v[i] != null).length;
  const firstAt = (r: Row) => { const i = r.v.findIndex(at); return i < 0 ? null : years[i]; };
  const mk = fv.short(mark), mkWords = `${mk} or more`;

  // layout: the map, then a strip with the big count and one bar per year
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, MH = narrow ? 176 : 300;
  const H = narrow ? fillH(ctx, W, MH + 190, MH + 340) : MH + 96, g = ctx.svg(W, H);
  const countries = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const fc = { type: "FeatureCollection", features: countries } as any;
  const proj = d3.geoEqualEarth().fitExtent([[4, 6], [W - 4, MH - 2]], fc), path = d3.geoPath(proj);
  const coast = mesh(world as any, (world as any).objects.countries, (a: any, b: any) => a === b && a.id !== "010");
  const borders = mesh(world as any, (world as any).objects.countries, (a: any, b: any) => a !== b);
  const ys = (lat: number) => proj([0, lat])![1];
  const uid = `sa-${Math.round(Math.random() * 1e9)}`;

  // the sea: a rounded sheet of water inside the map's outline, its shallows a pale band along every coast, and small waves
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", C.sea).style("stroke", C.coast).attr("stroke-width", 0.8).style("opacity", 0.95);
  g.append("path").attr("d", path(d3.geoGraticule().step([30, 30])()) ?? "").style("fill", "none").style("stroke", C.wave).attr("stroke-width", 0.4).attr("stroke-dasharray", "2 4").style("opacity", 0.5);
  const rand = rng(7), waves = g.append("g").style("pointer-events", "none");
  for (let k = 0, placed = 0; k < 900 && placed < (narrow ? 30 : 70); k++) {
    const x = 10 + rand() * (W - 20), y = 10 + rand() * (MH - 20);
    // a wave sits in open water: its point and four points around it are all sea, inside the map's outline
    const pts = [[0, 0], [-12, 0], [12, 0], [0, -8], [0, 8]].map(([a, b]) => proj.invert!([x + a, y + b]));
    if (pts.some((ll) => !ll || !isFinite(ll[0]) || Math.abs(ll[0]) > 179 || countries.some((f: any) => d3.geoContains(f, ll)))) continue;
    const o = proj(pts[0]!); if (!o || Math.hypot(o[0] - x, o[1] - y) > 0.5) continue;
    waves.append("path").attr("d", `M${x - 6},${y} q3,-3 6,0 t6,0`).style("fill", "none").style("stroke", C.wave).attr("stroke-width", 0.9).attr("stroke-linecap", "round"); placed++;
  }
  g.append("path").attr("d", path(coast) ?? "").style("fill", "none").style("stroke", C.shallow).attr("stroke-width", narrow ? 4 : 6).attr("stroke-linejoin", "round");

  // the land: forest by latitude (ice at the poles, deeper green in the tropics), sand for the desert countries
  const grad = g.append("defs").append("linearGradient").attr("id", `${uid}-lat`).attr("gradientUnits", "userSpaceOnUse").attr("x1", 0).attr("x2", 0).attr("y1", ys(84)).attr("y2", ys(-58));
  const stops: [number, string][] = [[84, C.ice], [73, C.ice], [66, C.north], [52, C.north], [40, C.temperate], [18, C.temperate], [6, C.tropic], [-8, C.tropic], [-24, C.temperate], [-46, C.temperate], [-58, C.ice]];
  stops.forEach(([lat, c]) => grad.append("stop").attr("offset", (ys(lat) - ys(84)) / (ys(-58) - ys(84))).attr("stop-color", c));
  const base = (f: any) => (ICE.has(f.id) ? C.ice : ARID.has(f.id) ? C.arid : `url(#${uid}-lat)`);
  let yi = last;
  const fill = (f: any) => { const v = by.get(f.id)?.v[yi]; return at(v) ? lit(tier(v!)) : base(f); };
  const land = g.append("g").selectAll("path").data(countries).join("path").attr("d", path as any).style("fill", fill).style("stroke", "none");
  g.append("path").attr("d", path(borders) ?? "").style("fill", "none").style("stroke", C.border).attr("stroke-width", 0.5).attr("stroke-dasharray", "1.2 2").style("pointer-events", "none");
  g.append("path").attr("d", path(coast) ?? "").style("fill", "none").style("stroke", C.coast).attr("stroke-width", 0.7).style("pointer-events", "none");

  // the atlas's furniture: ocean names, a compass rose, the year in a cartouche
  if (!narrow) {
    const seaName = (name: string, lon: number, lat: number) => { const p = proj([lon, lat])!; g.append("text").attr("x", p[0]).attr("y", p[1]).attr("text-anchor", "middle").style("font-size", "9.5px").style("font-style", "italic").style("letter-spacing", "0.28em").style("fill", C.coast).style("opacity", 0.85).style("pointer-events", "none").text(name); };
    seaName("PACIFIC  OCEAN", -140, 2); seaName("ATLANTIC", -42, 14); seaName("INDIAN  OCEAN", 72, -40);
  }
  const rp = proj([-18, -46])!, rose = g.append("g").attr("transform", `translate(${rp[0]},${rp[1]})`).style("pointer-events", "none");
  const rs = narrow ? 0.7 : 1;
  rose.append("circle").attr("r", 13 * rs).style("fill", "none").style("stroke", C.coast).attr("stroke-width", 0.6).style("opacity", 0.7);
  rose.append("path").attr("d", `M0,${-19 * rs} L${3.5 * rs},0 L0,${19 * rs} L${-3.5 * rs},0Z`).style("fill", C.shallow).style("stroke", C.coast).attr("stroke-width", 0.7);
  rose.append("path").attr("d", `M${-19 * rs},0 L0,${3 * rs} L${19 * rs},0 L0,${-3 * rs}Z`).style("fill", "none").style("stroke", C.coast).attr("stroke-width", 0.6);
  rose.append("text").attr("y", -22 * rs).attr("text-anchor", "middle").style("font-size", "9px").style("font-weight", 700).style("fill", C.coast).text("N");
  const yp = proj([-150, -40])!;
  const yr = g.append("text").attr("class", "big").attr("x", narrow ? 6 : yp[0]).attr("y", narrow ? MH - 6 : yp[1] + 12).attr("text-anchor", narrow ? "start" : "middle").style("font-size", narrow ? "24px" : "32px").style("font-style", "italic").style("pointer-events", "none");

  // newly crossed places send out a ring (the only glowing thing, and only while it moves)
  const rings = g.append("g").style("pointer-events", "none");
  const centre = new Map<string, [number, number]>();
  countries.forEach((f: any) => { let geo = f.geometry; if (geo.type === "MultiPolygon") { const big = d3.greatest(geo.coordinates as any[], (p) => d3.geoArea({ type: "Polygon", coordinates: p } as any)); geo = { type: "Polygon", coordinates: big }; } const c = path.centroid(geo); if (isFinite(c[0])) centre.set(f.id, c as [number, number]); });
  const pulse = (ids: string[], ms: number) => {
    if (ctx.reduced || !ms) return;
    ids.slice(0, 30).forEach((id, k) => { const c = centre.get(id); if (!c) return;
      rings.append("circle").attr("cx", c[0]).attr("cy", c[1]).attr("r", 1.5).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 1.6)
        .style("filter", `drop-shadow(0 0 3px ${ctx.ink(1)})`).transition().delay(k * 25).duration(ms).ease(d3.easeCubicOut).attr("r", narrow ? 11 : 16).attr("stroke-width", 0.4).style("opacity", 0).remove();
      rings.append("circle").attr("cx", c[0]).attr("cy", c[1]).attr("r", 2.4).style("fill", ctx.ink(1)).style("filter", `drop-shadow(0 0 4px ${ctx.ink(1)})`)
        .transition().delay(k * 25 + ms * 0.4).duration(ms * 0.6).style("opacity", 0).remove(); });
  };
  const newly = (i: number) => (i < 1 ? [] : D.rows.filter((r) => at(r.v[i]) && !at(r.v[i - 1])).map((r) => r.id));

  const info = (f: any) => { const r = by.get(f.id); if (!r) return { label: f.properties?.name ?? "", value: "no data", note: "" };
    const v = r.v[yi], fa = firstAt(r);
    return { label: r.name, value: v == null ? `no data for ${years[yi]}` : `${fv(v)} in ${years[yi]}`, note: fa == null ? `not yet at ${mk}` : `first at ${mk} in ${fa}` }; };
  bind(ctx, land, info, (f: any) => { const v = by.get(f.id)?.v[yi]; return at(v) ? tier(v!) + 1 : 0; });

  // the strip: the big count for the year, a small key, and a bar per year (the year shown in ink)
  const sy = MH + (narrow ? 14 : 8), big = g.append("text").attr("class", "big").attr("x", narrow ? 4 : 8).attr("y", sy + (narrow ? 40 : 44)).style("font-size", narrow ? "44px" : "48px").style("fill", ctx.ink(1));
  const cap = g.append("text").attr("class", "lab").attr("x", narrow ? 4 : 8).attr("y", sy + (narrow ? 60 : 64)).style("font-size", "12px");
  const cap2 = g.append("text").attr("class", "v").attr("x", narrow ? 4 : 8).attr("y", sy + (narrow ? 76 : 80)).style("font-size", "11px");
  const kw = 50;
  const key = g.append("g").attr("transform", `translate(${narrow ? 150 : 176},${sy + (narrow ? 20 : 22)})`);
  const keyItems = [{ c: `url(#${uid}-lat)`, t: `under ${mk}` }, ...tiers.map((t, k) => ({ c: lit(k), t: `${fv.short(t)}+` }))];
  const ki = key.selectAll("g").data(keyItems).join("g").attr("transform", (_d, k) => `translate(${narrow ? (k % 2) * 92 : k * kw + (k ? 14 : 0)},${narrow ? Math.floor(k / 2) * 18 : 0})`);
  ki.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", (d) => (d.c.startsWith("url") ? C.temperate : d.c));
  ki.append("text").attr("x", 14).style("font-size", "10.5px").text((d) => d.t);
  // bars: one per year, height = places at or above the line
  const bx0 = narrow ? 8 : 176, bx1 = W - 6, bTop = sy + (narrow ? 104 : 34), bBot = narrow ? H - 22 : H - 16;
  const x = d3.scaleBand<number>().domain(d3.range(years.length)).range([bx0, bx1]).padding(0.25), hy = d3.scaleLinear().domain([0, d3.max(counts) || 1]).range([bBot, bTop]);
  const bars = g.append("g").selectAll("rect").data(d3.range(years.length)).join("rect").attr("x", (i) => x(i)!).attr("width", x.bandwidth()).attr("rx", Math.min(2, x.bandwidth() / 3))
    .attr("y", (i) => Math.min(hy(counts[i]), bBot - 1)).attr("height", (i) => Math.max(1, bBot - hy(counts[i])));
  bars.style("cursor", "pointer");
  g.append("text").attr("class", "v").attr("x", bx0).attr("y", bBot + 13).style("font-size", "10.5px").text(String(years[0]));
  g.append("text").attr("class", "v").attr("x", bx1).attr("y", bBot + 13).attr("text-anchor", "end").style("font-size", "10.5px").text(String(years[last]));
  if (narrow) g.append("text").attr("class", "v").attr("x", bx0 - (narrow ? 0 : 6)).attr("y", narrow ? bTop - 6 : bTop + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").text(narrow ? `countries at ${mkWords}, by year` : "");
  bind(ctx, bars, (i) => ({ label: String(years[i]), value: `${counts[i]} at ${mkWords}`, note: newly(i).length ? `${newly(i).length} new: ${newly(i).slice(0, 3).map((id) => by.get(id)!.name).join(", ")}${newly(i).length > 3 ? "…" : ""}` : `${withData(i)} with data` }), (i) => i);
  bars.on("click.y", (_e, i) => draw(i, dur(ctx, 400), true));

  const draw = (i: number, t = 0, rings = false) => {
    yi = i;
    land.interrupt().transition().duration(t).style("fill", fill);
    bars.style("fill", (j) => (j === i ? ctx.ink(1) : j < i ? "var(--muted)" : "var(--rest)")).style("opacity", (j) => (j === i ? 1 : j < i ? 0.55 : 0.6));
    yr.text(String(years[i])); big.text(String(counts[i]));
    cap.text(`countries at ${mkWords}, ${years[i]}`); cap2.text(`of ${withData(i)} with data`);
    if (rings) pulse(newly(i), dur(ctx, 900));
  };
  draw(last);
  ctx.play(years.length, (i) => { draw(i, dur(ctx, 350), true); ctx.sound.step();
    const n = newly(i); ctx.detail({ label: String(years[i]), value: `${counts[i]} countries at ${mkWords}`, note: n.length ? `${n.length} new: ${n.slice(0, 3).map((id) => by.get(id)!.name).join(", ")}${n.length > 3 ? "…" : ""}` : `${withData(i)} with data` }); }, years.map(String));
  // on arrival: one run from the year before the first crossing to the last year, each new place sending out a ring
  const timers: d3.Timer[] = [];
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    const s = Math.max(0, counts.findIndex((n) => n > 0) - 1), step = 300;
    ctx.sound.appear();
    for (let i = s; i <= last; i++) timers.push(d3.timeout(() => { draw(i, 220, true); if (newly(i).length) ctx.sound.tap((i - s) / Math.max(1, last - s)); if (i === last) ctx.sound.done(); }, (i - s) * step + 200));
  });
  return () => { timers.forEach((t) => t.stop()); rings.selectAll("*").interrupt(); land.interrupt(); };
};
export default render;
