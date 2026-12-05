import * as d3 from "d3";
import { feature, mesh } from "topojson-client";
import us from "us-atlas/states-albers-10m.json";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow, hint } from "../../../lib/kit";
import { fieldOf } from "../../../lib/fmt";

// city = each spike's label (st an optional note after it), p2025 = its height, p2020 an optional baseline that colours it
// by rise or fall; lat/lon place it. The US map only when every point is in the US, else a world or regional map fitted to them
type City = { city: string; st?: string; p2025: number; p2020?: number; lat: number; lon: number };
const has = (v: unknown) => v != null && v !== "";

// how far (px at us-atlas's scale, about 4.6 km each) a point geoAlbersUsa draws lies outside the nation's outline: 0 inside,
// Infinity when it can't draw it (another continent)
const usShape = (() => { const fc: any = feature(us as any, (us as any).objects.nation), g = (fc.features ? fc.features[0] : fc).geometry;
  const rings: [number, number][][] = (g.type === "MultiPolygon" ? g.coordinates : [g.coordinates]).map((p: any) => p[0]);
  const gap = (p: [number, number]) => Math.sqrt(d3.min(rings, (r) => d3.min(r, (a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return (a[0] + t * dx - p[0]) ** 2 + (a[1] + t * dy - p[1]) ** 2; })) ?? Infinity);
  const albers = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
  return (lon: number, lat: number) => { const p = albers([lon, lat]) as [number, number] | null; return !p ? Infinity : rings.some((r) => d3.polygonContains(r, p)) ? 0 : gap(p); };
})();

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): the map full width with the three tallest named, a one-line key, then the ten biggest cities as a list
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, k = W / 975, MH = 610 * k, NL = Math.min(10, (ctx.data as City[]).length), LT = MH + 74, RH = narrow ? fillRow(ctx, W, NL, LT + 46, 32, 56) : 0;
  const g = ctx.svg(W, narrow ? LT + 40 + NL * RH + 6 : MH + 74).append("g").attr("transform", "translate(0,40)"); // headroom for the tallest spikes
  const D = ctx.data as City[], off = D.map((c) => usShape(+c.lon, +c.lat)),
    // the US map when every point is in or near the US (a coast city, a rounded coordinate: within 15 px) and nearly all (90%) are on land
    inUS = off.every((x) => x < 15) && off.filter((x) => x < 1.5).length >= 0.9 * D.length, mh = MH - 4;
  let proj: (p: [number, number]) => [number, number] | null;
  if (inUS) {
    // us-atlas's Albers files are pre-projected with geoAlbersUsa scale 1300; scale both to the card
    proj = d3.geoAlbersUsa().scale(1300 * k).translate([487.5 * k, 305 * k]);
    const path = d3.geoPath(d3.geoTransform({ point(x, y) { this.stream.point(x * k, y * k); } }));
    g.append("path").attr("d", path(feature(us as any, (us as any).objects.nation) as any)!).style("fill", "var(--hl)");
    g.append("path").attr("d", path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  } else {
    // elsewhere: the world when the points span most of it, else an equal-area conic around their region (padded, at least 12° across)
    const [x0, x1] = d3.extent(D, (c) => +c.lon) as [number, number], [y0, y1] = d3.extent(D, (c) => +c.lat) as [number, number];
    const px = Math.max(6 - (x1 - x0) / 2, (x1 - x0) * 0.08), py = Math.max(6 - (y1 - y0) / 2, (y1 - y0) * 0.1);
    const box = { type: "MultiPoint", coordinates: d3.range(0, 1.01, 0.25).flatMap((t) => [[x0 - px + t * (x1 - x0 + 2 * px), Math.max(-85, y0 - py)], [x0 - px + t * (x1 - x0 + 2 * px), Math.min(85, y1 + py)]]) } as any;
    const p = x1 - x0 > 150 ? d3.geoEqualEarth().fitExtent([[4, 4], [W - 4, mh]], { type: "Sphere" } as any)
      : d3.geoConicEqualArea().rotate([-(x0 + x1) / 2, 0]).parallels([y0 + (y1 - y0) / 6, y1 - (y1 - y0) / 6]).fitExtent([[6, 50], [W - 6, mh]], box);
    p.clipExtent([[0, -40], [W, MH]]); proj = p;
    const path = d3.geoPath(p), sphere = d3.geoPath(p)({ type: "Sphere" } as any);
    if (x1 - x0 > 150 && sphere) g.append("path").attr("d", sphere).style("fill", "none").style("stroke", "var(--line)");
    g.append("path").attr("d", path(feature(world as any, (world as any).objects.land ?? (world as any).objects.countries) as any)!).style("fill", "var(--hl)");
    g.append("path").attr("d", path(mesh(world as any, (world as any).objects.countries, (a: any, b: any) => a !== b) as any)!).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 0.6);
  }
  const base = D.some((c) => has(c.p2020)); // without a baseline every spike takes the first ink and the key says what height is
  const cities = D.map((c) => { const p = proj([+c.lon, +c.lat]); return p ? { ...c, x: p[0], y: p[1], grew: !base || !has(c.p2020) || c.p2025 >= +c.p2020! } : null; }).filter(Boolean) as (City & { x: number; y: number; grew: boolean })[];
  cities.sort((a, b) => a.y - b.y); // north first, so southern spikes sit in front
  // off the US map a tall spike may stand near the top edge: shorten all spikes so every one (and its name) stays in the frame
  const hiV = d3.max(cities, (c) => c.p2025) || 1, room = inUS ? Infinity : d3.min(cities, (c) => ((c.y + 26) * hiV) / (c.p2025 || 1e-9)) ?? Infinity;
  const h = d3.scaleLinear().domain([0, hiV]).range([0, Math.min(narrow ? 90 : 150, Math.max(20, room))]), w = narrow ? 2.4 : 3.2;
  const spike = (c: { x: number; y: number; p2025: number }, s = 1) => `M${c.x - w},${c.y}L${c.x},${c.y - h(c.p2025) * s}L${c.x + w},${c.y}`;
  const sp = g.append("g").selectAll("path").data(cities).join("path").attr("d", (c) => spike(c))
    .style("fill", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).style("fill-opacity", 0.4).style("stroke", (c) => (c.grew ? ctx.ink(0) : ctx.ink(3))).attr("stroke-width", 0.8).attr("stroke-linejoin", "round");
  const f = num(ctx, "p2025");
  const pct = (c: City) => ((c.p2025 / +c.p2020! - 1) * 100), name = (c: City) => (has(c.st) ? `${c.city}, ${c.st}` : String(c.city));
  const info = (c: City) => ({ label: name(c), value: f(c.p2025), ...(has(c.p2020) && +c.p2020! > 0 ? { note: `${pct(c) >= 0 ? "+" : ""}${pct(c).toFixed(1)}% from ${f.short(+c.p2020!)}` } : {}) });
  bind(ctx, sp, info, (c) => (c.grew ? 4 : 1));
  sp.on("pointerenter.lift", function () { d3.select(this).style("fill-opacity", 0.9).raise(); }).on("pointerleave.lift", function () { d3.select(this).style("fill-opacity", 0.4); });
  // the five tallest, named at their tips
  const top = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, narrow ? 2 : 5);
  g.append("g").style("pointer-events", "none").selectAll("text").data(top).join("text").attr("class", "lab").attr("x", (c) => c.x).attr("y", (c) => c.y - h(c.p2025) - 5).attr("text-anchor", "middle")
    .style("font-size", narrow ? "11px" : "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((c) => c.city);
  // the key's words: hints up/down/from/noun ("grew", "shrank", "2020", "cities"), else "rose"/"fell", the baseline field's year, "places"
  const H_ = (k: string) => hint<string>(ctx, k), n = cities.filter((c) => c.grew).length, noun = H_("noun") ?? "places";
  const from = H_("from") ?? (fieldOf(ctx.meta, "p2020") as { description?: string } | undefined)?.description?.match(/\b(1[5-9]|2\d)\d\d\b/)?.[0], up = H_("up") ?? "rose", down = H_("down") ?? "fell";
  const keys: [string, number][] = base ? [[narrow ? `${up} (${n})` : `${up}${from ? ` since ${from}` : ""} (${n} ${noun})`, 0], [`${down} (${cities.length - n})`, 3]]
    : [[`${H_("height") ?? `height: ${f.unit || "value"}`} (${cities.length} ${noun})`, 0]];
  const key = g.append("g").attr("transform", `translate(8,${MH + 22})`).selectAll("g").data(keys).join("g").attr("transform", (_d, i) => `translate(${i * (narrow ? 130 : 190)},0)`);
  key.append("path").attr("d", `M0,2L${w},-12L${w * 2},2`).style("fill", (d) => ctx.ink(d[1])).style("fill-opacity", 0.5).style("stroke", (d) => ctx.ink(d[1]));
  key.append("text").attr("class", "lab").attr("x", 14).attr("y", 1).style("font-size", "11px").text((d) => d[0]);
  const rank = cities.slice().sort((a, b) => b.p2025 - a.p2025).slice(0, 20);
  if (narrow) phoneList(ctx, g, rank.slice(0, NL), { y: LT, W, RH, head: H_("listHead") ?? `The ${["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][NL] || NL} biggest`, name, v: (c) => c.p2025, text: (c) => f.short(c.p2025), fill: (c) => ctx.ink(c.grew ? 0 : 3), info });
  ctx.onEnter(() => {
    // spikes rise west to east, like a sunrise in reverse
    sp.attr("d", (c) => spike(c, 0)).transition().delay((c) => (c.x / W) * dur(ctx, 1200)).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("d", (c) => spike(c));
    ctx.sound.whoosh();
  });
};
export default render;
