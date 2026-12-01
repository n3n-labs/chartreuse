import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { id: string; name: string; v: (number | null)[] };
type Data = { years: number[]; rows: Row[] };
const BINS = [0, 20, 40, 60, 80, 100.01], NAMES = ["under 20%", "20–40%", "40–60%", "60–80%", "80%+"];
const shade = (ctx: Ctx, b: number) => `color-mix(in oklab, ${ctx.ink(2)} ${Math.round(14 + b * 21)}%, var(--surface))`;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, by = new Map(D.rows.map((r) => [r.id, r]));
  const W = 600, PW = 296, PH = 150, GAP = 8, TOP = 26, g = ctx.svg(W, 2 * (PH + TOP) + GAP + 40);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 2], [PW - 2, PH - 2]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  const shapes = land.map((f: any) => ({ f, d: path(f)! }));
  const bin = (v: number) => d3.bisectRight(BINS, v) - 1;
  const fill = (f: any, y: number) => { const v = by.get(f.id)?.v[y]; return v == null ? "var(--hl)" : shade(ctx, bin(v)); };
  const panels = g.selectAll("g.p").data(D.years).join("g").attr("class", "p").attr("transform", (_y, i) => `translate(${(i % 2) * (PW + GAP)},${Math.floor(i / 2) * (PH + TOP + GAP)})`);
  panels.append("text").attr("class", "big").attr("y", 18).style("font-size", "18px").text((y) => y);
  panels.append("text").attr("class", "v").attr("x", PW).attr("y", 17).attr("text-anchor", "end").style("font-size", "10.5px")
    .text((_y, i) => { const v = D.rows.map((r) => r.v[i]).filter((x): x is number => x != null); return `${v.filter((x) => x > 50).length} of ${v.length} over half online`; });
  const maps = panels.append("g").attr("transform", `translate(0,${TOP})`);
  const cells = maps.selectAll("path").data((_y, i) => shapes.map((s: any) => ({ ...s, y: i }))).join("path").attr("d", (s: any) => s.d)
    .style("fill", (s: any) => fill(s.f, s.y)).style("stroke", "var(--surface)").attr("stroke-width", 0.3);
  const info = (s: any) => { const r = by.get(s.f.id); return r ? { label: r.name, value: `${r.v[s.y] ?? "–"}% online in ${D.years[s.y]}`, note: D.years.map((y, i) => `${y}: ${r.v[i] ?? "–"}%`).join(" · ") } : { label: s.f.properties.name, value: "no data", note: "" }; };
  bind(ctx, cells, info, (s: any) => s.y + 1);
  // hovering one country rings it in all four maps
  const ring = (id: string | null) => cells.style("stroke", (s: any) => (s.f.id === id ? "var(--fg)" : "var(--surface)")).attr("stroke-width", (s: any) => (s.f.id === id ? 1.2 : 0.3));
  cells.on("pointerenter.ring", (_e, s: any) => ring(s.f.id)).on("pointerleave.ring", () => ring(null));
  // key
  const ky = 2 * (PH + TOP) + GAP + 26, kx = (W - 5 * 74) / 2 + 40;
  g.append("text").attr("x", kx - 8).attr("y", ky + 3).attr("text-anchor", "end").style("font-size", "10.5px").text("share using the internet");
  const k = g.append("g").selectAll("g").data(NAMES).join("g").attr("transform", (_n, i) => `translate(${kx + i * 74},${ky - 6})`);
  k.append("rect").attr("width", 70).attr("height", 10).attr("rx", 2).style("fill", (_n, i) => shade(ctx, i));
  k.append("text").attr("x", 35).attr("y", 22).attr("text-anchor", "middle").style("font-size", "10px").text((n) => n);
  ctx.play(D.years.length, (i) => { panels.style("opacity", (_y, j) => (j === i ? 1 : 0.3)); const v = D.rows.map((r) => r.v[i]).filter((x): x is number => x != null).sort(d3.ascending);
    ctx.detail({ label: `${D.years[i]}`, value: `half of countries above ${d3.median(v)!.toFixed(0)}% online`, note: `${v.filter((x) => x > 50).length} countries had most people online` }); }, D.years.map(String));
  ctx.onEnter(() => {
    // each year inks in after the one before, like pages turning
    cells.style("fill", "var(--hl)").transition().delay((s: any) => s.y * dur(ctx, 450)).duration(dur(ctx, 600)).style("fill", (s: any) => fill(s.f, s.y));
    D.years.forEach((_y, i) => d3.timeout(() => ctx.sound.tick(), i * dur(ctx, 450)));
  });
};
export default render;
