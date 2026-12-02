import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, fillH } from "../../../lib/kit";

type Row = { country: string; continent: string; usd: number };
type Data = { year: number; worldBn?: number; countries: Row[] };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  // amounts in the field's unit; "billion USD" and the like print as money ($1.47T)
  const f = num(ctx, "usd"), m = f.unit.match(/^(thousand|million|billion|trillion)\s+(\S+)$/i), mult = m ? { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }[m[1].toLowerCase() as "thousand"] : 1;
  const cur = m ? num(ctx, "(money)", { unit: m[2], format: "currency" }) : null, isMoney = !!cur && /^[$€£¥₹]/.test(cur.short(1)), money = (v: number) => (isMoney ? cur!.short(v * mult) : f(v));
  // groups in the data, biggest first, in ink order
  const CONT = d3.groups(countries, (r) => r.continent).map(([c, rs]) => ({ c, t: d3.sum(rs, (r) => r.usd) })).sort((a, b) => b.t - a.t).map((x) => x.c);
  const worldBn = (ctx.data as Data).worldBn ?? d3.sum(countries, (r) => r.usd);
  // phones (docs/mobile.md): a 340-wide, taller treemap that fills the height it is given; labels only in tiles they fit
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 560, 720) : 460, g = ctx.svg(W, H);
  const tree = { name: "All", children: CONT.map((c) => ({ name: c, children: countries.filter((r) => r.continent === c) })) };
  const root = d3.hierarchy<any>(tree).sum((d: any) => d.usd || 0).sort((a, b) => (b.value || 0) - (a.value || 0));
  d3.treemap<any>().size([W, H]).paddingOuter(3).paddingTop(20).paddingInner(2).round(true).tile(d3.treemapSquarify.ratio(1.1))(root);
  const groups = (root.children || []) as d3.HierarchyRectangularNode<any>[];
  const ci = (n: d3.HierarchyNode<any>) => CONT.indexOf(n.depth === 1 ? n.data.name : n.parent!.data.name);

  // continents: a bordered box with a header
  const grp = g.append("g").selectAll("g").data(groups).join("g");
  const box = grp.append("rect").attr("x", (n) => n.x0).attr("y", (n) => n.y0).attr("width", (n) => n.x1 - n.x0).attr("height", (n) => n.y1 - n.y0).attr("rx", 6)
    .style("fill", "none").style("stroke", (n) => (ci(n) < 6 ? ctx.ink(ci(n)) : ctx.rest)).attr("stroke-width", 2);
  grp.append("text").attr("class", "lab").attr("x", (n) => n.x0 + 6).attr("y", (n) => n.y0 + 14).style("font-weight", 700)
    .text((n) => { const w = n.x1 - n.x0, s = `${n.data.name} · ${money(n.value!)} · ${Math.round((n.value! / worldBn) * 100)}%`; return w > s.length * 6.4 ? s : clip(n.data.name, Math.floor(w / 7)); });
  // countries inside
  const leaf = g.append("g").selectAll("g").data(root.leaves() as d3.HierarchyRectangularNode<any>[]).join("g").attr("transform", (n) => `translate(${n.x0},${n.y0})`);
  const tile = leaf.append("rect").attr("width", (n) => n.x1 - n.x0).attr("height", (n) => n.y1 - n.y0).attr("rx", 2).style("fill", (n) => (ci(n) < 6 ? ctx.ink(ci(n)) : ctx.rest))
    .style("fill-opacity", (n) => (/smaller|other|rest of/i.test(n.data.country) ? 0.45 : 0.95));
  leaf.each(function (n) {
    const w = n.x1 - n.x0, h = n.y1 - n.y0, t = d3.select(this), col = onInk(ctx, Math.min(5, ci(n)));
    if (w < (narrow ? 36 : 30) || h < (narrow ? 18 : 16)) return;
    const fs = w > 110 && h > 50 ? 13 : narrow ? 11 : 10;
    if (narrow && n.data.country.length > Math.floor((w - 8) / (fs * 0.62))) return; // phones: whole names only; tap the rest
    t.append("text").attr("class", "lab").attr("x", 5).attr("y", fs + 3).style("font-size", `${fs}px`).style("font-weight", 600).style("fill", col).style("pointer-events", "none").text(clip(n.data.country, Math.floor((w - 8) / (fs * 0.6))));
    const vt = isMoney ? money(n.data.usd) : f.short(n.data.usd);
    if (h > 34 && w > 10 + vt.length * (fs - 1) * 0.62) t.append("text").attr("class", "v").attr("x", 5).attr("y", fs + 17).style("font-size", `${fs - 1}px`).style("fill", col).style("pointer-events", "none").text(vt);
  });
  const info = (n: d3.HierarchyRectangularNode<any>) => ({ label: n.data.country, value: money(n.data.usd), note: `${((n.data.usd / worldBn) * 100).toFixed(1)}% of the total · ${((n.data.usd / n.parent!.value!) * 100).toFixed(0)}% of ${n.parent!.data.name}, ${year}` });
  bind(ctx, leaf, info, (n) => Math.min(5, ci(n)));
  const focus = (c: number | null) => { leaf.style("opacity", (n) => (c == null || ci(n) === c ? 1 : 0.2)); grp.style("opacity", (n) => (c == null || ci(n) === c ? 1 : 0.35)); };
  leaf.on("pointerenter.f", (_e, n) => focus(ci(n))).on("pointerleave.f", () => focus(null));
  ctx.play(groups.length, (i) => { const n = groups[i]; focus(ci(n)); ctx.detail({ label: n.data.name, value: money(n.value!), note: `${((n.value! / worldBn) * 100).toFixed(1)}% of the total, ${year}` }); }, groups.map((n) => n.data.name));

  ctx.onEnter(() => {
    // continent boxes draw first, then their countries pour in, biggest first
    box.style("opacity", 0).transition().duration(dur(ctx, 400)).delay((_n, i) => i * 120).style("opacity", 1).on("start", () => ctx.sound.tick());
    tile.attr("transform", "scale(1,0)").transition().duration(dur(ctx, 500)).delay((n) => 300 + groups.findIndex((q) => q === n.parent) * 120 + (n.parent!.children!.indexOf(n) * 30)).ease(d3.easeCubicOut).attr("transform", "scale(1,1)");
    leaf.selectAll("text").style("opacity", 0).transition().delay(dur(ctx, 1300)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
