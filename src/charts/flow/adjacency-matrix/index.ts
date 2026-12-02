import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num } from "../../../lib/kit";

type Data = { year: number; finalists: string[]; totals: { country: string; jury: number; tele: number; total: number }[]; juryVoters: string[]; televoters: string[]; jury: number[][]; tele: number[][] };
type Cell = { r: number; c: number; v: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, F = D.finalists, W = 600, L = 116, T = 88, cw = 18.4, rh = 13.6;
  let mode: "tele" | "jury" = "tele", order: "cluster" | "points" | "abc" = "cluster";
  const voters = () => (mode === "tele" ? D.televoters : D.juryVoters), M = () => (mode === "tele" ? D.tele : D.jury);
  const nR = Math.max(D.televoters.length, D.juryVoters.length), H = T + nR * rh + 8, g = ctx.svg(W, H);
  const received = (c: number) => d3.sum(M(), (row) => row[c]);

  // orders: alphabetical; by points received; or clustered (rows and columns pulled towards whoever they trade points with)
  const orders = () => { const V = voters(), m = M();
    if (order === "abc") return { rows: d3.range(V.length).sort((a, b) => V[a].localeCompare(V[b])), cols: d3.range(F.length).sort((a, b) => F[a].localeCompare(F[b])) };
    let cols = d3.range(F.length).sort((a, b) => received(b) - received(a)), rows = d3.range(V.length);
    const bary = (w: number[], pos: Map<number, number>) => { const s = d3.sum(w); return s ? d3.sum(w, (x, i) => x * x * (pos.get(i) ?? 0)) / d3.sum(w, (x) => x * x) : 1e9; };
    const rowsBy = (cols: number[]) => { const p = new Map(cols.map((c, i) => [c, i])); return rows.slice().sort((a, b) => bary(m[a], p) - bary(m[b], p)); };
    if (order === "points") return { rows: rowsBy(cols), cols };
    for (let k = 0; k < 12; k++) { rows = rowsBy(cols); const p = new Map(rows.map((r, i) => [r, i])); cols = cols.slice().sort((a, b) => bary(m.map((row) => row[a]), p) - bary(m.map((row) => row[b]), p)); }
    return { rows, cols };
  };

  const grid = g.append("g"), rowLab = g.append("g"), colLab = g.append("g");
  // the top score (12 in the example) gets its own ink; the rest shade up to the score below it
  const fp = num(ctx, "tele, jury"), ft = num(ctx, "totals"), vmax = d3.max([...D.tele, ...D.jury].flat()) || 1;
  const one = (v: number) => (v === 1 && /s$/.test(fp.word) ? `1 ${fp.word.slice(0, -1)}` : fp(v));
  const ink = (v: number) => (v === vmax ? ctx.ink(1) : ctx.ink(0));
  const op = (v: number) => (v === vmax ? 1 : Math.min(1, 0.15 + (v / ((vmax * 10) / 12)) * 0.75));
  const hl = g.append("rect").style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1).style("opacity", 0).style("pointer-events", "none");

  const draw = (ms: number) => {
    const V = voters(), m = M(), { rows, cols } = orders(), ry = new Map(rows.map((r, i) => [r, T + i * rh])), cx = new Map(cols.map((c, i) => [c, L + i * cw]));
    const cells: Cell[] = []; V.forEach((_v, r) => F.forEach((_f, c) => cells.push({ r, c, v: m[r][c] })));
    const key = (d: Cell) => `${V[d.r]}|${F[d.c]}`;
    const sel = grid.selectAll<SVGRectElement, Cell>("rect").data(cells, key as any).join(
      (en) => en.append("rect").attr("x", (d) => cx.get(d.c)!).attr("y", (d) => ry.get(d.r)!).style("opacity", 0),
      (up) => up, (ex) => ex.transition().duration(ms / 2).style("opacity", 0).remove());
    sel.attr("width", cw - 1.5).attr("height", rh - 1.5).attr("rx", 2)
      .style("fill", (d) => (V[d.r] === F[d.c] ? "none" : d.v ? ink(d.v) : "var(--grid)")).style("stroke", (d) => (V[d.r] === F[d.c] ? "var(--muted)" : "none")).attr("stroke-dasharray", "2 2");
    sel.transition().duration(ms).delay((d) => (ms ? (ry.get(d.r)! - T) * 0.8 : 0)).ease(d3.easeCubicInOut).attr("x", (d) => cx.get(d.c)!).attr("y", (d) => ry.get(d.r)!).style("opacity", (d) => (d.v ? op(d.v) : V[d.r] === F[d.c] ? 0.8 : 0.55));
    bind(ctx, sel, (d) => ({ label: `${V[d.r]} → ${F[d.c]}`, value: V[d.r] === F[d.c] ? "itself" : one(d.v), note: `${mode === "tele" ? "televote" : "jury"}, ${D.year}` }), (d) => Math.min(5, Math.floor((d.v / vmax) * 5)));
    sel.on("pointerenter.h", (_e, d) => { rl.style("opacity", (r) => (r === d.r ? 1 : 0.45)); cl.style("opacity", (c) => (c === d.c ? 1 : 0.45)); hl.attr("x", L - 2).attr("y", ry.get(d.r)! - 1).attr("width", F.length * cw + 2).attr("height", rh + 1).style("opacity", 0.6); })
      .on("pointerleave.h", () => { rl.style("opacity", 1); cl.style("opacity", 1); hl.style("opacity", 0); });
    const rl = rowLab.selectAll<SVGTextElement, number>("text").data(d3.range(V.length), (r: any) => V[r]).join((en) => en.append("text").attr("y", (r) => ry.get(r)! + rh - 3.5).style("opacity", 0), (up) => up, (ex) => ex.remove())
      .attr("class", "lab").attr("x", L - 6).attr("text-anchor", "end").style("font-size", "10px").text((r) => (V[r] === "Rest of the World" ? "Rest of world" : V[r]));
    rl.transition().duration(ms).delay((r) => (ms ? (ry.get(r)! - T) * 0.8 : 0)).attr("y", (r) => ry.get(r)! + rh - 3.5).style("opacity", 1);
    const cl = colLab.selectAll<SVGTextElement, number>("text").data(d3.range(F.length)).join("text").attr("class", "lab").style("font-size", "10px").attr("text-anchor", "start").style("font-weight", (c) => (c === d3.maxIndex(F, (_f, i) => received(i)) ? 700 : 400)).text((c) => F[c]);
    cl.transition().duration(ms).attr("transform", (c) => `translate(${cx.get(c)! + cw / 2 + 3},${T - 6}) rotate(-62)`);
    return sel;
  };
  let cellsSel = draw(0);

  // controls: which vote, and which order
  const bTele = ctx.button("Televote", () => { mode = "tele"; bTele.setAttribute("aria-pressed", "true"); bJury.setAttribute("aria-pressed", "false"); cellsSel = draw(dur(ctx, 700)); ctx.sound.whoosh(); }, true);
  const bJury = ctx.button("Jury", () => { mode = "jury"; bJury.setAttribute("aria-pressed", "true"); bTele.setAttribute("aria-pressed", "false"); cellsSel = draw(dur(ctx, 700)); ctx.sound.whoosh(); }, false);
  const ob: Record<string, HTMLButtonElement> = {};
  ([["cluster", "Order: neighbours"], ["points", "Order: points"], ["abc", "Order: A–Z"]] as const).forEach(([k, label]) => { ob[k] = ctx.button(label, () => { order = k; Object.entries(ob).forEach(([kk, b]) => b.setAttribute("aria-pressed", String(kk === k))); cellsSel = draw(dur(ctx, 900)); ctx.sound.whoosh(); }, k === order); });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 14).style("font-size", "11px").style("fill", "var(--muted)").text("From (rows) → to (columns)");
  const key = g.append("g").attr("transform", "translate(0,34)");
  const kv = vmax === 12 ? [1, 4, 8, 10, 12] : [...d3.ticks(0, vmax, 4).filter((t) => t > 0 && t < vmax).slice(-4), vmax], kw = Math.max(20, 4 + 5.6 * d3.max(kv, (v) => fp.short(v).length)!);
  kv.forEach((v, i) => { key.append("rect").attr("x", i * kw).attr("width", 16).attr("height", 11).attr("rx", 2).style("fill", ink(v)).style("opacity", op(v)); key.append("text").attr("class", "v").attr("x", i * kw + 8).attr("y", 24).attr("text-anchor", "middle").style("font-size", "9px").text(fp.short(v)); });

  // Play: each finalist in finishing order, with the countries that sent it points
  const place = D.totals.slice().sort((a, b) => b.total - a.total);
  ctx.play(place.length, (i) => { const c = F.indexOf(place[i].country);
    cellsSel.style("opacity", (d) => (d.c === c ? (d.v ? 1 : 0.5) : d.v ? op(d.v) * 0.25 : 0.2));
    ctx.detail({ label: `${i + 1}. ${place[i].country}`, value: ft(place[i].total), note: `jury ${ft.short(place[i].jury)} · televote ${ft.short(place[i].tele)}` }); ctx.sound.tick(); }, place.map((p) => p.country));

  ctx.onEnter(() => { cellsSel.style("opacity", 0).transition().duration(dur(ctx, 400)).delay((d) => d.r * 22 + d.c * 6).style("opacity", (d) => (d.v ? op(d.v) : 0.55)); });
};
export default render;
