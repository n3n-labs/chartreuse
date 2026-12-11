import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = Record<string, number> & { country: any };
const MAX = 6; // the most measures the grid lays out; past it the rest are left out and the chart says so
// a key as a name: lifeExp → "Life exp"
const pretty = (k: string) => { const s = k.replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
type Measure = { k: string; name: string; short: string; log: boolean; fmt: (v: number) => string };

const pearson = (a: number[], b: number[]) => { const ma = d3.mean(a)!, mb = d3.mean(b)!; let s = 0, sa = 0, sb = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); sa += (v - ma) ** 2; sb += (b[i] - mb) ** 2; }); return s / Math.sqrt(sa * sb); };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  // the measures: every number key in the rows but the item's own fields; the meta's first, in its order, then the rest as they come.
  // Names from hints.names (hints.short on the diagonal), else the key; a log scale when a measure is all above zero and spans 3+
  // orders of magnitude (or hints.log)
  const own = new Set(ctx.meta.fields.filter((fl) => !fl.series).map((fl) => fl.name)), seen: string[] = [];
  for (const r of d.slice(0, 300)) for (const k of Object.keys(r)) if (!own.has(k) && !seen.includes(k) && typeof r[k] === "number") seen.push(k);
  const order = ctx.meta.fields.map((fl) => fl.name), keys = [...order.filter((k) => seen.includes(k)), ...seen.filter((k) => !order.includes(k))];
  const names = hint<Record<string, string>>(ctx, "names") ?? {}, shorts = hint<Record<string, string>>(ctx, "short") ?? {}, logs = hint<string[]>(ctx, "log") ?? [];
  const M: Measure[] = keys.filter((k) => d.filter((r) => Number.isFinite(r[k])).length > 1).slice(0, MAX).map((k) => {
    const f = num(ctx, k), vs = d.map((r) => r[k]).filter(Number.isFinite), lo = d3.min(vs)!, hi = d3.max(vs)!, name = names[k] ?? pretty(k), sh = shorts[k] ?? name;
    return { k, name, short: sh, log: lo > 0 && (logs.includes(k) || hi / lo >= 1000), fmt: (v: number) => f(v) };
  });
  const n = M.length, left = keys.length - n;
  if (n < 2) return;
  const one = hint<string>(ctx, "item") ?? "item", many = hint<string>(ctx, "items") ?? `${one}s`;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide grid, the two notes on their own lines
  const W = narrow ? 340 : 600, L = narrow ? 4 : 24, T = 6, gap = narrow ? 6 : 8, S = (W - L - 4 - gap * (n - 1)) / n, H = T + n * S + gap * (n - 1) + (narrow ? 46 : 28), g = ctx.svg(W, H);
  const room = Math.max(12, Math.floor((S - 14) / 7.5)); // characters a diagonal name gets: 12, more when the panels are wide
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
      p.append("text").attr("class", "lab").attr("x", 8).attr("y", 18).style("font-size", "12px").style("font-weight", 700).text(M[i].short.length > room ? M[i].short.slice(0, room - 1) + "…" : M[i].short);
      p.append("text").attr("x", 8).attr("y", 32).style("font-size", "9.5px").text(M[i].log ? "log scale" : "");
    } else if (i > j) {
      const dots = p.append("g").selectAll<SVGCircleElement, Row>("circle").data(d).join("circle").attr("cx", (r) => sx[j](r[M[j].k])).attr("cy", (r) => sy[i](r[M[i].k])).attr("r", narrow ? 2.4 : 1.9).style("fill", ctx.ink(0)).style("fill-opacity", 0.55);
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
  // a reference line on the first column from meta (in the example, the GDP per person above which electricity for all is the rule),
  // drawn only when it suits this data's unit and range
  const f0 = num(ctx, M[0].k), thrH = hint(ctx, "xLine"), thrUnit = hint<string>(ctx, "xLineUnit"), col = 0;
  const e0 = sx[0].domain() as number[], thr = thrH != null && (thrUnit == null || thrUnit === f0.unit) && thrH > e0[0] && thrH < e0[1] ? thrH : null;
  if (thr != null) {
    for (let i = 1; i < n; i++) g.append("line").attr("x1", px(col) + sx[0](thr)).attr("x2", px(col) + sx[0](thr)).attr("y1", py(i) + 3).attr("y2", py(i) + S - 3).style("stroke", ctx.ink(1)).attr("stroke-dasharray", "2 3").style("pointer-events", "none");
    g.append("text").attr("x", px(0)).attr("y", narrow ? H - 26 : H - 8).style("font-size", "10.5px").style("fill", ctx.ink(1)).text(`dashed: ${f0(thr)}`);
  }
  g.append("text").attr("x", W - 4).attr("y", H - 8).attr("text-anchor", "end").style("font-size", "10.5px").text(`${narrow ? "tap" : "hover"} a dot to find that ${one} in every panel`);
  if (left > 0) g.append("text").attr("x", W - 4).attr("y", narrow ? H - 26 : H - 22).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`the first ${n} of ${keys.length} measures`);
  // linked highlighting: hovering a country rings it everywhere
  const ring = (c: any) => { allDots.forEach((s) => s.style("fill-opacity", c == null ? 0.55 : 0.15).attr("r", 1.9)); if (c != null) (byCountry.get(c) || []).forEach((e) => d3.select(e).raise().style("fill-opacity", 1).attr("r", 4)); };
  allDots.forEach((s) => s.on("pointerenter.link", (_e, r) => ring(r.country)).on("pointerleave.link", () => ring(null)));
  // the detail strip: of the items past the line, how many reach hints.count's mark on its measure ({v} in its note is that mark)
  const cnt = hint<{ key: string; atLeast: number; note: string }>(ctx, "count"), rich = thr == null ? [] : d.filter((r) => r[M[0].k] >= thr);
  if (thr != null && cnt && rich.some((r) => Number.isFinite(r[cnt.key]))) {
    const fc = num(ctx, cnt.key), hit = rich.filter((r) => r[cnt.key] >= cnt.atLeast);
    ctx.detail({ label: `Above ${f0(thr)}`, value: `${hit.length} of ${rich.length} ${many}`, note: cnt.note.replace("{v}", fc.short(cnt.atLeast)) });
  }
  ctx.onEnter(() => {
    allDots.forEach((s, k) => s.style("opacity", 0).transition().delay(dur(ctx, k * 80)).duration(dur(ctx, 500)).style("opacity", 1));
    d3.timeout(() => ctx.sound.whoosh(), dur(ctx, 100));
  });
};
export default render;
