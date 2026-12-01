import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-50m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Storm = { id: string; name: string; pts: [number, number, number, string][] }; // lon, lat, wind (knots), yyyymmdd
const cat = (kt: number) => (kt >= 137 ? 5 : kt >= 113 ? 4 : kt >= 96 ? 3 : kt >= 83 ? 2 : kt >= 64 ? 1 : 0);
const CAT = ["tropical storm", "category 1", "category 2", "category 3", "category 4", "category 5"];
const day = (s: string) => new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const render: ChartRender = (ctx) => {
  const storms = (ctx.data as Storm[]).map((s) => { const peak = s.pts.reduce((a, b) => (b[2] > a[2] ? b : a)); return { ...s, peak, c: cat(peak[2]) }; });
  const W = 600, H = 370, g = ctx.svg(W, H + 30);
  const all = storms.flatMap((s) => s.pts.map((p) => [p[0], p[1]]));
  const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: all } as any), path = d3.geoPath(proj);
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 8).style("fill", "var(--hl)");
  const clipId = `rl-${Math.random().toString(36).slice(2, 8)}`;
  g.append("clipPath").attr("id", clipId).append("rect").attr("width", W).attr("height", H).attr("rx", 8);
  const map = g.append("g").attr("clip-path", `url(#${clipId})`);
  map.append("path").attr("d", path(feature(world as any, (world as any).objects.land) as any)!).style("fill", ctx.rest).style("opacity", 0.55);
  // stronger storms in stronger ink: category 5 in ink 3, hurricanes in ink 1, storms in ink 2
  const col = (c: number) => (c === 5 ? ctx.ink(3) : c >= 1 ? ctx.ink(1) : ctx.ink(2));
  const line = d3.line<[number, number, number, string]>().x((p) => proj([p[0], p[1]])![0]).y((p) => proj([p[0], p[1]])![1]).curve(d3.curveCatmullRom.alpha(0.5));
  const order = storms.slice().sort((a, b) => a.pts[0][3].localeCompare(b.pts[0][3]));
  const tracks = map.append("g").selectAll("path").data(order).join("path").attr("d", (s) => line(s.pts)).style("fill", "none").style("stroke", (s) => col(s.c))
    .attr("stroke-width", (s) => 1.4 + s.c * 0.55).attr("stroke-linecap", "round").style("opacity", 0.9);
  const hit = map.append("g").selectAll("path").data(order).join("path").attr("d", (s) => line(s.pts)).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 12);
  const info = (s: (typeof storms)[number]) => ({ label: `${s.c ? "Hurricane" : "Tropical Storm"} ${s.name}`, value: `peak ${s.peak[2]} knots, ${CAT[s.c]}`, note: `${day(s.pts[0][3])} to ${day(s.pts[s.pts.length - 1][3])}; peak on ${day(s.peak[3])}` });
  bind(ctx, hit, info, (s) => s.c);
  hit.on("pointerenter.f", (_e, s) => tracks.style("opacity", (t) => (t === s ? 1 : 0.2))).on("pointerleave.f", () => tracks.style("opacity", 0.9));
  // the three category 5 storms, marked and named at their peak
  const five = storms.filter((s) => s.c === 5);
  const pk = map.append("g").style("pointer-events", "none").selectAll("g").data(five).join("g").attr("transform", (s) => `translate(${proj([s.peak[0], s.peak[1]])})`);
  pk.append("circle").attr("r", 5).style("fill", "var(--surface)").style("stroke", ctx.ink(3)).attr("stroke-width", 2);
  // labels go left, right-below and right-above so the three peaks' names don't collide
  const off: Record<string, [number, number, string]> = { Melissa: [-9, 4, "end"], Erin: [9, 14, "start"], Humberto: [9, -7, "start"] };
  pk.append("text").attr("class", "lab").attr("x", (s) => (off[s.name] ?? [8])[0]).attr("y", (s) => (off[s.name] ?? [8, -6])[1]).attr("text-anchor", (s) => (off[s.name] ?? [8, -6, "start"])[2]).style("font-size", "11px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text((s) => `${s.name}, ${Math.round(s.peak[2] * 1.852)} km/h`);
  // key
  const key = g.append("g").attr("transform", `translate(6,${H + 20})`).selectAll("g").data([[`category 5 (${five.length})`, 5], [`hurricane (${storms.filter((s) => s.c >= 1 && s.c < 5).length})`, 1], [`tropical storm (${storms.filter((s) => !s.c).length})`, 0]] as [string, number][])
    .join("g").attr("transform", (_k, i) => `translate(${i * 150},0)`);
  key.append("line").attr("x2", 22).attr("y1", -4).attr("y2", -4).style("stroke", (k) => col(k[1])).attr("stroke-width", (k) => 1.4 + k[1] * 0.55).attr("stroke-linecap", "round");
  key.append("text").attr("class", "lab").attr("x", 28).style("font-size", "11px").text((k) => k[0]);
  const drawOn = (sel: d3.Selection<any, any, any, any>, stagger: number) => sel.each(function (this: SVGPathElement, _s: any, i: number) { const p = this, L = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * stagger).duration(dur(ctx, 1100)).ease(d3.easeSinInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
  ctx.play(order.length, (i) => { tracks.style("opacity", (_t, j) => (j < i ? 0.25 : j === i ? 1 : 0)); drawOn(tracks.filter((_t, j) => j === i), 0); ctx.detail(info(order[i])); if (order[i].c === 5) ctx.sound.chime(); }, order.map((s) => s.name));
  ctx.onEnter(() => {
    // the season replays: each storm is drawn in the order it formed
    drawOn(tracks, dur(ctx, 160));
    pk.style("opacity", 0).transition().delay(dur(ctx, 2600)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
