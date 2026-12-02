import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, legend, num, hint } from "../../../lib/kit";

type Row = { country: string; tonnes: number };
type Data = { year: number; countries: Row[] };

// Continents, for colour (six at most).
const CONT: Record<string, string> = { China: "Asia", India: "Asia", Japan: "Asia", Iran: "Asia", Indonesia: "Asia", "Saudi Arabia": "Asia", "South Korea": "Asia", Turkey: "Asia",
  "United States": "North America", Canada: "North America", Mexico: "North America", Russia: "Europe", Germany: "Europe", Brazil: "South America", "South Africa": "Africa", Australia: "Oceania" };
const SHORT: Record<string, string> = { "United States": "US", "Saudi Arabia": "Saudi Ar.", "South Korea": "S. Korea", "South Africa": "S. Africa" };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  const d = countries.slice().sort((a, b) => b.tonnes - a.tonnes);
  const conts = Array.from(new Set(d.map((r) => CONT[r.country] || "Other")));
  const W = 600, H = 520, g = ctx.svg(W, H);
  const N = 4, tw = 104, th = 52, fw = 56, fh = 28, cx = W / 2, base = 278;
  // biggest at the back, so the towers never hide the small ones
  const cells = d3.cross(d3.range(N), d3.range(N)).sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[0] - b[0]);
  const h = d3.scaleLinear().domain([0, d[0].tonnes]).range([0, 262]);
  // one floor per nice step of the data: the hint's step when it gives the tallest tower a sensible number of floors, else ~50 floors
  const nf = num(ctx, "tonnes"), hs = hint(ctx, "floor"), top0 = d[0].tonnes;
  const step = hs && top0 / hs >= 5 && top0 / hs <= 120 ? hs : d3.tickStep(0, top0, 50) || top0;
  const B = d.map((r, k) => { const [i, j] = cells[k]; const ox = cx + (i - j) * (tw / 2), oy = base + (i + j) * (th / 2) + th / 2 - fh / 2; return { ...r, k, i, j, ox, oy, hh: h(r.tonnes), cont: CONT[r.country] || "Other" }; });
  // the ground: a diamond of streets
  const gp = (i: number, j: number) => [cx + (i - j) * (tw / 2), base + (i + j) * (th / 2)] as [number, number];
  g.append("path").attr("d", `M${gp(0, 0)}L${gp(N, 0)}L${gp(N, N)}L${gp(0, N)}Z`).style("fill", "var(--rest)").style("opacity", 0.25);
  for (let k = 0; k <= N; k++) { g.append("line").attr("x1", gp(k, 0)[0]).attr("y1", gp(k, 0)[1]).attr("x2", gp(k, N)[0]).attr("y2", gp(k, N)[1]).style("stroke", "var(--surface)").attr("stroke-width", 3);
    g.append("line").attr("x1", gp(0, k)[0]).attr("y1", gp(0, k)[1]).attr("x2", gp(N, k)[0]).attr("y2", gp(N, k)[1]).style("stroke", "var(--surface)").attr("stroke-width", 3); }
  const faces = (b: (typeof B)[number], hh: number) => { const { ox, oy } = b, T = [ox, oy], R = [ox + fw / 2, oy + fh / 2], Bt = [ox, oy + fh], L = [ox - fw / 2, oy + fh / 2];
    const up = (p: number[]) => [p[0], p[1] - hh];
    const poly = (ps: number[][]) => "M" + ps.map((p) => p.join(",")).join("L") + "Z";
    // a floor line every step
    let floors = ""; for (let t = step; t < b.tonnes; t += step) { const yk = h(t) * (hh / Math.max(b.hh, 1e-6)); floors += `M${L[0]},${L[1] - yk}L${Bt[0]},${Bt[1] - yk}L${R[0]},${R[1] - yk}`; }
    return { left: poly([L, Bt, up(Bt), up(L)]), right: poly([Bt, R, up(R), up(Bt)]), top: poly([up(T), up(R), up(Bt), up(L)]), floors };
  };
  const bld = g.selectAll("g.b").data(B).join("g").attr("class", "b");
  const col = (b: (typeof B)[number]) => ctx.ink(conts.indexOf(b.cont));
  const draw = (sel: d3.Selection<SVGGElement, (typeof B)[number], any, any>, t: number) => sel.each(function (b) { const f = faces(b, b.hh * t), s = d3.select(this);
    s.select(".l").attr("d", f.left); s.select(".r").attr("d", f.right); s.select(".t").attr("d", f.top); s.select(".fl").attr("d", f.floors); });
  bld.append("path").attr("class", "l").style("fill", col).style("fill-opacity", 0.62);
  bld.append("path").attr("class", "r").style("fill", col).style("fill-opacity", 0.84);
  bld.append("path").attr("class", "t").style("fill", col);
  bld.append("path").attr("class", "fl").style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 0.6).style("opacity", 0.55);
  bld.selectAll("path.l, path.r, path.t").style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  draw(bld as any, 1);
  // name tags on the pavement in front of each tower, and the value on its roof
  const tag = g.append("g").style("pointer-events", "none").selectAll("g").data(B).join("g").attr("transform", (b) => `translate(${b.ox},${b.oy + fh + 13})`);
  tag.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((b) => SHORT[b.country] || b.country);
  const roof = g.append("g").style("pointer-events", "none").selectAll("text").data(B.filter((b) => b.k < 4)).join("text").attr("class", "v").attr("x", (b) => b.ox).attr("y", (b) => b.oy - b.hh - 6).attr("text-anchor", "middle").style("font-size", "11px").text((b) => nf.short(b.tonnes));
  legend(ctx, g, conts, 14, H - 10, 98);
  g.append("text").attr("x", 14).attr("y", 20).style("font-size", "10px").text(`each floor = ${nf(step)}`);

  const info = (b: (typeof B)[number]) => ({ label: b.country, value: nf(b.tonnes), note: `${b.cont} · rank ${b.k + 1} in ${year}` });
  bind(ctx, bld, info, (b) => b.k);
  bld.on("pointerenter.hl", (_e, b) => bld.style("opacity", (o) => (o === b ? 1 : 0.35))).on("pointerleave.hl", () => bld.style("opacity", 1));
  ctx.play(B.length, (i) => { bld.style("opacity", (o) => (o.k === i ? 1 : 0.3)); ctx.detail(info(B[i])); }, B.map((b) => b.country));
  // the city is built, back row first
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    roof.style("opacity", 0);
    bld.each(function (b) { const s = d3.select(this) as d3.Selection<SVGGElement, (typeof B)[number], any, any>;
      s.transition().delay(b.k * 70).duration(dur(ctx, 900)).ease(d3.easeCubicOut).tween("rise", () => (t) => draw(s, t)).on("start", () => b.k % 3 === 0 && ctx.sound.pop(b.k)); });
    roof.transition().delay(1300).duration(dur(ctx, 400)).style("opacity", 1);
  });
};
export default render;
