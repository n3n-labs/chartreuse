import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { axisX, dur, num, fillRow } from "../../../lib/kit";

type Data = { years: number[]; bands: { key: string; name: string; values: number[] }[] };
const LAYERS = 4;
// each fold holds one nice step of the data (0.75 °C for the example), so four folds reach about the largest value
const niceStep = (raw: number) => { if (!(raw > 0)) return 1; const p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return p * [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].reduce((a, b) => (Math.abs(Math.log(b / m)) < Math.abs(Math.log(a / m)) ? b : a)); };

const render: ChartRender = (ctx) => {
  const { years, bands } = ctx.data as Data;
  const f = num(ctx, "values"), sg = (v: number) => (v > 0 ? "+" : ""), sv = (v: number) => sg(v) + f.short(v), fv = (v: number) => sg(v) + f(v);
  const STEP = niceStep(d3.max(bands, (b) => d3.max(b.values, (v) => Math.abs(v)))! / LAYERS);
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, each band's name above it at full width, a two-line legend, rows fill the height
  const W = narrow ? 340 : 600, lh = narrow ? 16 : 0, T = narrow ? 50 : 34, rowH = narrow ? fillRow(ctx, 340, bands.length, T + 30, 40, 70) - 4 - lh : 36, gap = 4 + lh, L = narrow ? 6 : 150, R = narrow ? 6 : 12, H = T + bands.length * (rowH + gap) + 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(years) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain([0, STEP]).range([rowH, 0]);
  const uid = Math.random().toString(36).slice(2, 8);
  const wipe = g.append("clipPath").attr("id", `hz-${uid}`).append("rect").attr("x", L).attr("y", 0).attr("height", H).attr("width", W - L - R);
  // legend: what each shade means
  const lg = g.append("g").attr("transform", `translate(${narrow ? 58 : L},10)`);
  const swatch = [...d3.range(LAYERS).map((k) => ({ k, warm: false })).reverse(), ...d3.range(LAYERS).map((k) => ({ k, warm: true }))];
  lg.selectAll("rect").data(swatch).join("rect").attr("x", (_s, i) => i * 22).attr("width", 20).attr("height", 10).attr("rx", 2).style("fill", (s) => (s.warm ? ctx.ink(1) : ctx.ink(0))).style("opacity", (s) => 0.25 + s.k * 0.23);
  lg.append("text").attr("x", -6).attr("y", 9).attr("text-anchor", "end").style("font-size", "10px").text("below 0");
  if (narrow) { lg.append("text").attr("x", swatch.length * 22 + 4).attr("y", 9).style("font-size", "10px").text("above 0"); lg.append("text").attr("x", -52).attr("y", 26).style("font-size", "10px").text(`each shade ${f(STEP)}`); }
  else lg.append("text").attr("x", swatch.length * 22 + 4).attr("y", 9).style("font-size", "10px").text(`above 0, each shade ${f(STEP)}`);
  const rows = g.selectAll("g.row").data(bands).join("g").attr("class", "row").attr("transform", (_b, i) => `translate(0,${T + lh + i * (rowH + gap)})`);
  rows.append("rect").attr("x", L).attr("width", W - L - R).attr("height", rowH).style("fill", "var(--grid)").style("opacity", 0.35);
  const layer = (vals: number[], k: number, sign: 1 | -1) => d3.area<number>().x((_v, i) => x(years[i])).y0(rowH).y1((v) => y(Math.max(0, Math.min(STEP, sign * v - k * STEP)))).curve(d3.curveStep)(vals);
  const paths = rows.append("g").attr("clip-path", `url(#hz-${uid})`).selectAll("path").data((b) => [...d3.range(LAYERS).map((k) => ({ b, k, s: 1 as const })), ...d3.range(LAYERS).map((k) => ({ b, k, s: -1 as const }))])
    .join("path").attr("d", (p) => layer(p.b.values, p.k, p.s)).style("fill", (p) => (p.s > 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", (p) => 0.25 + p.k * 0.23);
  const lat = (b: Data["bands"][number]) => b.key.replace("EQU", "0°").replace(/(\d+)([NS])/g, "$1°$2").replace("-", " to ");
  if (narrow) { const t = rows.append("text").attr("class", "lab").attr("x", L).attr("y", -4).style("font-size", "12px").style("font-weight", 600).text((b) => b.name);
    t.append("tspan").style("font-weight", 400).style("fill", "var(--muted)").text((b) => `  ${lat(b)}`); }
  else rows.append("text").attr("class", "lab").attr("x", L - 10).attr("y", rowH / 2 - 1).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 600).text((b) => b.name);
  if (!narrow) rows.append("text").attr("x", L - 10).attr("y", rowH / 2 + 12).attr("text-anchor", "end").style("font-size", "9px").text((b) => b.key.replace("EQU", "0°").replace(/(\d+)([NS])/g, "$1°$2").replace("-", " to "));
  axisX(g, x, H - 22, 7, (v) => `${v}`);
  // hover: one line through every band, values at the right of each row
  const cur = g.append("g").style("pointer-events", "none").style("opacity", 0);
  cur.append("line").attr("y1", T - 4 + lh).attr("y2", T + lh + bands.length * (rowH + gap)).style("stroke", "var(--fg)").style("opacity", 0.6);
  const vals = cur.selectAll("text").data(bands).join("text").attr("class", "v").attr("y", (_b, i) => T + lh + i * (rowH + gap) + rowH / 2 + 4).style("font-size", "11px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px");
  let last = -1;
  const at = (j: number, band?: Data["bands"][number], e?: Event) => {
    const px = x(years[j]), right = px > W - 90;
    cur.style("opacity", 1).select("line").attr("x1", px).attr("x2", px);
    vals.attr("x", px + (right ? -6 : 6)).attr("text-anchor", right ? "end" : "start").text((b) => sv(b.values[j]));
    const b = band ?? bands[0], avg = d3.mean(bands, (q) => q.values[j])!;
    ctx.detail({ label: `${b.name}, ${years[j]}`, value: fv(b.values[j]), note: `average across all rows that year: ${fv(avg)} (unweighted)` });
    if (e && band) ctx.tip.show(`${band.name}, ${years[j]}<br><b>${fv(band.values[j])}</b>`, e);
    if (j !== last) { last = j; if (band) ctx.sound.pop(bands.indexOf(band)); }
  };
  rows.append("rect").attr("x", L).attr("width", W - L - R).attr("height", rowH).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent, b) => at(Math.max(0, Math.min(years.length - 1, Math.round(x.invert(d3.pointer(e, g.node())[0]) - years[0]))), b, e))
    .on("pointerleave", () => { cur.style("opacity", 0); ctx.tip.hide(); last = -1; });
  const decades = years.filter((v) => v % 10 === 0);
  ctx.play(decades.length, (i) => at(years.indexOf(decades[i])), decades.map((v) => `${v}`));
  ctx.onEnter(() => {
    wipe.attr("width", 0).transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", W - L - R);
    paths.style("opacity", 0).transition().delay((p) => dur(ctx, 300) + p.k * dur(ctx, 220)).duration(dur(ctx, 500)).style("opacity", (p) => 0.25 + p.k * 0.23);
  });
};
export default render;
