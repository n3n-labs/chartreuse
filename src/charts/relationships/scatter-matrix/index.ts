import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = Record<string, number> & { country: any };
const M = [
  { k: "gdp", name: "GDP per person", short: "GDP", log: true, fmt: (v: number) => `$${d3.format(",.0f")(v)}` },
  { k: "electricity", name: "Electricity access", short: "Electricity", fmt: (v: number) => `${v}%` },
  { k: "internet", name: "Internet users", short: "Internet", fmt: (v: number) => `${v}%` },
  { k: "lifeExp", name: "Life expectancy", short: "Life exp.", fmt: (v: number) => `${v} yrs` },
  { k: "fertility", name: "Children per woman", short: "Children", fmt: (v: number) => `${v}` },
];

const pearson = (a: number[], b: number[]) => { const ma = d3.mean(a)!, mb = d3.mean(b)!; let s = 0, sa = 0, sb = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); sa += (v - ma) ** 2; sb += (b[i] - mb) ** 2; }); return s / Math.sqrt(sa * sb); };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], n = M.length;
  const W = 600, L = 24, T = 6, gap = 8, S = (W - L - 4 - gap * (n - 1)) / n, H = T + n * S + gap * (n - 1) + 28, g = ctx.svg(W, H);
  const px = (j: number) => L + j * (S + gap), py = (i: number) => T + i * (S + gap);
  const sc = M.map((m) => { const e = d3.extent(d, (r) => r[m.k]) as [number, number]; return (range: [number, number]) => (m.log ? d3.scaleLog().domain(e).range(range) : d3.scaleLinear().domain(e).nice().range(range)); });
  const sx = sc.map((f) => f([4, S - 4])), sy = sc.map((f) => f([S - 4, 4]));
  // which countries sit where: one node list per country, for linked highlighting
  const byCountry = new Map<any, SVGCircleElement[]>();
  const allDots: d3.Selection<SVGCircleElement, Row, any, any>[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = g.append("g").attr("transform", `translate(${px(j)},${py(i)})`);
    p.append("rect").attr("width", S).attr("height", S).attr("rx", 6).style("fill", i === j ? "var(--hl)" : "none").style("stroke", "var(--grid)");
    if (i === j) {
      // the diagonal: the measure's name and its spread as a small histogram
      const bins = d3.bin<Row, number>().value((r) => (M[i].log ? Math.log10(r[M[i].k]) : r[M[i].k])).thresholds(12)(d);
      const bx = d3.scaleLinear().domain([bins[0].x0!, bins[bins.length - 1].x1!]).range([6, S - 6]), by = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)!]).range([S - 6, S * 0.42]);
      p.append("g").selectAll("rect").data(bins).join("rect").attr("x", (b) => bx(b.x0!) + 0.5).attr("width", (b) => Math.max(0, bx(b.x1!) - bx(b.x0!) - 1)).attr("y", (b) => by(b.length)).attr("height", (b) => S - 6 - by(b.length)).style("fill", ctx.ink(0)).style("opacity", 0.5);
      p.append("text").attr("class", "lab").attr("x", 8).attr("y", 18).style("font-size", "12px").style("font-weight", 700).text(M[i].short);
      p.append("text").attr("x", 8).attr("y", 32).style("font-size", "9.5px").text(M[i].log ? "log scale" : "");
    } else if (i > j) {
      const dots = p.append("g").selectAll<SVGCircleElement, Row>("circle").data(d).join("circle").attr("cx", (r) => sx[j](r[M[j].k])).attr("cy", (r) => sy[i](r[M[i].k])).attr("r", 1.9).style("fill", ctx.ink(0)).style("fill-opacity", 0.55);
      dots.each(function (r) { const a = byCountry.get(r.country) || []; a.push(this); byCountry.set(r.country, a); });
      bind(ctx, dots, (r) => ({ label: String(r.country), value: `${M[i].name} ${M[i].fmt(r[M[i].k])}`, note: `${M[j].name} ${M[j].fmt(r[M[j].k])}` }), () => i);
      allDots.push(dots);
    } else {
      // the upper triangle: r for the mirrored pair, as a number you can read at a glance
      const r = pearson(d.map((k) => (M[i].log ? Math.log10(k[M[i].k]) : k[M[i].k])), d.map((k) => (M[j].log ? Math.log10(k[M[j].k]) : k[M[j].k])));
      p.append("text").attr("class", "big").attr("x", S / 2).attr("y", S / 2 + 8).attr("text-anchor", "middle").style("font-size", `${14 + Math.abs(r) * 14}px`).style("fill", r >= 0 ? ctx.ink(0) : ctx.ink(1)).style("opacity", 0.35 + Math.abs(r) * 0.65)
        .text((r >= 0 ? "+" : "−") + Math.abs(r).toFixed(2).replace(/^0/, ""));
      p.append("text").attr("x", S / 2).attr("y", S / 2 + 24).attr("text-anchor", "middle").style("font-size", "9.5px").text("r");
    }
  }
  // the $15,000 line on the GDP column, where electricity for all becomes the rule
  const thr = 15000, col = 0;
  for (let i = 1; i < n; i++) g.append("line").attr("x1", px(col) + sx[0](thr)).attr("x2", px(col) + sx[0](thr)).attr("y1", py(i) + 3).attr("y2", py(i) + S - 3).style("stroke", ctx.ink(1)).attr("stroke-dasharray", "2 3").style("pointer-events", "none");
  g.append("text").attr("x", px(0)).attr("y", H - 8).style("font-size", "10.5px").style("fill", ctx.ink(1)).text("dashed: $15,000 per person");
  g.append("text").attr("x", W - 4).attr("y", H - 8).attr("text-anchor", "end").style("font-size", "10.5px").text("hover a dot to find that country in every panel");
  // linked highlighting: hovering a country rings it everywhere
  const ring = (c: any) => { allDots.forEach((s) => s.style("fill-opacity", c == null ? 0.55 : 0.15).attr("r", 1.9)); if (c != null) (byCountry.get(c) || []).forEach((e) => d3.select(e).raise().style("fill-opacity", 1).attr("r", 4)); };
  allDots.forEach((s) => s.on("pointerenter.link", (_e, r) => ring(r.country)).on("pointerleave.link", () => ring(null)));
  const rich = d.filter((r) => r.gdp >= thr), lit = rich.filter((r) => r.electricity >= 99.5);
  const picks = ["Nigeria", "India", "Brazil", "China", "United States", "Norway"].map((c) => d.find((r) => r.country === c)).filter((r): r is Row => !!r);
  ctx.play(picks.length, (k) => { ring(picks[k].country); ctx.detail({ label: String(picks[k].country), value: M.map((m) => m.fmt(picks[k][m.k])).join(" · "), note: M.map((m) => m.short).join(" · ") }); }, picks.map((r) => String(r.country)));
  ctx.detail({ label: "Above $15,000 per person", value: `${lit.length} of ${rich.length} countries`, note: "have electricity for at least 99.5% of people" });
  ctx.onEnter(() => {
    allDots.forEach((s, k) => s.style("opacity", 0).transition().delay(dur(ctx, k * 80)).duration(dur(ctx, 500)).style("opacity", 1));
    d3.timeout(() => ctx.sound.whoosh(), dur(ctx, 100));
  });
};
export default render;
