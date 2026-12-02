import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Data = { total: number; sets: { name: string; size: number }[]; combos: { sets: string[]; count: number }[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data;
  // counts read in the total's unit ("planets" in the example), the sets are named generically
  const f = num(ctx, "total"), what = f.word || "items";
  // keep the six biggest methods; fold the rest into "Other methods"
  const keep = D.sets.slice(0, 6).map((s) => s.name), OTHER = "Other methods";
  const setNames = [...keep, OTHER];
  const merged = new Map<string, { sets: string[]; count: number }>();
  for (const c of D.combos) {
    const s = [...new Set(c.sets.map((x) => (keep.includes(x) ? x : OTHER)))].sort((a, b) => setNames.indexOf(a) - setNames.indexOf(b));
    if (!s.length) continue; // planets with no detection flag set
    const k = s.join("|"), m = merged.get(k) || { sets: s, count: 0 }; m.count += c.count; merged.set(k, m);
  }
  const combos = [...merged.values()].sort((a, b) => b.count - a.count).slice(0, 12);
  const sizes = setNames.map((n) => d3.sum([...merged.values()].filter((c) => c.sets.includes(n)), (c) => c.count));
  const multi0 = (c: { sets: string[] }) => c.sets.length > 1, nMulti0 = d3.sum([...merged.values()].filter(multi0), (c) => c.count);
  const info0 = (c: { sets: string[]; count: number }) => ({ label: c.sets.join(" + "), value: f(c.count), note: c.sets.length > 1 ? `in ${c.sets.length} sets at once` : "in this set alone" });
  if (ctx.width < 520) {
    // phones (docs/mobile.md): turned on its side. One row per mix: its dots under the set names, then a bar to the right
    const W = 340, cs = 22, cx = (k: number) => 8 + k * cs + cs / 2, top = 64 + 112, bx = 8 + setNames.length * cs + 10;
    const rh = fillRow(ctx, W, combos.length, top + 10, 26, 40), H = top + combos.length * rh + 10, g = ctx.svg(W, H), ry = (i: number) => top + i * rh + rh / 2;
    g.append("text").attr("class", "big").attr("x", 0).attr("y", 26).style("font-size", "28px").text(f.short(nMulti0));
    g.append("text").attr("x", 0).attr("y", 46).style("font-size", "11px").text(`${what} in`);
    g.append("text").attr("x", 0).attr("y", 60).style("font-size", "11px").style("fill", ctx.ink(0)).style("font-weight", 600).text("two or more sets");
    const hd = g.append("g").selectAll("text").data(setNames).join("text").attr("class", "lab").attr("transform", (_s, k) => `translate(${cx(k) + 4},${top - 8}) rotate(-90)`).style("font-size", "11px").text((s) => s);
    bind(ctx, hd, (s) => ({ label: s, value: f(sizes[setNames.indexOf(s)]), note: `of ${f(D.total)} in all` }), (s) => setNames.indexOf(s));
    g.append("text").attr("x", bx).attr("y", top - 8).style("font-size", "11px").text(`${what} in exactly this mix`);
    const x = d3.scaleLinear().domain([0, combos[0].count]).range([0, W - bx - 44]);
    g.append("g").selectAll("rect").data(combos).join("rect").attr("x", 2).attr("width", W - 4).attr("y", (_c, i) => ry(i) - rh / 2 + 1).attr("height", rh - 2).attr("rx", 4).style("fill", (_c, i) => (i % 2 ? "none" : "var(--hl)"));
    const row = g.append("g").selectAll("g").data(combos).join("g").attr("transform", (_c, i) => `translate(0,${ry(i)})`);
    row.append("line").attr("x1", (c) => cx(setNames.indexOf(c.sets[0]))).attr("x2", (c) => cx(setNames.indexOf(c.sets[c.sets.length - 1]))).style("stroke", ctx.ink(0)).attr("stroke-width", 3);
    row.each(function (c) { d3.select(this).selectAll("circle").data(setNames).join("circle").attr("cx", (_s, k) => cx(k)).attr("r", 6).style("fill", (s) => (c.sets.includes(s) ? (multi0(c) ? ctx.ink(0) : "var(--fg)") : "var(--grid)")); });
    const bar = row.append("rect").attr("x", bx).attr("y", -Math.min(9, rh * 0.32)).attr("height", Math.min(18, rh * 0.64)).attr("rx", 3).attr("width", (c) => x(c.count)).style("fill", (c) => (multi0(c) ? ctx.ink(0) : ctx.rest));
    row.append("text").attr("class", "v").attr("x", (c) => bx + x(c.count) + 4).attr("y", 4).style("font-size", "11px").text((c) => f.short(c.count));
    bind(ctx, row, info0, (c) => c.sets.length);
    ctx.play(combos.length, (i) => { row.style("opacity", (_c, j) => (j === i ? 1 : 0.2)); ctx.detail(info0(combos[i])); }, combos.map((c) => c.sets.join(" + ")));
    ctx.onEnter(() => { bar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_c, i) => i * 60).ease(d3.easeCubicOut).attr("width", (c) => x(c.count)); combos.forEach((_c, i) => d3.timeout(() => ctx.sound.tick(), dur(ctx, i * 60))); });
    return;
  }
  const W = 600, L = 196, T = 44, BH = 190, R = 22, H = T + BH + 14 + setNames.length * R + 16, g = ctx.svg(W, H);
  const cw = (W - L - 6) / combos.length, cx = (i: number) => L + i * cw + cw / 2;
  const y = d3.scaleLinear().domain([0, combos[0].count]).nice().range([T + BH, T]);
  const my = (k: number) => T + BH + 14 + k * R + R / 2;
  // intersection bars
  g.append("g").selectAll("line").data(y.ticks(4)).join("line").attr("x1", L).attr("x2", W - 6).attr("y1", (v) => y(v)).attr("y2", (v) => y(v)).style("stroke", "var(--grid)");
  g.append("g").selectAll("text").data(y.ticks(4)).join("text").attr("class", "v").attr("x", L - 6).attr("y", (v) => y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((v) => f.short(v));
  g.append("text").attr("x", L - 6).attr("y", T - 22).attr("text-anchor", "end").style("font-size", "11px").text(`${what} in exactly this mix ↑`);
  const multi = (c: { sets: string[] }) => c.sets.length > 1;
  const bar = g.append("g").selectAll("rect").data(combos).join("rect").attr("x", (_c, i) => cx(i) - cw * 0.34).attr("width", cw * 0.68).attr("y", (c) => y(c.count)).attr("height", (c) => y(0) - y(c.count)).attr("rx", 3)
    .style("fill", (c) => (multi(c) ? ctx.ink(0) : ctx.rest));
  const bl = g.append("g").selectAll("text").data(combos).join("text").attr("class", "v").attr("x", (_c, i) => cx(i)).attr("y", (c) => y(c.count) - 5).attr("text-anchor", "middle").style("font-size", "9.5px").text((c) => f.short(c.count));
  // the dot matrix: stripes, then dots, then the line joining each column's dots
  g.append("g").selectAll("rect").data(setNames).join("rect").attr("x", L).attr("width", W - 6 - L).attr("y", (_s, k) => my(k) - R / 2 + 1).attr("height", R - 2).attr("rx", 4).style("fill", (_s, k) => (k % 2 ? "none" : "var(--hl)"));
  const col = g.append("g").selectAll("g").data(combos).join("g");
  col.append("line").attr("x1", (_c, i) => cx(i)).attr("x2", (_c, i) => cx(i)).attr("y1", (c) => my(setNames.indexOf(c.sets[0]))).attr("y2", (c) => my(setNames.indexOf(c.sets[c.sets.length - 1]))).style("stroke", ctx.ink(0)).attr("stroke-width", 3);
  col.each(function (c, i) {
    d3.select(this).selectAll("circle").data(setNames).join("circle").attr("cx", cx(i)).attr("cy", (_s, k) => my(k)).attr("r", 6)
      .style("fill", (s) => (c.sets.includes(s) ? (multi(c) ? ctx.ink(0) : "var(--fg)") : "var(--grid)"));
  });
  // set sizes as bars to the left, growing leftwards from the names
  const sx = d3.scaleLinear().domain([0, d3.max(sizes)!]).range([0, 64]);
  const setRow = g.append("g").selectAll("g").data(setNames).join("g").attr("transform", (_s, k) => `translate(0,${my(k)})`);
  setRow.append("rect").attr("x", (_s, k) => 66 - sx(sizes[k])).attr("width", (_s, k) => sx(sizes[k])).attr("y", -6).attr("height", 12).attr("rx", 2).style("fill", ctx.ink(2)).style("opacity", 0.75);
  setRow.append("text").attr("class", "lab").attr("x", 74).attr("y", 4).style("font-size", "11.5px").text((s) => s);
  setRow.append("text").attr("class", "v").attr("x", 62 - 0).attr("y", 4).attr("text-anchor", "end").style("font-size", "9.5px").style("fill", "var(--fg)").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text((_s, k) => f.short(sizes[k]));
  g.append("text").attr("x", 66).attr("y", my(0) - R / 2 - 6).attr("text-anchor", "end").style("font-size", "10px").text("all in each set");
  // reading
  const info = (c: { sets: string[]; count: number }) => ({ label: c.sets.join(" + "), value: f(c.count), note: c.sets.length > 1 ? `in ${c.sets.length} sets at once` : "in this set alone" });
  bind(ctx, col, info, (c) => c.sets.length);
  bind(ctx, bar, info, (c) => c.sets.length);
  const light = (f: ((c: { sets: string[] }) => boolean) | null) => { col.style("opacity", (c) => (!f || f(c) ? 1 : 0.2)); bar.style("opacity", (c) => (!f || f(c) ? 1 : 0.2)); };
  col.on("pointerenter.l", (_e, c) => light((k) => k === c)).on("pointerleave.l", () => light(null));
  bar.on("pointerenter.l", (_e, c) => light((k) => k === c)).on("pointerleave.l", () => light(null));
  bind(ctx, setRow, (s) => ({ label: s, value: f(sizes[setNames.indexOf(s)]), note: `of ${f(D.total)} in all` }), (s) => setNames.indexOf(s));
  setRow.on("pointerenter.l", (_e, s) => light((c) => c.sets.includes(s))).on("pointerleave.l", () => light(null));
  const nMulti = d3.sum([...merged.values()].filter(multi), (c) => c.count);
  ctx.play(combos.length, (i) => { light((k) => k === combos[i]); ctx.detail(info(combos[i])); }, combos.map((c) => c.sets.join(" + ")));
  // headline number, top left
  g.append("text").attr("class", "big").attr("x", 0).attr("y", T + 20).style("font-size", "28px").text(f.short(nMulti));
  g.append("text").attr("x", 0).attr("y", T + 38).style("font-size", "11px").text(`${what} in`);
  g.append("text").attr("x", 0).attr("y", T + 52).style("font-size", "11px").style("fill", ctx.ink(0)).style("font-weight", 600).text("two or more sets");
  ctx.onEnter(() => {
    bar.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 700)).delay((_c, i) => i * 60).ease(d3.easeCubicOut).attr("y", (c) => y(c.count)).attr("height", (c) => y(0) - y(c.count));
    bl.style("opacity", 0).transition().delay((_c, i) => dur(ctx, 500) + i * 60).duration(dur(ctx, 300)).style("opacity", 1);
    col.style("opacity", 0).transition().delay((_c, i) => i * 60).duration(dur(ctx, 400)).style("opacity", 1);
    combos.forEach((_c, i) => d3.timeout(() => ctx.sound.tick(), dur(ctx, i * 60)));
  });
};
export default render;
