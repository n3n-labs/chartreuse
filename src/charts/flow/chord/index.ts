import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Data = { groups: string[]; from: string; to: string; years: [number, number]; laureates: number; matrix: number[][] };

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
  // phones (docs/mobile.md): the ring full width with no names around it, then one row per group (its ink, name, and a bar of how many it sent)
  const D = ctx.data as Data, G = D.groups, M = D.matrix, narrow = ctx.width < 520, W = narrow ? 340 : 600, R = narrow ? 144 : 168, cx = W / 2, cy = narrow ? R + 26 : 520 / 2 + 4;
  const LT = 2 * R + 92, RH = narrow ? fillRow(ctx, W, G.length, LT + 6, 38, 64) : 0, H = narrow ? LT + G.length * RH + 6 : 520;
  const g = ctx.svg(W, H), root = g.append("g").attr("transform", `translate(${cx},${cy})`);
  const chords = d3.chordDirected().padAngle(0.045).sortSubgroups(d3.descending).sortChords(d3.descending)(M);
  const arc = d3.arc<d3.ChordGroup>().innerRadius(R).outerRadius(R + 14).cornerRadius(2);
  const ribbon = d3.ribbonArrow<d3.Chord, d3.ChordSubgroup>().radius(R - 2).padAngle(0.008).headRadius(narrow ? 7 : 9);
  const born = (i: number) => d3.sum(M[i]), at = (j: number) => d3.sum(M, (r) => r[j]);
  const f = num(ctx, "matrix"), outV = hint<string>(ctx, "outWord") ?? "sent", inV = hint<string>(ctx, "inWord") ?? "received";
  // a tick every nice step (1, 2, 2.5 or 5 × 10ⁿ) so the ring carries about 30 of them, a longer one every fourth
  const raw = d3.sum(M.flat()) / 32, p10 = 10 ** Math.floor(Math.log10(raw || 1)), step = p10 * ([1, 2, 2.5, 5, 10].find((m) => m * p10 >= raw) ?? 10);

  const rib = root.append("g").selectAll("path").data(chords).join("path").attr("d", ribbon as any)
    .style("fill", (c) => ctx.ink(c.source.index)).style("fill-opacity", 0.62).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  const grp = root.append("g").selectAll("g").data(chords.groups).join("g");
  grp.append("path").attr("d", arc).style("fill", (d) => ctx.ink(d.index));
  // ticks on the outside, labels beyond
  grp.each(function (d) { const k = (d.endAngle - d.startAngle) / d.value, el = d3.select(this);
    for (let n = 0; n * step <= d.value + 1e-9; n++) { const v = n * step; const a = d.startAngle + v * k - Math.PI / 2;
      el.append("line").attr("x1", Math.cos(a) * (R + 16)).attr("y1", Math.sin(a) * (R + 16)).attr("x2", Math.cos(a) * (R + (n % 4 ? 19 : 22))).attr("y2", Math.sin(a) * (R + (n % 4 ? 19 : 22))).style("stroke", "var(--muted)").style("opacity", 0.6); } });
  const lab = grp.filter(() => !narrow).append("g").attr("transform", (d) => { const a = (d.startAngle + d.endAngle) / 2 - Math.PI / 2, r = R + 34, y = Math.sin(a) * r; return `translate(${Math.cos(a) * r},${y < -60 ? y - 22 : y < 60 ? y - 8 : y})`; });
  const anchor = (d: d3.ChordGroup) => { const a = (d.startAngle + d.endAngle) / 2; return Math.abs(Math.sin(a)) < 0.25 ? "middle" : Math.sin(a) > 0 ? "start" : "end"; };
  lab.append("text").attr("class", "lab").attr("text-anchor", anchor).style("font-weight", 650).attr("y", 0).text((d) => G[d.index]);
  lab.append("text").attr("class", "v").attr("text-anchor", anchor).attr("y", 14).style("font-size", "10.5px").text((d) => `${outV} ${f.short(born(d.index))}`);
  lab.append("text").attr("class", "v").attr("text-anchor", anchor).attr("y", 27).style("font-size", "10.5px").style("fill", "var(--muted)").text((d) => `${inV} ${f.short(at(d.index))}`);

  const info = (c: d3.Chord) => { const a = c.source.index, b = c.target.index;
    return a === b ? { label: `${G[a]} → ${G[a]}`, value: f(M[a][a]), note: `${f.short(M[a][a])} of the ${f.short(born(a))} ${outV} there stayed` }
      : { label: `${G[a]} → ${G[b]}`, value: f(M[a][b]), note: M[b][a] ? `${f.short(M[b][a])} went the other way` : "none went the other way" }; };
  bind(ctx, rib, info, (c) => c.source.index);
  bind(ctx, grp, (d) => ({ label: G[d.index], value: `${f.short(born(d.index))} ${outV}, ${f.short(at(d.index))} ${inV}${f.word ? " " + f.word : ""}`, note: `${f.short(at(d.index) - M[d.index][d.index])} of those ${inV} there came from elsewhere` }), (d) => d.index);
  const show = (i: number | null) => rib.style("fill-opacity", (c) => (i == null ? 0.62 : c.source.index === i || c.target.index === i ? 0.85 : 0.06));
  grp.on("pointerenter.f", (_e, d) => show(d.index)).on("pointerleave.f", () => show(null));
  rib.on("pointerenter.f", function () { rib.style("fill-opacity", 0.08); d3.select(this).style("fill-opacity", 0.92); }).on("pointerleave.f", () => show(null));

  if (narrow) phoneList(ctx, g, d3.range(G.length), { y: LT, W, RH, head: `${outV[0].toUpperCase() + outV.slice(1)} and ${inV}`, name: (i) => G[i], v: born, text: (i) => `${f.short(born(i))} · ${inV} ${f.short(at(i))}`, fill: (i) => ctx.ink(i),
    info: (i) => ({ label: G[i], value: `${f.short(born(i))} ${outV}, ${f.short(at(i))} ${inV}${f.word ? " " + f.word : ""}`, note: `${f.short(at(i) - M[i][i])} of those ${inV} there came from elsewhere` }) })
    .on("pointerenter.f", (_e, i) => show(i)).on("pointerleave.f", () => show(null));
  ctx.play(G.length, (i) => { show(i); const ab = at(i) - M[i][i];
    ctx.detail({ label: G[i], value: `${inV} ${f(at(i))}`, note: `${f.short(ab)} came from elsewhere; ${f.short(born(i) - M[i][i])} ${outV} there went elsewhere` }); ctx.sound.tick(); }, G);

  ctx.onEnter(() => {
    grp.select("path").attr("transform", "scale(0.9)").style("opacity", 0).transition().duration(dur(ctx, 600)).delay((_d, i) => i * 70).attr("transform", "scale(1)").style("opacity", 1);
    rib.style("opacity", 0).transition().duration(dur(ctx, 700)).delay((c) => 450 + c.source.index * 110).style("opacity", 1).on("start", (_c, i) => { if (i === 0) ctx.sound.chime(); });
  });
};
export default render;
