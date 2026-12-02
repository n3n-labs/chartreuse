import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { country: string; twh2024: number; y2000: string; y2012: string; y2024: string };
type Data = { years: number[]; sources: string[]; countries: Row[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, S = D.sources, keys = ["y2000", "y2012", "y2024"] as const;
  const f = num(ctx, "twh2024"), noun = hint<string>(ctx, "noun") ?? "items", lead = hint<string>(ctx, "lead") ?? "the largest", [y0, , y2] = D.years;
  const n = D.countries.length, u = 4, gap = 15, top = 40, W = 600, NW = 10;
  const cols = [150, 295, 440];
  const H = top + n * u + (S.length - 1) * gap + 16, g = ctx.svg(W, H);
  const si = (s: string) => S.indexOf(s);
  // y of each country in each column: grouped by source, then sorted by where it came from and goes, to untangle the strands
  const pos = keys.map((k, c) => {
    const order = D.countries.slice().sort((a, b) => si(a[k]) - si(b[k]) || (c > 0 ? si(a[keys[c - 1]]) - si(b[keys[c - 1]]) : 0) || (c < 2 ? si(a[keys[c + 1]]) - si(b[keys[c + 1]]) : 0) || (c > 1 ? si(a.y2000) - si(b.y2000) : 0) || b.twh2024 - a.twh2024);
    const m = new Map<Row, number>(), blocks: { s: string; y: number; h: number; count: number }[] = [];
    let y = top; S.forEach((s) => { const rs = order.filter((r) => r[k] === s); if (!rs.length) return; blocks.push({ s, y, h: rs.length * u, count: rs.length }); rs.forEach((r) => { m.set(r, y + u / 2); y += u; }); y += gap; });
    return { m, blocks };
  });
  let by: "y2000" | "y2024" = "y2000";
  const colour = (r: Row) => ctx.ink(si(r[by]));
  const strandPath = (r: Row) => { let p = `M${cols[0] + NW},${pos[0].m.get(r)}`; for (let c = 1; c < 3; c++) { const x0 = cols[c - 1] + NW, x1 = cols[c], xm = (x0 + x1) / 2, y0 = pos[c - 1].m.get(r)!, y1 = pos[c].m.get(r)!; p += `C${xm},${y0} ${xm},${y1} ${x1},${y1}H${x1 + NW}`; } return p; };

  g.selectAll("text.yr").data(D.years).join("text").attr("class", "v").attr("x", (_d, i) => cols[i] + NW / 2).attr("y", 18).attr("text-anchor", "middle").style("font-size", "13px").style("font-weight", 700).text((d) => d);
  const strand = g.append("g").selectAll("path").data(D.countries).join("path").attr("d", strandPath)
    .style("fill", "none").style("stroke", colour).attr("stroke-width", u - 0.6).style("stroke-opacity", 0.55);
  // the blocks: one bar per source per year
  const blockG = g.append("g");
  pos.forEach((p, c) => { const b = blockG.selectAll(null).data(p.blocks).join("g");
    b.append("rect").attr("x", cols[c]).attr("y", (d) => d.y).attr("width", NW).attr("height", (d) => d.h).attr("rx", 2).style("fill", (d) => ctx.ink(si(d.s)));
    const t = b.append("text").attr("class", "lab").attr("x", c === 0 ? cols[c] - 8 : cols[c] + NW + 8).attr("y", (d) => d.y + d.h / 2 + 4).attr("text-anchor", c === 0 ? "end" : "start")
      .style("paint-order", "stroke").style("stroke", "var(--surface)").attr("stroke-width", 4).attr("stroke-linejoin", "round");
    if (c !== 1) t.append("tspan").style("font-weight", 600).text((d) => d.s).append("tspan").attr("dx", 5).attr("class", "v").style("font-size", "11px").text((d) => d.count);
    else t.attr("class", "v").style("font-size", "11px").text((d) => d.count);
    bind(ctx, b, (d) => ({ label: `${d.s}, ${D.years[c]}`, value: `${d.count} ${noun}`, note: lead }), (d) => si(d.s)); });

  const route = (r: Row) => keys.map((k) => r[k]).join(" → ");
  bind(ctx, strand, (r) => ({ label: r.country, value: route(r), note: `${f(r.twh2024)} in ${y2}` }), (r) => si(r.y2024));
  strand.on("pointerenter.f", function () { strand.style("stroke-opacity", 0.12); d3.select(this).style("stroke-opacity", 1).raise(); }).on("pointerleave.f", () => strand.style("stroke-opacity", 0.55));

  ctx.button(`Colour by ${y0}`, (b) => { by = by === "y2000" ? "y2024" : "y2000"; b.textContent = by === "y2000" ? `Colour by ${y0}` : `Colour by ${y2}`; b.setAttribute("aria-pressed", String(by === "y2024"));
    strand.transition().duration(dur(ctx, 500)).style("stroke", colour); }, false);

  // Play: where did each 2000 group go?
  const starts = S.filter((s) => D.countries.some((r) => r.y2000 === s));
  ctx.play(starts.length, (i) => { const s = starts[i], grp = D.countries.filter((r) => r.y2000 === s), moved = grp.filter((r) => r.y2024 !== s);
    strand.style("stroke-opacity", (r) => (r.y2000 === s ? 0.95 : 0.07));
    ctx.detail({ label: `Led by ${s.toLowerCase()} in ${y0}`, value: `${grp.length} ${noun}`, note: moved.length ? `${moved.length} had a different leader by ${y2}` : `all still led by it in ${y2}` }); ctx.sound.tick(); }, starts);

  // strands flow from 2000 to 2024 once
  ctx.onEnter(() => { ctx.sound.whoosh(); strand.each(function (_r, i) { const p = this as SVGPathElement, len = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(i * 8).duration(dur(ctx, 1500)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); }); });
};
export default render;
