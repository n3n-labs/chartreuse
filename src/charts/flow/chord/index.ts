import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Data = { groups: string[]; from: string; to: string; years: [number, number]; laureates: number; matrix: number[][] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, G = D.groups, M = D.matrix, W = 600, H = 520, R = 168, cx = W / 2, cy = H / 2 + 4;
  const g = ctx.svg(W, H), root = g.append("g").attr("transform", `translate(${cx},${cy})`);
  const chords = d3.chordDirected().padAngle(0.045).sortSubgroups(d3.descending).sortChords(d3.descending)(M);
  const arc = d3.arc<d3.ChordGroup>().innerRadius(R).outerRadius(R + 14).cornerRadius(2);
  const ribbon = d3.ribbonArrow<d3.Chord, d3.ChordSubgroup>().radius(R - 2).padAngle(0.008).headRadius(9);
  const born = (i: number) => d3.sum(M[i]), at = (j: number) => d3.sum(M, (r) => r[j]);

  const rib = root.append("g").selectAll("path").data(chords).join("path").attr("d", ribbon as any)
    .style("fill", (c) => ctx.ink(c.source.index)).style("fill-opacity", 0.62).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  const grp = root.append("g").selectAll("g").data(chords.groups).join("g");
  grp.append("path").attr("d", arc).style("fill", (d) => ctx.ink(d.index));
  // ticks every 25 laureates on the outside, labels beyond
  grp.each(function (d) { const k = (d.endAngle - d.startAngle) / d.value, el = d3.select(this);
    for (let v = 0; v <= d.value; v += 25) { const a = d.startAngle + v * k - Math.PI / 2;
      el.append("line").attr("x1", Math.cos(a) * (R + 16)).attr("y1", Math.sin(a) * (R + 16)).attr("x2", Math.cos(a) * (R + (v % 100 ? 19 : 22))).attr("y2", Math.sin(a) * (R + (v % 100 ? 19 : 22))).style("stroke", "var(--muted)").style("opacity", 0.6); } });
  const lab = grp.append("g").attr("transform", (d) => { const a = (d.startAngle + d.endAngle) / 2 - Math.PI / 2, r = R + 34, y = Math.sin(a) * r; return `translate(${Math.cos(a) * r},${y < -60 ? y - 22 : y < 60 ? y - 8 : y})`; });
  const anchor = (d: d3.ChordGroup) => { const a = (d.startAngle + d.endAngle) / 2; return Math.abs(Math.sin(a)) < 0.25 ? "middle" : Math.sin(a) > 0 ? "start" : "end"; };
  lab.append("text").attr("class", "lab").attr("text-anchor", anchor).style("font-weight", 650).attr("y", 0).text((d) => G[d.index]);
  lab.append("text").attr("class", "v").attr("text-anchor", anchor).attr("y", 14).style("font-size", "10.5px").text((d) => `born ${born(d.index)}`);
  lab.append("text").attr("class", "v").attr("text-anchor", anchor).attr("y", 27).style("font-size", "10.5px").style("fill", "var(--muted)").text((d) => `worked ${at(d.index)}`);

  const info = (c: d3.Chord) => { const a = c.source.index, b = c.target.index;
    return a === b ? { label: `Born and worked in ${G[a]}`, value: `${M[a][a]} laureates`, note: `${Math.round((M[a][a] / born(a)) * 100)}% of those born there` }
      : { label: `Born in ${G[a]} → worked in ${G[b]}`, value: `${M[a][b]} laureates`, note: M[b][a] ? `${M[b][a]} went the other way` : "none went the other way" }; };
  bind(ctx, rib, info, (c) => c.source.index);
  bind(ctx, grp, (d) => ({ label: G[d.index], value: `${born(d.index)} born, ${at(d.index)} worked there`, note: `${at(d.index) - M[d.index][d.index]} of those who worked there were born elsewhere` }), (d) => d.index);
  const show = (i: number | null) => rib.style("fill-opacity", (c) => (i == null ? 0.62 : c.source.index === i || c.target.index === i ? 0.85 : 0.06));
  grp.on("pointerenter.f", (_e, d) => show(d.index)).on("pointerleave.f", () => show(null));
  rib.on("pointerenter.f", function () { rib.style("fill-opacity", 0.08); d3.select(this).style("fill-opacity", 0.92); }).on("pointerleave.f", () => show(null));

  ctx.play(G.length, (i) => { show(i); const ab = at(i) - M[i][i];
    ctx.detail({ label: G[i], value: `${at(i)} laureates worked there when awarded`, note: `${ab} were born elsewhere; ${born(i) - M[i][i]} born there left` }); ctx.sound.tick(); }, G);

  ctx.onEnter(() => {
    grp.select("path").attr("transform", "scale(0.9)").style("opacity", 0).transition().duration(dur(ctx, 600)).delay((_d, i) => i * 70).attr("transform", "scale(1)").style("opacity", 1);
    rib.style("opacity", 0).transition().duration(dur(ctx, 700)).delay((c) => 450 + c.source.index * 110).style("opacity", 1).on("start", (_c, i) => { if (i === 0) ctx.sound.chime(); });
  });
};
export default render;
