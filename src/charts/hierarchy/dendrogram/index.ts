import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Node = { name?: string; months?: number[]; height?: number; children?: Node[] };
const MON = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

const render: ChartRender = (ctx) => {
  const root = d3.hierarchy<Node>(ctx.data as Node);
  const leaves = root.leaves(), n = leaves.length;
  // phones (docs/mobile.md): a 340-wide drawing with a narrower tree, a short axis note and the group count under the axis
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, T = 34, rowH = narrow ? fillRow(ctx, 340, n, T + 44, 19, 30) : 19, H = T + n * rowH + (narrow ? 44 : 30), X0 = narrow ? 8 : 14, X1 = narrow ? 108 : 318, g = ctx.svg(W, H);
  // any number of periods in a leaf's strip (twelve months in the example): named by hints.periods, else month initials for twelve, else 1..N
  const N = d3.max(leaves, (l) => l.data.months?.length ?? 0) || 1, hp = hint<string[] | string>(ctx, "periods"), hl = typeof hp === "string" ? hp.split(",") : hp;
  const PL = d3.range(N).map((i) => (hl?.[i] != null ? `${hl[i]}`.trim() : N === 12 ? MON[i] : `${i + 1}`));
  const hmax = root.data.height!, fm = num(ctx, "months"), noun = hint<string>(ctx, "noun") ?? "items", period = hint<string>(ctx, "period");
  // distances are in the months' own unit; the strips' colour turns at the hint "pivot" (15 °C in the example), else at the median
  const dist = (v: number) => (fm.word ? `${fm.short(v)} ${fm.word}` : fm.short(v)) + " apart";
  const allM = leaves.flatMap((l) => l.data.months || []), pv = hint<number>(ctx, "pivot"), pivot = pv != null && fm.unit === "°C" ? pv : d3.median(allM) ?? 0;
  const x = d3.scaleLinear().domain([hmax, 0]).range([X0, X1]);
  const hx = (nd: d3.HierarchyNode<Node>) => x(nd.data.height ?? 0);
  // leaves in tree order, evenly spaced; inner nodes sit at the middle of their children
  leaves.forEach((l, i) => ((l as any).y = T + i * rowH + rowH / 2));
  root.eachAfter((nd) => { if (nd.children) (nd as any).y = d3.mean(nd.children, (c) => (c as any).y); });
  const Y = (nd: d3.HierarchyNode<Node>) => (nd as any).y as number;
  // distance axis
  const ticks = x.ticks(narrow ? 3 : 5), AY = narrow ? H - 40 : H - 26;
  g.append("g").selectAll("line").data(ticks).join("line").attr("x1", (v) => x(v)).attr("x2", (v) => x(v)).attr("y1", T - 6).attr("y2", AY).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", AY + 14).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => v);
  g.append("text").attr("x", X1).attr("y", T - 14).attr("text-anchor", "end").style("font-size", "10.5px").text(narrow ? "← less alike" : `← less alike (${fm.unit ? fm.unit + " " : ""}apart, average linkage)`);
  // the period header over the strips, thinned to fit
  const SX = narrow ? 214 : 452, cw = (W - SX - 4) / N, every = Math.max(1, Math.ceil((d3.max(PL, (m) => m.length)! * 5 + 2) / cw));
  if (!narrow) g.append("g").selectAll("text").data(PL.map((m, i) => (i % every ? "" : m))).join("text").attr("class", "v").attr("x", (_m, i) => SX + i * cw + cw / 2).attr("y", T - 6).attr("text-anchor", "middle").style("font-size", "9px").style("fill", "var(--muted)").text((m) => m);
  // links as elbows
  const links = root.links();
  const link = g.append("g").style("fill", "none").selectAll("path").data(links).join("path")
    .attr("d", (l) => `M${hx(l.source)},${Y(l.source)}V${Y(l.target)}H${hx(l.target)}`).style("stroke", "var(--muted)").attr("stroke-width", 1.6);
  const inner = g.append("g").selectAll("circle").data(root.descendants().filter((nd) => nd.children)).join("circle").attr("cx", hx).attr("cy", Y).attr("r", 3.5).style("fill", "var(--surface)").style("stroke", "var(--muted)").attr("stroke-width", 1.4);
  // leaves: name, then a strip of its periods, cold to warm
  const ext = d3.extent(allM) as [number, number], t = d3.scaleLinear().domain(ext[0] === ext[1] ? [ext[0] - 1, ext[1] + 1] : ext).range([0, 1]);
  const leaf = g.append("g").selectAll("g").data(leaves).join("g").attr("transform", (l) => `translate(0,${Y(l)})`);
  const lname = leaf.append("text").attr("class", "lab").attr("x", X1 + 8).attr("y", 4).style("font-size", "11.5px").text((l) => l.data.name!);
  leaf.each(function (l) {
    d3.select(this).selectAll("rect").data(l.data.months!).join("rect").attr("x", (_v, i) => SX + i * cw + 0.5).attr("y", -7).attr("width", cw - 1).attr("height", 14).attr("rx", 2)
      .style("fill", (v) => (v >= pivot ? ctx.ink(1) : ctx.ink(0))).style("fill-opacity", (v) => Math.min(1, 0.15 + Math.abs(t(v) - t(pivot)) * 1.6));
  });
  leaf.append("text").attr("class", "v").attr("x", SX - 6).attr("y", 4).attr("text-anchor", "end").style("font-size", "10px").text((l) => fm.short(d3.mean(l.data.months!)!));
  g.append("text").attr("x", SX - 6).attr("y", T - 6).attr("text-anchor", "end").style("font-size", "9px").text(hint<string>(ctx, "whole") ?? "mean");
  // clusters at a cut: every subtree whose own height is below the cut and whose parent's is above
  const cutFor = (k: number) => { const hs = root.descendants().filter((nd) => nd.children).map((nd) => nd.data.height!).sort((a, b) => b - a); return (hs[k - 2] + (hs[k - 1] ?? 0)) / 2; };
  const cutLine = g.append("line").attr("y1", T - 6).attr("y2", AY).style("stroke", "var(--fg)").attr("stroke-dasharray", "4 4").style("opacity", 0);
  const cutLab = g.append("text").attr("class", "v").attr("y", narrow ? H - 4 : H - 30).style("font-size", "10px").style("fill", "var(--fg)");
  const colourBy = (k: number) => {
    const cut = cutFor(k), heads = root.descendants().filter((nd) => (nd.data.height ?? 0) < cut && (!nd.parent || nd.parent.data.height! >= cut));
    const of = new Map<d3.HierarchyNode<Node>, number>(); heads.sort((a, b) => Y(a) - Y(b)).forEach((h, i) => h.descendants().forEach((dd) => of.set(dd, i)));
    link.transition().duration(dur(ctx, 400)).style("stroke", (l) => (of.has(l.target) ? ctx.ink(of.get(l.target)! % 6) : "var(--muted)"));
    lname.transition().duration(dur(ctx, 400)).style("fill", (l) => ctx.ink(of.get(l)! % 6));
    cutLine.style("opacity", 0.7).transition().duration(dur(ctx, 400)).attr("x1", x(cut)).attr("x2", x(cut));
    cutLab.attr("x", narrow ? X0 : x(cut) + 4).text(narrow ? `dashed line: ${k} groups` : `${k} groups`);
    return heads;
  };
  const members = (nd: d3.HierarchyNode<Node>) => nd.leaves().map((l) => l.data.name).join(", ");
  bind(ctx, inner, (nd) => ({ label: `${nd.leaves().length} ${noun} join here`, value: `${dist(nd.data.height!)} on average`, note: members(nd) }), (nd) => Math.min(5, Math.floor((nd.data.height! / (hmax || 1)) * 6)));
  bind(ctx, leaf, (l) => ({ label: l.data.name!, value: `${fm.short(d3.min(l.data.months!)!)} to ${fm(d3.max(l.data.months!)!)}${period ? " across " + period : ""}`, note: l.data.months!.map((v, i) => `${PL[i]} ${fm.short(v)}`).join(" · ") }), (l) => Math.round(t(d3.mean(l.data.months!)!) * 5));
  const twin = (l: d3.HierarchyNode<Node>) => l.parent!.leaves().filter((o) => o !== l).map((o) => o.data.name).join(", ");
  leaf.on("pointerenter.twin", (_e, l) => { lname.style("opacity", (o) => (l.parent!.leaves().includes(o) ? 1 : 0.35)); ctx.detail({ label: l.data.name!, value: `closest: ${twin(l)}`, note: `joined at ${dist(l.parent!.data.height!)}` }); })
    .on("pointerleave.twin", () => lname.style("opacity", 1));
  colourBy(4);
  ctx.play(5, (i) => { const heads = colourBy(i + 2); ctx.detail({ label: `${i + 2} groups`, value: heads.map((h) => h.leaves().length).join(" + ") + " " + noun, note: heads.map((h) => h.leaves().map((l) => l.data.name).slice(0, 3).join(", ") + (h.leaves().length > 3 ? "…" : "")).join(" | ") }); }, [2, 3, 4, 5, 6].map((k) => `${k} groups`));
  ctx.onEnter(() => {
    // branches grow from the leaves back to the root, the order the clustering merged them
    link.each(function (l) { const p = this as SVGPathElement, len = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", -len)
      .transition().delay(dur(ctx, (1 - (l.source.data.height ?? 0) / hmax) * 1100)).duration(dur(ctx, 380)).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    inner.style("opacity", 0).transition().delay((nd) => dur(ctx, (1 - nd.data.height! / hmax) * 1100 + 300)).duration(dur(ctx, 200)).style("opacity", 1);
    [0, 1, 2, 3].forEach((k) => d3.timeout(() => ctx.sound.tick(), dur(ctx, k * 330)));
  });
};
export default render;
