import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, clip, fillRow } from "../../../lib/kit";

type Data = { years: number[]; countries: { name: string; gdp: number[] }[] };

const render: ChartRender = (ctx) => {
  const { years, countries } = ctx.data as Data;
  const n = countries.length;
  // rank among these ten in every year (1 = largest)
  const rank = countries.map(() => years.map(() => 0));
  years.forEach((_y, j) => countries.map((c, i) => ({ i, v: c.gdp[j] })).sort((a, b) => b.v - a.v).forEach((o, r) => (rank[o.i][j] = r + 1)));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, rank numbers on the left, short names on the right, rows fill the height
  // phone short names from hints.short ({ name: short }), else clipped
  const SHORT = hint<Record<string, string>>(ctx, "short") ?? {}, nm = (s: string) => (narrow ? SHORT[s] ?? clip(s, 12) : s);
  // inked lines: the names in hints.ink (a list, or comma-separated) that are in the data, in that order, else the six highest in the last year
  const named = ((v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((s) => String(s).trim()))(hint<unknown>(ctx, "ink")).filter((s) => countries.some((c) => c.name === s));
  const INK = (named.length ? named : countries.map((c, i) => ({ c, r: rank[i][years.length - 1] })).sort((a, b) => a.r - b.r).map((o) => o.c.name)).slice(0, 6);
  const W = narrow ? 340 : 600, rowH = narrow ? fillRow(ctx, 340, n, 44, 30, 60) : 30, T = 34, H = T + n * rowH + 10, L = narrow ? 26 : 108, R = narrow ? 84 : 108, g = ctx.svg(W, H);
  const x = d3.scalePoint<number>().domain(years).range([L, W - R]);
  const y = (r: number) => T + (r - 1) * rowH + rowH / 2;
  g.append("g").selectAll("text").data(years).join("text").attr("class", "v").attr("x", (v) => x(v)!).attr("y", T - 14).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => (narrow ? `’${String(v).slice(2)}` : `${v}`));
  g.append("g").selectAll("line").data(years).join("line").attr("x1", (v) => x(v)!).attr("x2", (v) => x(v)!).attr("y1", T - 4).attr("y2", H - 10).style("stroke", "var(--grid)");
  const col = (c: { name: string }) => (INK.includes(c.name) ? ctx.ink(INK.indexOf(c.name)) : ctx.rest);
  const line = d3.line<number>().x((_r, j) => x(years[j])!).y((r) => y(r)).curve(d3.curveBumpX);
  const rows = countries.map((c, i) => ({ ...c, i, ranks: rank[i] }));
  // grey lines underneath, inked lines on top
  rows.sort((a, b) => (INK.includes(a.name) ? 1 : 0) - (INK.includes(b.name) ? 1 : 0));
  const G = g.append("g").selectAll("g").data(rows).join("g");
  const paths = G.append("path").attr("d", (c) => line(c.ranks)).style("fill", "none").style("stroke", col).attr("stroke-width", (c) => (INK.includes(c.name) ? 4 : 3)).attr("stroke-linecap", "round");
  const dots = G.selectAll("circle").data((c) => c.ranks.map((r, j) => ({ c, r, j }))).join("circle").attr("cx", (p) => x(years[p.j])!).attr("cy", (p) => y(p.r)).attr("r", 5).style("fill", (p) => col(p.c)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  G.append("text").attr("class", "lab").attr("x", L - (narrow ? 10 : 12)).attr("y", (c) => y(c.ranks[0]) + 4).attr("text-anchor", "end").style("font-size", "11px").text((c) => (narrow ? `${c.ranks[0]}` : `${c.name} ${c.ranks[0]}`));
  G.append("text").attr("class", "lab").attr("x", W - R + (narrow ? 10 : 12)).attr("y", (c) => y(c.ranks[c.ranks.length - 1]) + 4).style("font-size", "11px").style("font-weight", (c) => (INK.includes(c.name) ? 700 : 400)).text((c) => `${c.ranks[c.ranks.length - 1]} ${nm(c.name)}`);
  const f = num(ctx, "gdp"), fmtT = (b: number) => f(b);
  bind(ctx, dots, (p) => ({ label: `${p.c.name}, ${years[p.j]}`, value: `#${p.r} of ${n}`, note: `${fmtT(p.c.gdp[p.j])}` }), (p) => p.r);
  bind(ctx, paths, (c) => ({ label: c.name, value: `#${c.ranks[0]} in ${years[0]} → #${c.ranks[c.ranks.length - 1]} in ${years[years.length - 1]}`, note: `${fmtT(c.gdp[0])} → ${fmtT(c.gdp[c.gdp.length - 1])}` }), (c) => c.i);
  G.on("pointerenter.focus", function () { G.style("opacity", 0.18); d3.select(this).style("opacity", 1); }).on("pointerleave.focus", () => G.style("opacity", 1));
  // the Play note follows the series named in hints (China and India in the example)
  const watch = (hint<string>(ctx, "watch") ?? "").split(",").map((s) => rows.find((c) => c.name === s.trim())).filter((c): c is (typeof rows)[number] => !!c);
  // Play: one year at a time, the ranks in that column light up
  ctx.play(years.length, (j) => { dots.attr("r", (p) => (p.j === j ? 8 : 4)); const top = rows.find((c) => c.ranks[j] === 2)!; ctx.detail({ label: `${years[j]}`, value: `${rows.find((c) => c.ranks[j] === 1)!.name} first, ${top.name} second`, note: watch.map((c) => `${c.name} #${c.ranks[j]}`).join(", ") || undefined }); }, years.map(String));
  ctx.onEnter(() => {
    paths.each(function (_c, i) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1500)).delay(i * 60).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    dots.attr("r", 0).transition().delay((p) => dur(ctx, 1500) * (p.j / (years.length - 1))).duration(dur(ctx, 300)).attr("r", 5);
  });
};
export default render;
