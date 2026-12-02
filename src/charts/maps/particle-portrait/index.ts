import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type C = { id: string; country: string; continent: string; population: number };
// the "round" number (1, 2, 2.5, 5 × 10ⁿ) nearest to v on a log scale: what one dot stands for
const niceNear = (v: number) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v));
  return d3.least([1, 2, 2.5, 5, 10].map((m) => m * p), (c) => Math.abs(Math.log(c / v)))!; };
const CONT = ["Asia", "Africa", "Americas", "Europe", "Oceania"];
// places too small for the 1:110m map, drawn at their coordinates (lon, lat)
const SMALL: Record<string, [number, number]> = { "344": [114.17, 22.32], "702": [103.82, 1.35], "446": [113.54, 22.2], "048": [50.56, 26.07], "462": [73.51, 4.18], "470": [14.51, 35.9] };
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

// phones (docs/mobile.md): a ranked list under the drawing, each name above its bar and the value at the bar's end (a helper kept in this file)
const phoneList = <T,>(ctx: Ctx, g: d3.Selection<any, any, any, any>, rows: T[], o: { y: number; W: number; RH: number; head?: string; name: (r: T) => string; v: (r: T) => number; text: (r: T) => string; fill: (r: T) => string; info: (r: T) => { label: string; value: string; note?: string } }) => {
  const m = d3.max(rows, (r) => Math.abs(o.v(r))) || 1, bw = (r: T) => Math.max(2, (Math.abs(o.v(r)) / m) * (o.W - 74)), L = g.append("g");
  if (o.head) L.append("text").attr("class", "lab").attr("x", 2).attr("y", o.y - 10).style("font-weight", 700).text(o.head);
  const row = L.selectAll("g").data(rows).join("g").attr("transform", (_r, i) => `translate(0,${o.y + i * o.RH})`);
  row.append("rect").attr("width", o.W).attr("height", o.RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", 2).attr("y", o.RH * 0.42).style("font-size", "12px").text(o.name);
  row.append("rect").attr("x", 2).attr("y", o.RH * 0.5).attr("height", o.RH * 0.36).attr("rx", 3).attr("width", bw).style("fill", o.fill);
  const inside = (r: T) => bw(r) > o.W - 150; // a long bar carries its value inside its end
  row.append("text").attr("class", "v").attr("x", (r) => (inside(r) ? bw(r) - 4 : bw(r) + 8)).attr("y", o.RH * 0.68 + 4).attr("text-anchor", (r) => (inside(r) ? "end" : "start")).style("fill", (r) => (inside(r) ? "var(--fg)" : null)).style("font-size", "12px").text(o.text);
  bind(ctx, row, o.info, (_r, ) => 0);
  return row;
};
const render: ChartRender = (ctx) => {
  const d = (ctx.data as C[]).filter((c) => CONT.includes(c.continent));
  // one particle stands for a round amount that keeps the picture near 1,600 dots, whatever the data's scale
  const f = num(ctx, "population"), PER = niceNear(d3.sum(d, (c) => c.population) / 1620);
  // phones (docs/mobile.md): the dot map full width, then one row per continent (its colour, name and a bar of its dots) in place of the legend
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, MH = narrow ? 176 : 300, LT = MH + 34, RH = narrow ? fillRow(ctx, W, CONT.length, LT + 6, 40, 70) : 0;
  const H = narrow ? LT + CONT.length * RH + 6 : 340, g = ctx.svg(W, H), rand = rng(5);
  const geo = feature(world as any, (world as any).objects.countries) as any;
  geo.features = geo.features.filter((f: any) => f.id !== "010");
  const byId = new Map<string, any>(geo.features.map((f: any) => [f.id, f]));
  const proj = d3.geoEqualEarth().fitExtent([[4, 4], [W - 4, MH]], geo), path = d3.geoPath(proj);
  const land = g.append("path").attr("d", path(geo as any)).style("fill", "var(--hl)").style("stroke", "none");
  // one particle per PER, rounded per country
  type Pt = { c: C; ci: number; mx: number; my: number; cx: number; cy: number; sx: number; sy: number };
  const pts: Pt[] = [];
  for (const c of d) {
    const n = Math.round(c.population / PER); if (!n) continue;
    const f = byId.get(c.id), ci = CONT.indexOf(c.continent);
    for (let k = 0; k < n; k++) {
      let p: [number, number] | null = null;
      if (f) { const [[x0, y0], [x1, y1]] = path.bounds(f);
        for (let t = 0; t < 200 && !p; t++) { const q: [number, number] = [x0 + rand() * (x1 - x0), y0 + rand() * (y1 - y0)], ll = proj.invert!(q); if (ll && d3.geoContains(f, ll)) p = q; }
        if (!p) p = path.centroid(f) as [number, number];
      } else if (SMALL[c.id]) { const q = proj(SMALL[c.id])!; p = [q[0] + (rand() - 0.5) * 4, q[1] + (rand() - 0.5) * 4]; }
      if (p) pts.push({ c, ci, mx: p[0], my: p[1], cx: 0, cy: 0, sx: W / 2 + (rand() - 0.5) * W * 1.1, sy: MH / 2 + (rand() - 0.5) * MH * 1.2 });
    }
  }
  // continent piles: a sunflower spiral per continent, laid out left to right
  const totals = CONT.map((k) => pts.filter((p) => p.ci === CONT.indexOf(k)).length), gap = narrow ? 2.1 : 3.6;
  const radii = totals.map((n) => Math.sqrt(n) * gap * 0.62 + (narrow ? 3 : 6)), sumW = d3.sum(radii) * 2, pg = narrow ? 8 : 14;
  let acc = (W - sumW - 4 * pg) / 2;
  const centres = radii.map((r) => { const c = acc + r; acc += 2 * r + pg; return c; });
  CONT.forEach((_k, ci) => { pts.filter((p) => p.ci === ci).forEach((p, i) => { const a = i * 2.39996, r = Math.sqrt(i + 0.5) * gap * 0.62; p.cx = centres[ci] + Math.cos(a) * r; p.cy = MH / 2 + 10 + Math.sin(a) * r; }); });
  const contSum = CONT.map((k) => d3.sum(d.filter((x) => x.continent === k), (x) => x.population));
  const pileLab = g.append("g").selectAll("g").data(CONT).join("g").attr("transform", (_k, ci) => `translate(${centres[ci]},${MH / 2 + 10 - radii[ci] - 10})`);
  pileLab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", narrow ? "11px" : "12px").style("font-weight", 700).style("fill", (_k, ci) => ctx.ink(ci)).text((k) => (narrow ? k.slice(0, 3) : k));
  if (!narrow) pileLab.append("text").attr("class", "v").attr("y", (_k, ci) => radii[ci] * 2 + 30).attr("text-anchor", "middle").style("font-size", "11px").text((_k, ci) => f.short(contSum[ci]));
  const dots = g.append("g").selectAll("circle").data(pts).join("circle").attr("r", narrow ? 1.15 : 1.9).attr("cx", (p) => p.mx).attr("cy", (p) => p.my).style("fill", (p) => ctx.ink(p.ci));
  const pop = (c: C) => d3.sum(d.filter((x) => x.continent === c.continent), (x) => x.population);
  bind(ctx, dots, (p) => ({ label: p.c.country, value: f(p.c.population), note: `${Math.round(p.c.population / PER)} dots · ${p.c.continent} ${f.short(pop(p.c))}` }), (p) => p.ci + 1);
  // legend
  if (narrow) phoneList(ctx, g, d3.range(CONT.length), { y: LT, W, RH, head: `One dot = ${f(PER)}`, name: (i) => CONT[i], v: (i) => totals[i], text: (i) => `${totals[i]} dots · ${f.short(contSum[i])}`, fill: (i) => ctx.ink(i),
    info: (i) => ({ label: CONT[i], value: `${totals[i]} dots, about ${f(totals[i] * PER)}`, note: `${totals[i]} of ${pts.length} dots` }) });
  const lg = g.append("g").attr("transform", `translate(10,${H - 14})`).selectAll("g").data(narrow ? [] : CONT).join("g").attr("transform", (_k, i) => `translate(${i * 98},0)`);
  lg.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_k, i) => ctx.ink(i));
  lg.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text((k, i) => `${k} ${totals[i]}`);
  let mode: "map" | "piles" = "map";
  const set = (m: typeof mode, t: number) => { mode = m; bM.setAttribute("aria-pressed", String(m === "map")); bP.setAttribute("aria-pressed", String(m === "piles"));
    dots.transition().duration(t).delay(() => (t ? rand() * 400 : 0)).ease(d3.easeCubicInOut).attr("cx", (p) => (m === "map" ? p.mx : p.cx)).attr("cy", (p) => (m === "map" ? p.my : p.cy));
    pileLab.transition().duration(t).style("opacity", m === "piles" ? 1 : 0); land.transition().duration(t).style("opacity", m === "piles" ? 0.2 : 1); };
  const bM = ctx.button("Map", () => { if (mode !== "map") { ctx.sound.whoosh(); set("map", dur(ctx, 1100)); } }, true);
  const bP = ctx.button("Continents", () => { if (mode !== "piles") { ctx.sound.whoosh(); set("piles", dur(ctx, 1100)); } }, false);
  pileLab.style("opacity", 0);
  ctx.play(CONT.length, (i) => { dots.style("opacity", (p) => (p.ci === i ? 1 : 0.15)); ctx.detail({ label: CONT[i], value: `${totals[i]} dots, about ${f(totals[i] * PER)}`, note: `${totals[i]} of ${pts.length} dots; one dot = ${f(PER)}` }); }, CONT);
  ctx.detail({ label: "The world", value: `${pts.length} dots, one per ${f(PER)}`, note: `${totals[0]} of them in ${CONT[0]}` });
  ctx.onEnter(() => dots.attr("cx", (p) => p.sx).attr("cy", (p) => p.sy).style("opacity", 0).transition().duration(dur(ctx, 1600)).delay(() => rand() * 700).ease(d3.easeCubicOut).attr("cx", (p) => p.mx).attr("cy", (p) => p.my).style("opacity", 1));
};
export default render;
