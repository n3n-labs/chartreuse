import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, fillH } from "../../../lib/kit";

type Data = { years: number[]; countries: { name: string; gdp: (number | null)[] }[] };

const render: ChartRender = (ctx) => {
  const { years, countries } = ctx.data as Data;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, end labels on two lines (name, multiple), the plot fills the height
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 400) : 360, L = narrow ? 36 : 44, R = narrow ? 62 : 118, T = 24, B = 34, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([L, W - R]);
  const y = d3.scaleLog().range([H - B, T]);
  let base = years[0];
  const idx = (c: Data["countries"][number], b = base) => { const bi = years.indexOf(b), bv = c.gdp[bi]!; return c.gdp.map((v) => (v == null ? null : (v / bv) * 100)); };
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  const grid = g.append("g"), baseG = g.append("g");
  const line = d3.line<number | null>().defined((v) => v != null).x((_v, i) => x(years[i])).y((v) => y(v!)).curve(d3.curveMonotoneX);
  const paths = g.append("g").selectAll("path").data(countries).join("path").style("fill", "none").style("stroke", (_c, i) => ctx.ink(i)).attr("stroke-width", 2.6).attr("stroke-linecap", "round");
  const ends = g.append("g").selectAll("g").data(countries).join("g");
  ends.append("text").attr("class", "lab n").style("font-size", "11px").style("font-weight", 600).style("fill", (_c, i) => ctx.ink(i));
  ends.append("text").attr("class", "v m").attr("x", 0).style("font-size", "11px");
  const baseDots = g.append("g").selectAll("circle").data(countries).join("circle").attr("r", 4).style("fill", (_c, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  // growth as a multiple of the base year (an index has no unit of its own, so no "%": ×1.9 rather than +91%)
  const mult = (v: number) => `×${(v / 100).toFixed(v >= 1000 ? 0 : v >= 200 ? 1 : 2)}`;
  const draw = (t: number) => {
    const all = countries.flatMap((c) => idx(c).filter((v): v is number => v != null));
    y.domain([Math.min(60, d3.min(all)!), Math.max(200, d3.max(all)!) * 1.08]);
    const ticks = [25, 50, 100, 200, 400, 800, 1600, 3200].filter((v) => v >= y.domain()[0] && v <= y.domain()[1]);
    grid.selectAll("*").remove();
    grid.selectAll("line").data(ticks).join("line").attr("x1", L).attr("x2", W - R).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", (v) => (v === 100 ? "var(--muted)" : "var(--grid)")).attr("stroke-dasharray", (v) => (v === 100 ? "4 3" : null));
    grid.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", L - 6).attr("y", (v) => y(v) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => `${v}`);
    baseG.selectAll("*").remove();
    baseG.append("line").attr("x1", x(base)).attr("x2", x(base)).attr("y1", T).attr("y2", H - B).style("stroke", "var(--fg)").style("opacity", 0.35);
    baseG.append("text").attr("class", "lab").attr("x", x(base) + (base > years[years.length - 6] ? -6 : 6)).attr("y", T - 8).attr("text-anchor", base > years[years.length - 6] ? "end" : "start").style("font-size", "11px").style("font-weight", 700).text(`${base} = 100`);
    ((t ? paths.transition().duration(t).ease(d3.easeCubicInOut) : paths) as any).attr("d", (c: Data["countries"][number]) => line(idx(c)));
    ((t ? baseDots.transition().duration(t) : baseDots) as any).attr("cx", x(base)).attr("cy", y(100));
    // end labels, pushed apart
    const pos = countries.map((c, i) => ({ i, y: y(idx(c)[years.length - 1]!) + 4, v: idx(c)[years.length - 1]! })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < pos.length; k++) pos[k].y = Math.max(pos[k].y, pos[k - 1].y + (narrow ? 27 : 14));
    ((t ? ends.transition().duration(t) : ends) as any).attr("transform", (_c: unknown, i: number) => `translate(${W - R + 8},${pos.find((p) => p.i === i)!.y})`);
    ends.select("text.n").text((c) => c.name.replace("United States", "US").replace("United Kingdom", "UK"));
    ends.select("text.m").attr("x", narrow ? 0 : 76).attr("y", narrow ? 13 : 0).text((_c, i) => mult(pos.find((p) => p.i === i)!.v));
  };
  draw(0);
  const f = num(ctx, "gdp"), yl = years[years.length - 1];
  bind(ctx, paths, (c) => { const v = idx(c)[years.length - 1]!, raw = c.gdp[years.length - 1]; return { label: c.name, value: `${Math.round(v)} in ${yl} (${base} = 100)`, note: `${mult(v)} since ${base}${raw == null ? "" : `; ${f(raw)} in ${yl}`}` }; }, (c) => countries.indexOf(c));
  const setBase = (b: number) => { if (b === base) return; base = b; ctx.sound.whoosh(); draw(dur(ctx, 700)); btns.forEach((bt, k) => bt.setAttribute("aria-pressed", String(bases[k] === base))); };
  // base-year buttons at round years inside the data (1990, 2000, 2010 for the example)
  const lastBase = years[Math.max(0, years.length - 5)];
  let bases = d3.ticks(years[0], lastBase, 3).filter((v) => years.includes(v));
  if (bases.length < 2) bases = [...new Set([years[0], years[Math.floor((years.length - 5) / 2)] ?? years[0], lastBase])];
  const btns = bases.map((b) => ctx.button(`${b} = 100`, () => setBase(b), b === base));
  // click or drag on the chart to rebase at any year
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - R - L).attr("height", H - B - T).style("fill", "transparent").style("cursor", "ew-resize").lower()
    .on("click", (e: MouseEvent) => setBase(Math.max(years[0], Math.min(years[years.length - 5], Math.round(x.invert(d3.pointer(e, g.node())[0]))))));
  ctx.play(years.length - 4, (i) => { base = years[i]; draw(dur(ctx, 500)); const c = countries.map((q) => ({ n: q.name, v: idx(q)[years.length - 1]! })).sort((a, b) => b.v - a.v);
    ctx.detail({ label: `From ${base}`, value: `${c[0].n} grew most: ${mult(c[0].v)}`, note: `${c[c.length - 1].n} least: ${mult(c[c.length - 1].v)}` }); }, years.slice(0, -4).map(String));
  ctx.onEnter(() => {
    paths.each(function (_c, i) { const p = this as SVGPathElement, n = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(i * 100).duration(dur(ctx, 1300)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    ends.style("opacity", 0).transition().delay(dur(ctx, 1400)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
