import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint, fillH , edge } from "../../../lib/kit";

type Row = { country: string; lowCarbon: number; kwh: number };
// The four corners, clockwise from top right. Ink order follows this list.
// Corner names come from meta hints (q1Name, q1Note … q4Name, q4Note); without them, plain "high/low" names.
const QIDS = ["both", "fossil", "short", "clean"];

type Box = { x: number; y: number; w: number; h: number };
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide drawing that fills the height it is given
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 490) : 470, M = { t: 30, r: 16, b: 40, l: 40 }, g = ctx.svg(W, H);
  const fx = num(ctx, "kwh"), fy = num(ctx, "lowCarbon");
  const desc = (f: typeof fx, k: string) => (f.field as { description?: string } | undefined)?.description || k;
  const xs = d.map((r) => r.kwh), xlo = d3.min(xs)!, xhi = d3.max(xs)!, logX = xlo > 0 && xhi / xlo > 30;
  // split: the median item on x; on y the meta's split (half, for shares) when it suits this data, else the median
  const [ylo0, yhi0] = domainFor(ctx, d.map((r) => r.lowCarbon), "lowCarbon", { whole: true });
  const ySplit = hint(ctx, "ySplit"), ySplitUnit = hint<string>(ctx, "ySplitUnit");
  const mx = d3.median(d, (r) => r.kwh)!, my = ySplit != null && (ySplitUnit == null || ySplitUnit === fy.unit) && ySplit > ylo0 && ySplit < yhi0 ? ySplit : d3.median(d, (r) => r.lowCarbon)!;
  // the split sits at the centre of the plot, so the four corners are the same size: each axis reaches as far past the split on both sides as the data does on its wider side
  const xDom: [number, number] = logX ? (() => { const k = Math.max(mx / xlo, xhi / mx) * 1.4; return [mx / k, mx * k]; })() : (() => { const [a0, a1] = domainFor(ctx, xs, "kwh", { zero: false }), h = Math.max(mx - a0, a1 - mx); return [mx - h, mx + h]; })();
  const x = (logX ? d3.scaleLog().domain(xDom) : d3.scaleLinear().domain(xDom)).range([M.l, W - M.r]);
  const yh = Math.max(my - ylo0, yhi0 - my), ylo = my - yh, yhi = my + yh, pad = (yhi - ylo) * 0.16;
  const y = d3.scaleLinear().domain([ylo - pad, yhi + pad]).range([H - M.b, M.t]); // headroom above and below the data's range for the corner names
  const Q = QIDS.map((id, i) => ({ id, name: hint<string>(ctx, `q${i + 1}Name`) ?? ["High, high", "High, low", "Low, low", "Low, high"][i], hint: hint<string>(ctx, `q${i + 1}Note`) ?? "" }));
  const qOf = (r: Row) => (r.kwh >= mx ? (r.lowCarbon >= my ? 0 : 1) : r.lowCarbon >= my ? 3 : 2);
  const n = Q.map((_q, i) => d.filter((r) => qOf(r) === i).length);
  // corner panels, faintly tinted
  const cx = x(mx), cy = y(my);
  const top = y(yhi), bot = y(ylo);
  const panels: [number, number, number, number][] = [[cx, top, W - M.r, cy], [cx, cy, W - M.r, bot], [M.l, cy, cx, bot], [M.l, top, cx, cy]];
  const pan = g.append("g").selectAll("rect").data(panels).join("rect").attr("x", (p) => p[0]).attr("y", (p) => p[1]).attr("width", (p) => p[2] - p[0]).attr("height", (p) => p[3] - p[1])
    .style("fill", (_p, i) => ctx.ink(i)).style("opacity", 0.06);
  // ticks
  // x ticks: 1-3-10 steps on a log axis, plain nice steps otherwise
  const xt = logX ? d3.range(Math.floor(Math.log10(xDom[0])), Math.ceil(Math.log10(xDom[1])) + 1).flatMap((e) => [10 ** e, 3 * 10 ** e]).filter((v) => v >= x.domain()[0] && v <= x.domain()[1]) : x.ticks(6);
  g.append("g").selectAll("text").data(xt.length > (narrow ? 4 : 7) ? xt.filter((_v, i) => i % 2 === 0) : xt).join("text").attr("class", "v").attr("x", (v) => x(v)).attr("y", H - M.b + 18).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fx.short(v));
  const yt = fy.format === "percent" && ylo === 0 && yhi === 100 ? [0, 25, 50, 75, 100] : d3.scaleLinear().domain([ylo, yhi]).ticks(4);
  g.append("g").selectAll("text").data(yt).join("text").attr("class", "v").attr("x", M.l - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => fy.short(v));
  // axis names from the fields' descriptions (arrows apart, so the words are the meta's own)
  g.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(logX ? "(log) →" : "→");
  g.append("text").attr("x", W - M.r - (logX ? 48 : 14)).attr("y", H - 4).attr("text-anchor", "end").style("font-size", "11px").text(narrow ? desc(fx, "kwh").split(", ")[0] : desc(fx, "kwh"));
  g.append("text").attr("x", 6).attr("y", 12).style("font-size", "11px").text("↑");
  g.append("text").attr("x", 18).attr("y", 12).style("font-size", "11px").text(narrow ? desc(fy, "lowCarbon").split(", ")[0] : desc(fy, "lowCarbon"));
  // the crosshair
  const vline = g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", top).attr("y2", bot).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  const hline = g.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", cy).attr("y2", cy).style("stroke", "var(--muted)").attr("stroke-dasharray", "3 4");
  if (!narrow) g.append("text").attr("class", "v").attr("x", cx).attr("text-anchor", "middle").attr("y", bot + 16).style("font-size", "10px").style("fill", "var(--muted)").text(`median ${fx(mx)}`);
  // corner labels (also buttons)
  const corner = [[W - M.r - 4, top - 22, "end"], [W - M.r - 4, bot + 16, "end"], [M.l + 4, bot + 16, "start"], [M.l + 4, top - 22, "start"]] as const;
  const cl = g.append("g").selectAll("g").data(Q).join("g").attr("transform", (_q, i) => `translate(${corner[i][0]},${corner[i][1]})`).style("cursor", "pointer");
  cl.append("text").attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "13px").style("font-weight", 700).style("fill", (_q, i) => ctx.ink(i)).text((q) => q.name);
  cl.append("text").attr("class", "v").attr("y", 15).attr("text-anchor", (_q, i) => corner[i][2]).style("font-size", "10px").text((_q, i) => `${n[i]} of ${d.length}`);
  const taken: Box[] = Q.map((q, i) => { const w = q.name.length * 7.4; return { x: corner[i][2] === "end" ? corner[i][0] - w : corner[i][0], y: corner[i][1] - 13, w, h: 32 }; });
  // dots
  const dots = g.append("g").selectAll("circle").data(d).join("circle").attr("cx", (r) => x(r.kwh)).attr("cy", (r) => y(r.lowCarbon)).attr("r", narrow ? 6 : 5)
    .style("fill", (r) => ctx.ink(qOf(r))).style("stroke", edge).attr("stroke-width", 1);
  bind(ctx, dots, (r) => ({ label: r.country, value: `${fy(r.lowCarbon)} · ${fx(r.kwh)}`, note: Q[qOf(r)].name }), qOf);
  // callouts without collisions
  const labs: { r: Row; x: number; y: number; a: string }[] = [];
  d.forEach((r) => taken.push({ x: x(r.kwh) - 4, y: y(r.lowCarbon) - 4, w: 8, h: 8 }));
  // the names in hints.callouts (calloutsPhone on phones) when the data has at least three of them, else the extremes on each axis
  let picks = ((narrow ? hint<string[]>(ctx, "calloutsPhone") : null) ?? hint<string[]>(ctx, "callouts") ?? []).map((name) => d.find((k) => k.country === name)).filter((r): r is Row => !!r);
  if (picks.length < 3) { const by = (k: "kwh" | "lowCarbon") => d.slice().sort((a, b) => a[k] - b[k]); picks = [...new Set([...by("kwh").slice(0, 3), ...by("kwh").slice(-3), ...by("lowCarbon").slice(0, 3), ...by("lowCarbon").slice(-3)])].slice(0, narrow ? 6 : 12); }
  for (const r of picks) {
    const name = r.country;
    const px = x(r.kwh), py = y(r.lowCarbon), w = name.length * 6.2 + 4;
    for (const [dx, dy, a] of [[8, 4, "start"], [-8, 4, "end"], [0, -9, "middle"], [0, 17, "middle"]] as const) {
      const bx = a === "start" ? px + dx : a === "end" ? px + dx - w : px - w / 2, b = { x: bx, y: py + dy - 10, w, h: 12 };
      if (b.x < M.l || b.x + w > W - M.r || b.y < top || b.y + 12 > bot || taken.some((t) => hits(t, b))) continue;
      taken.push(b); labs.push({ r, x: px + dx, y: py + dy, a }); break;
    }
  }
  const lab = g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y).attr("text-anchor", (l) => l.a)
    .style("font-size", "10.5px").style("paint-order", "stroke").style("stroke", edge).style("stroke-width", 3).text((l) => l.r.country);
  const show = (i: number | null) => { dots.style("opacity", (r) => (i == null || qOf(r) === i ? 1 : 0.12)); pan.style("opacity", (_p, j) => (i === j ? 0.16 : 0.06)); lab.style("opacity", (l) => (i == null || qOf(l.r) === i ? 1 : 0.15)); };
  cl.on("pointerenter", (_e, q) => { const i = Q.indexOf(q); show(i); ctx.sound.pop(i); ctx.detail({ label: q.name, value: `${n[i]} of ${d.length}`, note: q.hint || undefined }); }).on("pointerleave", () => show(null));
  // motion: every dot starts on the crosshair and springs out to its corner
  ctx.onEnter(() => {
    dots.attr("cx", cx).attr("cy", cy).transition().duration(dur(ctx, 1000)).delay((_r, i) => (i % 20) * 22).ease(d3.easeBackOut.overshoot(1.2)).attr("cx", (r) => x(r.kwh)).attr("cy", (r) => y(r.lowCarbon));
    vline.attr("y2", top).transition().duration(dur(ctx, 500)).attr("y2", bot);
    hline.attr("x2", M.l).transition().duration(dur(ctx, 500)).attr("x2", W - M.r);
    lab.style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
