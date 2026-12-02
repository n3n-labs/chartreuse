import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-50m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { id: string; name: string; t: number };
type Data = { world: number; rows: Row[] };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): two shapes a row instead of four, each cell as tall as the height allows
  const D = ctx.data as Data, narrow = ctx.width < 520, NC = narrow ? 2 : 4, NR = Math.ceil(D.rows.length / NC), W = narrow ? 340 : 600, CW = W / NC;
  const CH = narrow ? fillRow(ctx, W, NR, NR * 44 + 8, 120, 200) : 150, g = ctx.svg(W, NR * (CH + 44) + 8);
  const feats = new Map((feature(world as any, (world as any).objects.countries) as any).features.map((f: any) => [f.id, f]));
  // each shape gets its own equal-area projection centred on itself, so shapes keep their true form
  const items = D.rows.map((r, i) => { const f: any = feats.get(r.id), [lon, lat] = d3.geoCentroid(f);
    const proj = d3.geoAzimuthalEqualArea().rotate([-lon, -lat]).scale(100).translate([0, 0]), a100 = d3.geoPath(proj).area(f);
    return { ...r, i, f, proj, a100, land: d3.geoArea(f) }; });
  const f = num(ctx, "t");
  let by: "coffee" | "land" = "coffee";
  // one px² per tonne (or per km² of land) for every shape, as large as it can be while every shape still fits its cell
  const target = () => { const v = (x: (typeof items)[number]) => (by === "coffee" ? x.t : x.land);
    const perUnit = d3.min(items, (x) => { const [[x0, y0], [x1, y1]] = d3.geoPath(d3.geoAzimuthalEqualArea().rotate(x.proj.rotate()).scale(100)).bounds(x.f), fit = Math.min((CW - 14) / (x1 - x0), (CH - 10) / (y1 - y0)); return (x.a100 * fit * fit) / v(x); })!;
    return (x: (typeof items)[number]) => 100 * Math.sqrt((perUnit * v(x)) / x.a100); };
  const cellX = (i: number) => (i % NC) * CW, cellY = (i: number) => Math.floor(i / NC) * (CH + 44);
  const cell = g.selectAll("g.c").data(items).join("g").attr("class", "c").attr("transform", (d) => `translate(${cellX(d.i)},${cellY(d.i)})`);
  cell.append("rect").attr("width", CW - 6).attr("height", CH + 36).attr("rx", 10).style("fill", "var(--hl)").style("opacity", 0.55);
  const shape = cell.append("path").style("fill", ctx.ink(0)).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  const draw = (t = 0) => { const sc = target();
    shape.transition().duration(t).ease(d3.easeCubicInOut).attrTween("d", function (d) { const p = d.proj, from = p.scale(), to = sc(d);
      return (k) => { p.scale(from + (to - from) * k); const [[x0, y0], [x1, y1]] = d3.geoPath(p).bounds(d.f); p.translate([(CW - 6) / 2 - (x0 + x1) / 2 + p.translate()[0], CH - 4 - y1 + p.translate()[1]]); return d3.geoPath(p)(d.f)!; }; }); };
  draw();
  cell.append("text").attr("class", "lab").attr("x", (CW - 6) / 2).attr("y", CH + 14).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).text((d) => d.name);
  const val = cell.append("text").attr("class", "v").attr("x", (CW - 6) / 2).attr("y", CH + 29).attr("text-anchor", "middle").style("font-size", narrow ? "12px" : "10.5px");
  const label = () => val.text((d) => (by === "coffee" ? f(d.t) : `${d3.format(",")(Math.round(d.land * 6371 ** 2 / 1000) * 1000)} km²`));
  label();
  const info = (d: (typeof items)[number]) => ({ label: d.name, value: f(d.t), note: D.world ? `${(d.t / D.world * 100).toFixed(1)} in every 100 of the world's ${f(D.world)}` : "" });
  bind(ctx, cell, info, (d) => d.i % 6);
  const set = (m: typeof by) => { by = m; draw(dur(ctx, 800)); label(); ctx.sound.whoosh(); };
  const b1 = ctx.button(`Sized by ${f.word || "value"}`, (b) => { set("coffee"); b.setAttribute("aria-pressed", "true"); b2.setAttribute("aria-pressed", "false"); }, true);
  const b2 = ctx.button("Sized by land", (b) => { set("land"); b.setAttribute("aria-pressed", "true"); b1.setAttribute("aria-pressed", "false"); }, false);
  ctx.play(items.length, (i) => { cell.style("opacity", (_d, j) => (j === i ? 1 : 0.35)); ctx.detail(info(items[i])); }, items.map((d) => d.name));
  ctx.onEnter(() => {
    // shapes grow up from the shelf, biggest first
    shape.attr("transform-origin", `${(CW - 6) / 2}px ${CH - 4}px`).attr("transform", "scale(0)").transition().delay((d) => d.i * dur(ctx, 110)).duration(dur(ctx, 600)).ease(d3.easeBackOut.overshoot(1.4)).attr("transform", "scale(1)");
    ctx.sound.whoosh();
  });
};
export default render;
