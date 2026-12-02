import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type C = { country: string; total: number; perPerson: number };

const render: ChartRender = (ctx) => {
  const { year, world, countries } = ctx.data as { year: number; world: { total: number; perPerson: number }; countries: C[] };
  const d = countries.slice();
  // rows to colour (four named emitters in the example) come from meta.hints; without it, the four largest totals
  const KEY = hint<string[]>(ctx, "highlight") ?? d.slice().sort((a, b) => b.total - a.total).slice(0, 4).map((c) => c.country);
  const ft = num(ctx, "total"), fp = num(ctx, "perPerson"), unitOf = (f: typeof ft) => (f.word ? `, ${f.word}` : "");
  // phones (docs/mobile.md): each name above its bar so bars get the full width; rows fill the height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, T = 44, RH = narrow ? fillRow(ctx, W, d.length, T + 12, 38, 70) : 30, L = narrow ? 2 : 120, R = narrow ? 56 : 70, H = T + d.length * RH + 12, g = ctx.svg(W, H);
  const NH = narrow ? 17 : 0, by = narrow ? NH + 1 : 5, bh = narrow ? RH - NH - 6 : RH - 10, vy = narrow ? by + bh / 2 + 4 : RH / 2 + 4;
  const x = d3.scaleLinear().range([L, W - R]);
  const colour = (c: C) => (KEY.includes(c.country) ? ctx.ink(KEY.indexOf(c.country)) : ctx.rest);
  const head = g.append("text").attr("class", "lab").attr("x", L).attr("y", 18).style("font-size", "13px").style("font-weight", 600).style("fill", "var(--fg)");
  const ref = g.append("g"); const refL = ref.append("line").attr("y1", T - 8).attr("y2", H - 8).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  const refT = ref.append("text").attr("class", "v").attr("y", T - 12).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)");
  const row = g.selectAll("g.r").data(d, (c: any) => c.country).join("g").attr("class", "r");
  row.append("text").attr("class", "lab").attr("x", narrow ? L : L - 8).attr("y", narrow ? 13 : RH / 2 + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px").style("font-weight", (c) => (KEY.includes(c.country) ? 700 : 400)).text((c) => c.country);
  const bar = row.append("rect").attr("x", L).attr("y", by).attr("height", bh).attr("rx", 4).style("fill", colour);
  const val = row.append("text").attr("class", "v").attr("y", vy).style("font-size", "11px");
  bind(ctx, row, (c) => ({ label: c.country, value: ft(c.total), note: `${fp(c.perPerson)} per person` }), (c) => d.indexOf(c));
  let mode: "total" | "per" = "total";
  const set = (m: typeof mode, t: number) => {
    mode = m; bT.setAttribute("aria-pressed", String(m === "total")); bP.setAttribute("aria-pressed", String(m === "per"));
    const v = (c: C) => (m === "total" ? c.total : c.perPerson), wv = m === "total" ? null : world.perPerson;
    const order = d.slice().sort((a, b) => v(b) - v(a));
    x.domain([0, d3.max(d, v)! * 1.02]);
    row.transition().duration(t).ease(d3.easeCubicInOut).attr("transform", (c) => `translate(0,${T + order.indexOf(c) * RH})`);
    bar.transition().duration(t).ease(d3.easeCubicInOut).attr("width", (c) => x(v(c)) - L);
    val.transition().duration(t).ease(d3.easeCubicInOut).attr("x", (c) => x(v(c)) + 6).text((c) => (m === "total" ? ft.short(v(c)) : fp.short(v(c))));
    head.text(m === "total" ? `Total, ${year}${unitOf(ft)}` : `Per person, ${year}${unitOf(fp)}`);
    ref.transition().duration(t).style("opacity", wv == null ? 0 : 1); if (wv != null) { refL.transition().duration(t).attr("x1", x(wv)).attr("x2", x(wv)); refT.transition().duration(t).attr("x", x(wv)).text(`world ${fp.short(wv)}`); }
    const top = order[0]; ctx.detail({ label: m === "total" ? "Largest total" : "Most per person", value: top.country, note: m === "total" ? `${ft(top.total)}, ${Math.round((top.total / world.total) * 100)} of every 100 worldwide` : `${fp(top.perPerson)} each, ${(top.perPerson / world.perPerson).toFixed(1)}× the world average` });
  };
  const bT = ctx.button("Total", () => { if (mode !== "total") { ctx.sound.whoosh(); set("total", dur(ctx, 900)); } }, true);
  const bP = ctx.button("Per person", () => { if (mode !== "per") { ctx.sound.whoosh(); set("per", dur(ctx, 900)); } }, false);
  set("total", 0); ctx.detail(null);
  ctx.onEnter(() => bar.attr("width", 0).transition().duration(dur(ctx, 700)).delay((_c, i) => i * 50).attr("width", (c) => x(c.total) - L));
};
export default render;
