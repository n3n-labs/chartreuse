import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, fillRow } from "../../../lib/kit";

type P = { name: string; category: string; year: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as P[]).slice().sort((a, b) => a.year - b.year);
  const cats = d3.groups(d, (p) => p.category).sort((a, b) => b[1].length - a[1].length).map((c) => c[0]);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, each category's name above its row, rows fill the height
  const W = narrow ? 340 : 600, T = 34, RH = narrow ? fillRow(ctx, 340, cats.length, 64, 58, 110) : 52, L = narrow ? 12 : 150, R = narrow ? 14 : 24, off = narrow ? 14 : 0, H = T + cats.length * RH + 30, g = ctx.svg(W, H);
  const row = (c: string) => T + cats.indexOf(c) * RH;
  const maxN = d3.max(cats, (c) => d.filter((p) => p.category === c).length)!;
  const xc = d3.scaleLinear().domain([0, maxN]).range([L, W - R - (narrow ? 22 : 30)]);
  const [yMin, yMax] = d3.extent(d, (p) => p.year) as [number, number];
  const yDom: [number, number] = [Math.floor(yMin / 10) * 10, Math.max(yMax, Math.floor(yMin / 10) * 10 + 1)];
  const xt = d3.scaleLinear().domain(yDom).range([L, W - R]);
  // units: position in its bar (k-th in category) and on the timeline (stacked when the same year)
  const R0 = 5.2, xt0 = xt;
  // dot view: a small beeswarm per row, so neighbouring years never overlap
  const units = cats.flatMap((c) => { const placed: { x: number; o: number }[] = [];
    return d.filter((p) => p.category === c).map((p, k) => { const px = xt0(p.year);
      const o = [0, -1, 1, -2, 2, -3, 3].find((o) => !placed.some((q) => q.o === o && Math.abs(q.x - px) < R0 * 2)) ?? 0;
      placed.push({ x: px, o }); return { ...p, k, ci: cats.indexOf(c), stack: o }; }); });
  const uw = xc(1) - xc(0);
  g.selectAll("text.cat").data(cats).join("text").attr("class", "lab").attr("x", narrow ? L : L - 10).attr("y", (c) => (narrow ? row(c) + 12 : row(c) + RH / 2 + 4)).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px").text((c) => c);
  const counts = g.selectAll("text.n").data(cats).join("text").attr("class", "v").attr("y", (c) => row(c) + (RH + off) / 2 + 4).style("font-size", "12px").style("font-weight", 700).text((c) => d.filter((p) => p.category === c).length);
  const axC = axisX(g, xc, H - 18, 5, (v) => `${v}`), axT = axisX(g, xt, H - 18, 7, (v) => `${v}`);
  const head = g.append("text").attr("class", "lab").attr("x", L).attr("y", 16).style("font-size", "12px").style("fill", "var(--muted)");
  const u = g.append("g").selectAll("rect").data(units).join("rect").style("fill", (p) => ctx.ink(p.ci)).style("stroke", "var(--surface)");
  bind(ctx, u, (p) => ({ label: p.name, value: `${p.category}, ${p.year}`, note: `${d.indexOf(p) + 1} of ${d.length}, in order of year` }), (p) => p.ci);
  let mode: "bars" | "dots" = "bars";
  const lay = (m: typeof mode, t: number) => {
    mode = m; bB.setAttribute("aria-pressed", String(m === "bars")); bD.setAttribute("aria-pressed", String(m === "dots"));
    const tr = u.transition().duration(t).ease(d3.easeCubicInOut).delay((p) => (t ? (m === "dots" ? p.k * 18 : (20 - p.k) * 10) : 0));
    if (m === "bars") tr.attr("x", (p) => xc(p.k)).attr("y", (p) => row(p.category) + 8 + off).attr("width", uw).attr("height", RH - 16 - off).attr("rx", 0).attr("stroke-width", 1);
    else tr.attr("x", (p) => xt(p.year) - R0).attr("y", (p) => row(p.category) + (RH + off) / 2 - R0 + p.stack * R0 * 2).attr("width", R0 * 2).attr("height", R0 * 2).attr("rx", R0).attr("stroke-width", 1.5);
    counts.transition().duration(t).attr("x", (c) => (m === "bars" ? xc(d.filter((p) => p.category === c).length) + 8 : W - R + 4)).style("opacity", m === "bars" ? 1 : 0);
    axC.transition().duration(t).style("opacity", m === "bars" ? 1 : 0); axT.transition().duration(t).style("opacity", m === "dots" ? 1 : 0);
    head.text(m === "bars" ? "How many in each category" : "One dot each, placed at its year");
  };
  const bB = ctx.button("Bars", () => { if (mode !== "bars") { ctx.sound.whoosh(); lay("bars", dur(ctx, 900)); u.style("opacity", 1); } }, true);
  const bD = ctx.button("Dots", () => { if (mode !== "dots") { ctx.sound.whoosh(); lay("dots", dur(ctx, 900)); } }, false);
  lay("bars", 0);
  const decades = d3.range(yDom[0], yMax + 1, 10);
  ctx.play(decades.length, (i) => { if (mode !== "dots") lay("dots", dur(ctx, 600)); const a = decades[i], n = d.filter((p) => p.year >= a && p.year < a + 10).length, upto = d.filter((p) => p.year < a + 10).length;
    u.style("opacity", (p) => (p.year < a ? 0.35 : p.year < a + 10 ? 1 : 0.08));
    ctx.detail({ label: `${a}s`, value: `${n} in that decade`, note: `${upto} of ${d.length} by the end of the decade` }); }, decades.map((a) => `${a}s`));
  const cut = Math.max(yDom[0], Math.floor((yMax - 25) / 10) * 10), after = d.filter((p) => p.year > cut).length;
  ctx.detail({ label: `Since ${cut + 1}`, value: `${after} of ${d.length}`, note: `${Math.round((after / d.length) * 100)} of every 100 came in the last ${yMax - cut} years` });
  ctx.onEnter(() => u.attr("width", 0).transition().duration(dur(ctx, 500)).delay((p) => p.k * 30).attr("width", uw));
};
export default render;
