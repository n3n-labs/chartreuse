import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, clip, fillH } from "../../../lib/kit";

type City = { city: string; months: number[] };
type Cell = { c: City; m: number; v: number };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// period names: hints.periods (a list), else month names when there are twelve, else 1..N
const periods = (ctx: Ctx, n: number) => { const h = hint<string[] | string>(ctx, "periods"), p = typeof h === "string" ? h.split(",") : h;
  return { named: !!p, lab: d3.range(n).map((i) => (p?.[i] != null ? `${p[i]}`.trim() : n === 12 ? MON[i] : `${i + 1}`)) }; };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as City[]).slice().sort((a, b) => d3.max(b.months)! - d3.max(a.months)!);
  // phones (docs/mobile.md): two panels a row on a 340-wide drawing, each panel's total on its own line; panels fill the height
  const narrow = ctx.width < 520, cols = narrow ? 2 : 3, W = narrow ? 340 : 600, PW = W / cols, nr = Math.ceil(d.length / cols);
  const PH = narrow ? Math.max(170, (fillH(ctx, W, 170 * nr + 6, 300 * nr) - 6) / nr) : 160, H = nr * PH + 6, g = ctx.svg(W, H);
  const pad = { l: 10, r: 10, t: narrow ? 58 : 40, b: 22 }, f = num(ctx, "months"), per = hint<string | number>(ctx, "period"), when = (m: string) => (per != null ? `${m} ${per}` : m);
  let shared = true;
  const gmax = d3.max(d, (c) => d3.max(c.months))!;
  // any number of periods a panel (twelve months in the example); ticks are initials for months, else thinned to fit
  const N = d3.max(d, (c) => c.months.length) || 1, P = periods(ctx, N), tick = P.lab.map((m) => (N === 12 && !P.named ? m[0] : m));
  const x = d3.scaleBand<number>().domain(d3.range(N)).range([pad.l, PW - pad.r]).padding(0.18);
  const ys = new Map(d.map((c) => [c, d3.scaleLinear().range([PH - pad.b, pad.t])]));
  const panel = g.selectAll("g.p").data(d).join("g").attr("class", "p").attr("transform", (_c, i) => `translate(${(i % cols) * PW},${Math.floor(i / cols) * PH})`);
  panel.append("rect").attr("x", 4).attr("y", 4).attr("width", PW - 8).attr("height", PH - 8).attr("rx", 10).style("fill", "var(--hl)").style("opacity", 0.5);
  panel.append("text").attr("class", "lab").attr("x", pad.l + 2).attr("y", 22).style("font-size", "13px").style("font-weight", 700).style("fill", "var(--fg)").text((c) => (narrow ? c.city : clip(c.city, Math.floor((PW - 26 - `${f(d3.sum(c.months))} in all`.length * 6.2) / 7.6))));
  panel.append("text").attr("class", "v").attr("x", narrow ? pad.l + 2 : PW - pad.r - 2).attr("y", narrow ? 38 : 22).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").style("fill", "var(--muted)").text((c) => `${f(d3.sum(c.months))} in all`);
  const scaleLab = panel.append("text").attr("class", "v").attr("x", pad.l + 2).attr("y", pad.t - 4).style("font-size", "9px").style("fill", "var(--muted)");
  const top = panel.append("line").attr("x1", pad.l).attr("x2", PW - pad.r).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 3");
  panel.append("line").attr("x1", pad.l).attr("x2", PW - pad.r).attr("y1", PH - pad.b).attr("y2", PH - pad.b).style("stroke", "var(--line)");
  const every = Math.max(1, Math.ceil((d3.max(tick, (m) => m.length)! * (narrow ? 8.5 : 5) + 2) / x.step()));
  panel.selectAll("text.m").data(tick.map((m, i) => (i % every ? "" : m))).join("text").attr("class", "v m").attr("x", (_m, i) => x(i)! + x.bandwidth() / 2).attr("y", PH - pad.b + 11).attr("text-anchor", "middle").style("font-size", "8px").style("fill", "var(--muted)").text((m) => m);
  const cells = panel.selectAll("rect.b").data((c) => c.months.map((v, m) => ({ c, m, v }) as Cell)).join("rect").attr("class", "b").attr("x", (q) => x(q.m)!).attr("width", x.bandwidth()).attr("rx", 1.5)
    .style("fill", (q) => (q.v === d3.max(q.c.months) ? ctx.ink(1) : ctx.ink(0)));
  const layout = (T = 0) => {
    d.forEach((c) => ys.get(c)!.domain([0, (shared ? gmax : d3.max(c.months)!) || 1]).nice());
    const tr = (s: any) => (T ? s.transition().duration(T).ease(d3.easeCubicInOut) : s);
    tr(cells).attr("y", (q: Cell) => ys.get(q.c)!(q.v)).attr("height", (q: Cell) => Math.max(0.5, PH - pad.b - ys.get(q.c)!(q.v)));
    tr(top).attr("y1", (c: City) => ys.get(c)!(ys.get(c)!.domain()[1])).attr("y2", (c: City) => ys.get(c)!(ys.get(c)!.domain()[1]));
    scaleLab.text((c) => f(ys.get(c)!.domain()[1]));
  };
  layout();
  const info = (q: Cell) => { const tot = d3.sum(q.c.months);
    return { label: `${q.c.city}, ${when(P.lab[q.m])}`, value: f(q.v), note: tot ? `${Math.round((q.v / tot) * 100)} in every 100 of its total` : undefined }; };
  bind(ctx, cells as any, info as any, (q: any) => Math.floor((q.m * 12) / N));
  const bS = ctx.button("Same scale", () => { shared = true; bS.setAttribute("aria-pressed", "true"); bO.setAttribute("aria-pressed", "false"); layout(dur(ctx, 700)); }, true);
  const bO = ctx.button("Each its own scale", () => { shared = false; bO.setAttribute("aria-pressed", "true"); bS.setAttribute("aria-pressed", "false"); layout(dur(ctx, 700)); }, false);
    // the opening note: the biggest month against a whole year elsewhere (London in the example), only when it is true
  const mum = d[0], peak = d3.maxIndex(mum.months), lon = d.find((c) => c.city === hint<string>(ctx, "compare")), lonTot = lon ? d3.sum(lon.months) : 0;
  if (lon && mum.months[peak] > lonTot) ctx.detail({ label: `${mum.city}, ${when(P.lab[peak])}`, value: f(mum.months[peak]), note: `more than ${lon.city}'s whole year (${f(lonTot)})` });
  ctx.onEnter(() => {
    cells.attr("y", PH - pad.b).attr("height", 0).transition().duration(dur(ctx, 650)).delay((q) => d.indexOf(q.c) * 140 + q.m * (360 / N)).ease(d3.easeCubicOut)
      .attr("y", (q) => ys.get(q.c)!(q.v)).attr("height", (q) => Math.max(0.5, PH - pad.b - ys.get(q.c)!(q.v)));
    ctx.sound.whoosh();
  });
};
export default render;
