import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { branch: string; sector: string; tonnes: number };
type Data = { year: number; branches: Row[] };


const render: ChartRender = (ctx) => {
  const { year, branches } = ctx.data as Data;
  const total = d3.sum(branches, (b) => b.tonnes);
  const groups = d3.groups(branches, (b) => b.branch).map(([name, rows]) => ({ name, rows: rows.sort((a, b) => b.tonnes - a.tonnes), t: d3.sum(rows, (r) => r.tonnes) })).sort((a, b) => b.t - a.t);
  const W = 600, H = 400, g = ctx.svg(W, H);
  const k = 150 / total, x0 = 14, x1 = 118, x2 = 236, x3 = 300, x4 = 396, mid = 200;
  // short names from the hint "short" ("Long name=Short; …"); numbers on the mouths in one scale picked from the data
  const SHORT: Record<string, string> = Object.fromEntries(String(hint<string>(ctx, "short") ?? "").split(";").map((x) => x.split("=").map((y) => y.trim())).filter((x) => x.length === 2 && x[0]));
  const f = num(ctx, "tonnes"), what = hint<string>(ctx, "what"), widthIs = hint<string>(ctx, "widthIs") ?? "amount";
  const e3 = f.format === "percent" || f.format === "currency" ? 0 : Math.max(0, Math.min(4, Math.floor(Math.log10(d3.max(branches, (b) => b.tonnes) || 1) / 3)));
  const div = 1000 ** e3, scaleName = ["", "thousand", "million", "billion", "trillion"][e3];
  const Gt = e3 ? (t: number) => d3.format(t / div < 10 ? ".1f" : ",.0f")(t / div) : f.short;
  const inUnits = [scaleName, f.word].filter(Boolean).join(" ");
  // outlets: one per sector, stacked with room for a label each
  const outs: (Row & { y0: number; y1: number; gi: number })[] = [];
  let yy = 26; groups.forEach((gr, gi) => { gr.rows.forEach((r) => { const w = r.tonnes * k; outs.push({ ...r, y0: yy, y1: yy + w, gi }); yy += w + Math.max(5, 19 - w); }); yy += 8; });
  const shift = (H - 14 - yy) / 2; outs.forEach((o) => { o.y0 += shift; o.y1 += shift; });
  // a channel between two vertical bands, with river-smooth banks
  const ribbon = (xa: number, a0: number, a1: number, xb: number, b0: number, b1: number) => { const m = (xa + xb) / 2; return `M${xa},${a0}C${m},${a0} ${m},${b0} ${xb},${b0}L${xb},${b1}C${m},${b1} ${m},${a1} ${xa},${a1}Z`; };
  type Ch = { id: string; label: string; t: number; d: string; mid: string; gi: number; level: number; row?: Row; cy?: number };
  const ch: Ch[] = [];
  // trunk
  const t0 = mid - 75;
  ch.push({ id: "trunk", label: `All${what ? " " + what : ""}, ${year}`, t: total, d: ribbon(x0, t0 + 40, t0 + 190, x1, t0, t0 + 150), mid: `M${x0},${mid + 40}C${(x0 + x1) / 2},${mid + 40} ${(x0 + x1) / 2},${mid} ${x1},${mid}`, gi: -1, level: 0 });
  // first fork: the five big branches; second fork: energy's seven channels
  let s = t0;
  groups.forEach((gr, gi) => { const mine = outs.filter((o) => o.gi === gi), w = gr.t * k, c = (mine[0].y0 + mine[mine.length - 1].y1) / 2, b0 = c - w / 2;
    ch.push({ id: gr.name, label: gr.name, t: gr.t, d: ribbon(x1, s, s + w, x2, b0, b0 + w) + `M${x2},${b0}H${x3}V${b0 + w}H${x2}Z`, mid: `M${x1},${s + w / 2}C${(x1 + x2) / 2},${s + w / 2} ${(x1 + x2) / 2},${c} ${x2},${c}H${x3}`, gi, level: 1, cy: c });
    let ss = b0; mine.forEach((o) => { const ww = o.y1 - o.y0;
      ch.push({ id: o.sector, label: SHORT[o.sector] || o.sector, t: o.tonnes, d: ribbon(x3, ss, ss + ww, x4, o.y0, o.y1) + `M${x4},${o.y0}H${x4 + 30}V${o.y1}H${x4}Z`, mid: `M${x3},${ss + ww / 2}C${(x3 + x4) / 2},${ss + ww / 2} ${(x3 + x4) / 2},${(o.y0 + o.y1) / 2} ${x4},${(o.y0 + o.y1) / 2}H${x4 + 30}`, gi, level: 2, row: o }); ss += ww; });
    s += w; });
  const water = (c: Ch) => `color-mix(in oklab, ${ctx.ink(0)} ${c.gi < 0 ? 100 : 92 - c.gi * 13}%, var(--surface))`;
  // land and sea
  g.append("rect").attr("x", x4 + 30).attr("y", 0).attr("width", W - x4 - 30).attr("height", H).style("fill", ctx.ink(0)).style("opacity", 0.06);
  d3.range(18, H, 16).forEach((yv, i) => g.append("path").attr("d", `M${x4 + 40 + (i % 2) * 8},${yv}q4,-3 8,0t8,0`).style("fill", "none").style("stroke", ctx.ink(0)).style("opacity", 0.18));
  const C = g.append("g").selectAll("g").data(ch).join("g");
  C.append("path").attr("d", (c) => c.d).style("fill", water).style("stroke", water).attr("stroke-width", 0.6);
  // the current: thin dashes drifting downstream
  const cur = C.append("path").attr("d", (c) => c.mid).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", (c) => (c.t * k > 6 ? 1.1 : 0)).attr("stroke-dasharray", "3 11").style("opacity", 0.55).style("pointer-events", "none");
  // labels at the river mouths, and the source
  const lab = g.append("g").style("pointer-events", "none").selectAll("g").data(outs).join("g").attr("transform", (o) => `translate(${x4 + 36},${(o.y0 + o.y1) / 2 + 4})`);
  lab.append("text").attr("class", "lab").style("font-size", "11px").text((o) => SHORT[o.sector] || o.sector);
  lab.append("text").attr("class", "v").attr("x", W - x4 - 40).attr("text-anchor", "end").style("font-size", "10.5px").text((o) => Gt(o.tonnes));
  g.selectAll("text.grp").data(groups.filter((gr) => gr.rows.length > 1)).join("text").attr("class", "lab").attr("x", (x2 + x3) / 2).attr("y", (gr) => { const c = ch.find((c) => c.level === 1 && c.id === gr.name)!; return c.cy! - (gr.t * k) / 2 - 5; })
    .attr("text-anchor", "middle").style("font-size", "10.5px").style("font-weight", 700).style("letter-spacing", "0.06em").text((gr) => gr.name.toUpperCase());
  g.append("text").attr("class", "big").attr("x", x0).attr("y", t0 - 24).style("font-size", "22px").text(f(total));
  g.append("text").attr("class", "lab").attr("x", x0).attr("y", t0 - 8).style("font-size", "11px").text(`${what ? "of " + what + ", " : "in "}${year}`);
  g.append("text").attr("x", x0).attr("y", t0 + 206).style("font-size", "10px").text(`river width = ${widthIs}${inUnits ? `; numbers in ${inUnits}` : ""}`);

  const info = (c: Ch) => ({ label: c.label, value: f(c.t), note: `${((c.t / total) * 100).toFixed(1)}% of the total in ${year}` });
  bind(ctx, C, info, (c) => Math.max(0, c.gi));
  C.on("pointerenter.hl", (_e, c) => C.style("opacity", (o) => (o === c || o.level < c.level && (o.gi === c.gi || o.gi < 0) ? 1 : 0.35))).on("pointerleave.hl", () => C.style("opacity", 1));
  const leaves = ch.filter((c) => c.level === 2);
  ctx.play(leaves.length, (i) => { const c = leaves[i]; C.style("opacity", (o) => (o === c || (o.level < 2 && (o.gi === c.gi || o.gi < 0)) ? 1 : 0.3)); ctx.detail(info(c)); }, leaves.map((c) => c.label));
  // the water arrives from upstream, then keeps drifting
  let raf = 0;
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    const id = `rd-${Math.round(Math.random() * 1e9)}`;
    const rect = g.append("clipPath").attr("id", id).append("rect").attr("x", 0).attr("y", 0).attr("height", H).attr("width", 0);
    C.attr("clip-path", `url(#${id})`); lab.style("opacity", 0);
    rect.transition().duration(dur(ctx, 1600)).ease(d3.easeCubicInOut).attr("width", W).on("end", () => { C.attr("clip-path", null); ctx.sound.whoosh(); });
    lab.transition().delay((_o, i) => 1200 + i * 50).duration(300).style("opacity", 1);
    const t0 = performance.now(); const tick = (t: number) => { cur.attr("stroke-dashoffset", -((t - t0) / 90) % 14); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick);
  });
  return () => cancelAnimationFrame(raf);
};
export default render;
