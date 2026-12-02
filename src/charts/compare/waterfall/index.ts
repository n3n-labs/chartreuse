import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Row = { region: string; y2013: number; y2023: number };
type Step = { name: string[]; kind: "total" | "step"; from: number; to: number; row?: Row };

const LINES: Record<string, string[]> = { "Latin America and the Caribbean": ["Latin America", "& Caribbean"], "Northern America": ["Northern", "America"] };
const render: ChartRender = (ctx) => {
  // labels on marks: short SI numbers for big counts (7.18B, +389M), else the field's own short form
  const f = num(ctx, "y2023");
  const bn = (v: number) => (f.format !== "percent" && f.format !== "currency" && !/^[°‰′″]/.test(f.unit) && Math.abs(v) >= 1e6 ? d3.format(".3~s")(v).replace("G", "B") : f.short(v));
  const mn = (v: number) => `${v >= 0 ? "+" : "−"}${bn(Math.abs(v))}`;
  const full = (v: number) => `${v >= 0 ? "+" : "−"}${f(Math.abs(v))}`;
  const rows = ctx.data as Row[];
  const world = rows.find((r) => r.region === "World")!;
  const parts = rows.filter((r) => r !== world).sort((a, b) => b.y2023 - b.y2013 - (a.y2023 - a.y2013));
  const steps: Step[] = [{ name: ["World", "2013"], kind: "total", from: 0, to: world.y2013 }];
  let run = world.y2013;
  parts.forEach((r) => { const ch = r.y2023 - r.y2013; steps.push({ name: LINES[r.region] ?? [r.region], kind: "step", from: run, to: run + ch, row: r }); run += ch; });
  steps.push({ name: ["World", "2023"], kind: "total", from: 0, to: world.y2023 });
  const W = ctx.width < 520 ? 340 : 600, // phones (docs/mobile.md): a 340-wide drawing
    H = 360, L = 48, R = 8, top = 30, base = H - 52, g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d3.range(steps.length)).range([L, W - R]).padding(0.26);
  // the axis starts just below the lowest running total so the steps are visible (7 billion in the example); the zig-zag on the totals says so
  const ends = steps.flatMap((s) => (s.kind === "total" ? [s.to] : [s.from, s.to])), vlo = d3.min(ends)!, vhi = d3.max(ends)!, pad = (vhi - vlo || Math.abs(vhi) || 1) * 0.25;
  const y = d3.scaleLinear().domain([Math.max(0, vlo - pad), vhi + pad]).nice().range([base, top]);
  const broken = y.domain()[0] > 0;
  y.ticks(6).forEach((t) => {
    g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(t)).attr("y2", y(t)).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
    g.append("text").attr("class", "v").attr("x", L - 6).attr("y", y(t) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(bn(t));
  });
  const lo = (s: Step) => (s.kind === "total" ? base : y(Math.max(s.from, s.to)));
  const hi = (s: Step) => (s.kind === "total" ? y(s.to) : y(Math.min(s.from, s.to)));
  const fill = (s: Step) => (s.kind === "total" ? "var(--fg)" : s.to >= s.from ? ctx.ink(2) : ctx.ink(1));
  // dashed connectors from each bar's end to the next bar's start
  const conn = g.append("g");
  steps.slice(0, -1).forEach((s, i) => conn.append("line").attr("x1", x(i)! + x.bandwidth()).attr("x2", x(i + 1)!).attr("y1", y(s.to)).attr("y2", y(s.to)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 2"));
  const col = g.selectAll("g.c").data(steps).join("g").attr("class", "c").attr("transform", (_s, i) => `translate(${x(i)},0)`);
  col.append("rect").attr("x", -4).attr("width", x.bandwidth() + 8).attr("y", top).attr("height", base - top + 40).style("fill", "transparent");
  const bar = col.append("rect").attr("width", x.bandwidth()).attr("rx", 2).style("fill", fill).style("opacity", (s) => (s.kind === "total" ? 0.85 : 1))
    .attr("y", (s) => Math.min(lo(s), hi(s))).attr("height", (s) => Math.max(1.5, Math.abs(hi(s) - lo(s))));
  // axis-break marks on the totals
  col.filter((s) => broken && s.kind === "total").append("path").attr("d", `M-2,${base - 10} l${x.bandwidth() / 4},-5 l${x.bandwidth() / 4},5 l${x.bandwidth() / 4},-5 l${x.bandwidth() / 4 + 2},5`)
    .style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 3);
  const val = col.append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (s) => Math.min(lo(s), hi(s)) - 6).attr("text-anchor", "middle")
    .style("font-size", "11px").style("font-weight", (s) => (s.kind === "total" ? 700 : 500)).text((s) => (s.kind === "total" ? bn(s.to) : mn(s.to - s.from)));
  const lab = col.append("text").attr("class", "lab").attr("x", x.bandwidth() / 2).attr("y", base + 16).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", (s) => (s.kind === "total" ? 700 : 400));
  lab.selectAll("tspan").data((s) => s.name).join("tspan").attr("x", x.bandwidth() / 2).attr("dy", (_t, i) => (i ? 13 : 0)).text((t) => t);
  const growth = world.y2023 - world.y2013;
  const per100 = (v: number) => (growth ? `${Math.round((v / growth) * 100)} in every 100 of the world's change` : undefined);
  const info = (s: Step) => (s.kind === "total" ? { label: s.name.join(" "), value: f(s.to) } : { label: s.row!.region, value: full(s.to - s.from), note: per100(s.to - s.from) });
  bind(ctx, col, info, (s) => steps.indexOf(s));
  col.on("pointerenter.f", function () { col.style("opacity", 0.35); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => col.style("opacity", 1));
  ctx.play(steps.length, (i) => { col.style("opacity", (_s, j) => (j <= i ? 1 : 0.15)); ctx.detail(info(steps[i])); }, steps.map((s) => s.name.join(" ")));
  const aa = parts.slice(0, 2), share = d3.sum(aa, (r) => r.y2023 - r.y2013) / growth;
  ctx.detail({ label: `${aa.map((r) => r.region).join(" and ")}`, value: growth ? `${Math.round(share * 100)} in every 100 of the world's change` : full(0), note: `${full(growth)}, 2013 to 2023` });
  ctx.onEnter(() => {
    // the steps drop in one after another, like blocks stacking up
    const T = dur(ctx, 500), gap = 260;
    bar.style("opacity", 0).attr("transform", "translate(0,-24)").transition().duration(T).delay((_s, i) => i * gap).ease(d3.easeBackOut.overshoot(1.6))
      .style("opacity", (s) => (s.kind === "total" ? 0.85 : 1)).attr("transform", "translate(0,0)").on("start", (_s, i) => (i === steps.length - 1 ? ctx.sound.chime() : ctx.sound.tick()));
    val.style("opacity", 0).transition().duration(200).delay((_s, i) => i * gap + T).style("opacity", 1);
    conn.style("opacity", 0).transition().delay(steps.length * gap).duration(300).style("opacity", 1);
  });
};
export default render;
