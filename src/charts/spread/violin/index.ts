import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, gridY, dur, num, domainFor, fillH, hint } from "../../../lib/kit";

type Row = { name: string; category: string; year: number; age: number };

// groups come from the data: the hinted order first (the example's colours), new ones after in data order;
// past `max` the smallest fold into "Other"
const groupsOf = <R,>(rows: R[], key: (r: R) => string, known: string[] = [], max = 8) => {
  const by = d3.group(rows, key), names = [...known.filter((k) => by.has(k)), ...[...by.keys()].filter((k) => !known.includes(k))];
  const keep = new Set([...names].sort((a, b) => by.get(b)!.length - by.get(a)!.length).slice(0, names.length > max ? max - 1 : max));
  const out = names.filter((c) => keep.has(c)).map((c, ci) => ({ c, ci, v: by.get(c)! }));
  return names.length > max ? [...out, { c: "Other", ci: max, v: names.filter((c) => !keep.has(c)).flatMap((c) => by.get(c)!) }] : out;
};
const inkOf = (ctx: Ctx, i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six inks, then the resting colour
const fit = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s); // long names cut to the violin's width

// Gaussian kernel density, evaluated on a grid
const kde = (vals: number[], grid: number[], bw: number) => grid.map((t) => [t, d3.mean(vals, (v) => Math.exp(-0.5 * ((t - v) / bw) ** 2))! / (bw * Math.sqrt(2 * Math.PI))] as [number, number]);

const render: ChartRender = (ctx) => {
  const rows = (ctx.data as Row[]).filter((r) => r.category != null && Number.isFinite(r.age));
  // the example's words live in meta.hints: shorter names for groups, a phone abbreviation, the noun counted and what a group is
  const names = hint<Record<string, string>>(ctx, "groupNames") ?? {}, abbr = hint<Record<string, string>>(ctx, "shortNames") ?? {};
  const noun = hint<string>(ctx, "noun") ?? "values", groupWord = hint<string>(ctx, "groupWord") ?? "group";
  // phones (docs/mobile.md): 340 wide; the violins stay side by side, each name and count on two short lines under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440) : 400, L = narrow ? 30 : 40, R = 8, T = 30, B = narrow ? 56 : 46, g = ctx.svg(W, H);
  const f = num(ctx, "age"), dom = domainFor(ctx, rows.map((r) => r.age), "age", { zero: false }), span = dom[1] - dom[0];
  const y = d3.scaleLinear().domain(dom).range([H - B, T]);
  // density grid over the axis, bandwidth in proportion to the range (4 years for the example)
  const grid = d3.range(0, 86).map((i) => dom[0] + (span * i) / 85), bw = span * 0.047;
  const groups = groupsOf(rows, (r) => String(r.category), hint<string[]>(ctx, "groups")).map(({ c: cat, ci, v: v0 }) => {
    const v = [...v0].sort((a, b) => a.age - b.age), a = v.map((r) => r.age);
    return { cat, short: names[cat] ?? cat, ci, v, n: a.length, med: d3.median(a)!, q1: d3.quantile(a, 0.25)!, q3: d3.quantile(a, 0.75)!, young: v[0], old: v[v.length - 1], dens: kde(a, grid, bw) };
  }).sort((a, b) => a.med - b.med);
  const x = d3.scaleBand().domain(groups.map((d) => d.cat)).range([L, W - R]).padding(0.12);
  const wmax = d3.max(groups, (d) => d3.max(d.dens, (p) => p[1]))!;
  const w = d3.scaleLinear().domain([0, wmax]).range([0, x.bandwidth() / 2]);
  gridY(g, y, L, W - L - R, 5, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 14).style("font-size", "11px").text((f.field as { description?: string } | undefined)?.description ?? f.word);
  const G = g.selectAll("g.v").data(groups).join("g").attr("class", "v").attr("transform", (d) => `translate(${x(d.cat)! + x.bandwidth() / 2},0)`);
  const shape = (k: number) => (d: (typeof groups)[number]) => d3.area<[number, number]>().curve(d3.curveBasis).y((p) => y(p[0])).x0((p) => -w(p[1]) * k).x1((p) => w(p[1]) * k)(d.dens.filter((p) => p[1] > wmax * 0.012))!;
  const vio = G.append("path").attr("d", shape(1)).style("fill", (d) => inkOf(ctx, d.ci)).style("fill-opacity", 0.8).style("stroke", (d) => inkOf(ctx, d.ci)).attr("stroke-width", 1);
  // inner quartile bar and median dot
  G.append("rect").attr("x", -3).attr("width", 6).attr("y", (d) => y(d.q3)).attr("height", (d) => y(d.q1) - y(d.q3)).attr("rx", 3).style("fill", "var(--fg)").style("opacity", 0.75).style("pointer-events", "none");
  G.append("circle").attr("cy", (d) => y(d.med)).attr("r", 4.5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.5).style("pointer-events", "none");
  G.append("text").attr("class", "v").attr("x", narrow ? 0 : 9).attr("y", (d) => (narrow ? y(d.q3) - 6 : y(d.med) + 4)).attr("text-anchor", narrow ? "middle" : null).style("font-size", "11px").style("pointer-events", "none")
    .call((t) => { if (narrow) t.style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3); }).text((d) => f.short(d.med));
  G.append("text").attr("class", "lab").attr("y", H - B + 18).attr("text-anchor", "middle").style("font-weight", 600).call((t) => { if (narrow) t.style("font-size", "11px"); }).text((d) => fit(narrow ? abbr[d.cat] ?? d.short : d.short, Math.max(3, Math.floor(narrow ? x.step() / 8 : x.bandwidth() / 7.5))));
  if (narrow) g.append("text").attr("class", "v").attr("x", W - R).attr("y", H - 2).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`${noun} under each name`);
  G.append("text").attr("class", "v").attr("y", H - B + (narrow ? 34 : 32)).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text((d) => (narrow ? `${d.n}` : `${d.n} ${noun}`));
  // youngest and oldest ever as small ticks
  const ends = G.selectAll("g.e").data((d) => [d.young, d.old].map((r) => ({ r, d }))).join("g").attr("class", "e");
  ends.append("circle").attr("cy", (e) => y(e.r.age)).attr("r", 3).style("fill", (e) => inkOf(ctx, e.d.ci));
  bind(ctx, ends, (e) => ({ label: e.r.name, value: f(e.r.age), note: `${e.d.short}, ${e.r.year}: the ${e.r === e.d.young ? "lowest" : "highest"} in this ${groupWord}` }), (e) => e.d.ci);
  const info = (d: (typeof groups)[number]) => ({ label: d.short, value: `median ${f(d.med)}`, note: `middle half ${f.short(d.q1)}–${f.short(d.q3)}; lowest ${d.young.name} (${f.short(d.young.age)}), highest ${d.old.name} (${f.short(d.old.age)})` });
  bind(ctx, vio, info, (d) => d.ci);
  ctx.onEnter(() => vio.attr("d", shape(0.02)).transition().duration(dur(ctx, 900)).delay((_d, i) => i * 120).ease(d3.easeBackOut.overshoot(1.2)).attr("d", shape(1)).on("start", (_d, i) => ctx.sound.pop(i)));
};
export default render;
