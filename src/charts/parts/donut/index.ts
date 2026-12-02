import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Part = { animal: string; then: number; now: number };
type Data = { thenYear: number; nowYear: number; parts: Part[] };

const render: ChartRender = (ctx) => {
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing
  const { thenYear, nowYear, parts } = ctx.data as Data;
  // phones: the ring centred and as wide as the drawing allows, one row per part under it, rows taller when there is height to fill
  const W = narrow ? 340 : 600, R = narrow ? 128 : 122, r0 = narrow ? 80 : 74, pull = 14, cx = narrow ? W / 2 : 300, cy = narrow ? R + pull + 6 : 182;
  const RH = narrow ? fillRow(ctx, W, parts.length, cy + R + 30, 28, 44) : 24, H = narrow ? cy + R + 30 + parts.length * RH : 350, g = ctx.svg(W, H);
  const hi = 0; // the part that matters: the first row
  const f = num(ctx, "now");
  let key: "then" | "now" = "now";
  const pie = d3.pie<Part>().sort(null).padAngle(0.012).value((p) => p[key]);
  const arc = d3.arc<d3.PieArcDatum<Part>>().innerRadius(r0).outerRadius(R).cornerRadius(4);
  const mid = (a: d3.PieArcDatum<Part>) => (a.startAngle + a.endAngle) / 2;
  const off = (a: d3.PieArcDatum<Part>) => (a.index === hi ? pull : 0);
  const shift = (a: d3.PieArcDatum<Part>) => `translate(${Math.sin(mid(a)) * off(a)},${-Math.cos(mid(a)) * off(a)})`;

  const root = g.append("g").attr("transform", `translate(${cx},${cy})`);
  let arcs = pie(parts);
  const slice = root.selectAll("path").data(arcs).join("path").attr("d", arc).attr("transform", shift)
    .style("fill", (a) => (a.index === hi ? ctx.ink(0) : ctx.rest)).style("stroke", "var(--surface)").attr("stroke-width", 1.5)
    .style("fill-opacity", (a) => (a.index === hi ? 1 : 1 - a.index * 0.13));
  const center = root.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 8).style("font-size", "34px");
  const centerLab = root.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 28);

  // labels left and right of the ring, nudged apart so they never touch
  const labG = root.append("g");
  const drawLabels = () => {
    const tot = d3.sum(parts, (p) => p[key]);
    if (narrow) {
      const rowsG = labG.selectAll<SVGGElement, d3.PieArcDatum<Part>>("g").data(arcs, (a) => a.data.animal).join((en) => { const e = en.append("g"); e.append("rect"); e.append("text").attr("class", "lab n"); e.append("text").attr("class", "v p"); return e; })
        .attr("transform", (_a, i) => `translate(${-W / 2 + 8},${R + 44 + i * RH})`);
      rowsG.select("rect").attr("y", -10).attr("width", 12).attr("height", 12).attr("rx", 3).style("fill", (a) => (a.index === hi ? ctx.ink(0) : ctx.rest)).style("fill-opacity", (a) => (a.index === hi ? 1 : 1 - a.index * 0.13));
      rowsG.select("text.n").attr("x", 20).style("font-weight", (a) => (a.index === hi ? 700 : 500)).text((a) => a.data.animal);
      rowsG.select("text.p").attr("x", W - 16).attr("text-anchor", "end").style("font-size", "12px").style("fill", (a) => (a.index === hi ? ctx.ink(0) : "var(--fg)")).text((a) => `${(a.data[key] / tot * 100).toFixed(1)}%`);
      const h = parts[hi][key] / tot; center.text(`${Math.round(h * 100)}%`); centerLab.text(`${parts[hi].animal.toLowerCase()}, ${key === "now" ? nowYear : thenYear}`);
      return;
    }
    const L = arcs.map((a) => { const m = mid(a), side = Math.sin(m) >= 0 ? 1 : -1; return { a, m, side, y: -Math.cos(m) * (R + 26), share: a.data[key] / tot }; });
    for (const s of [-1, 1]) { const col = L.filter((l) => l.side === s).sort((p, q) => p.y - q.y); for (let i = 1; i < col.length; i++) if (col[i].y - col[i - 1].y < 30) col[i].y = col[i - 1].y + 30; }
    const lab = labG.selectAll<SVGGElement, (typeof L)[number]>("g").data(L, (l) => l.a.data.animal).join((en) => { const e = en.append("g"); e.append("polyline"); e.append("text").attr("class", "lab n"); e.append("text").attr("class", "v p"); return e; });
    lab.select("polyline").attr("points", (l) => { const e = R + 4 + off(l.a), x0 = Math.sin(l.m) * e, y0 = -Math.cos(l.m) * e, x1 = l.side * (R + 34); return `${x0},${y0} ${x1},${l.y} ${l.side * (R + 46)},${l.y}`; })
      .style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 0.8);
    lab.select("text.n").attr("x", (l) => l.side * (R + 50)).attr("y", (l) => l.y - 2).attr("text-anchor", (l) => (l.side > 0 ? "start" : "end")).style("font-weight", (l) => (l.a.index === hi ? 700 : 500)).text((l) => l.a.data.animal);
    lab.select("text.p").attr("x", (l) => l.side * (R + 50)).attr("y", (l) => l.y + 12).attr("text-anchor", (l) => (l.side > 0 ? "start" : "end")).style("font-size", "11px").style("fill", (l) => (l.a.index === hi ? ctx.ink(0) : "var(--muted)")).text((l) => `${(l.share * 100).toFixed(1)}%`);
    const h = parts[hi][key] / tot;
    center.text(`${Math.round(h * 100)}%`); centerLab.text(`${parts[hi].animal.toLowerCase()}, ${key === "now" ? nowYear : thenYear}`);
  };
  drawLabels();

  const info = (a: d3.PieArcDatum<Part>) => { const tot = d3.sum(parts, (p) => p[key]); return { label: `${a.data.animal}, ${key === "now" ? nowYear : thenYear}`, value: f(a.data[key]), note: `${(a.data[key] / tot * 100).toFixed(1)}% of the total · ×${(a.data.now / a.data.then).toFixed(1)} since ${thenYear}` }; };
  bind(ctx, slice, info, (a) => a.index);

  const swap = (k: "then" | "now", ms: number) => {
    key = k; const prev = arcs; arcs = pie(parts);
    slice.data(arcs).transition().duration(ms).ease(d3.easeCubicInOut).attrTween("d", (a, i) => { const f = d3.interpolate(prev[i], a); return (t) => arc(f(t))!; }).attr("transform", shift);
    drawLabels(); b1.setAttribute("aria-pressed", String(k === "then")); b2.setAttribute("aria-pressed", String(k === "now"));
  };
  const b1 = ctx.button(`${thenYear}`, () => swap("then", dur(ctx, 800)), false);
  const b2 = ctx.button(`${nowYear}`, () => swap("now", dur(ctx, 800)), true);
  ctx.play(2, (i) => { swap(i === 0 ? "then" : "now", dur(ctx, 800)); ctx.sound.whoosh(); }, [`${thenYear}`, `${nowYear}`]);

  ctx.onEnter(() => {
    // the ring sweeps round, then the highlighted slice slides out
    slice.attr("transform", null).transition().duration(dur(ctx, 900)).ease(d3.easeCubicOut).attrTween("d", (a) => { const f = d3.interpolate({ ...a, startAngle: 0, endAngle: 0 }, a); return (t) => arc(f(t))!; })
      .transition().duration(dur(ctx, 420)).ease(d3.easeBackOut.overshoot(2.2)).attr("transform", shift).on("end", (a) => { if (a.index === hi) ctx.sound.pop(0); });
    labG.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
