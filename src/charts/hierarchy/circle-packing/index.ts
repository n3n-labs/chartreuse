import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, clip, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { country: string; continent: string; people: number };
type Data = { year: number; countries: Row[] };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const { year, countries } = ctx.data as Data;
  // phones (docs/mobile.md): a 340-wide pack that fills the height it is given; names only in circles big enough for 11 px text
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, ts = narrow ? Math.max(1, W / ctx.width) : 1, // how much the core's 11 px text floor (src/lib/textfit.ts) grows text on phones
    tf = (fs: number) => Math.max(fs, narrow ? 11 * ts : 0), H = narrow ? fillH(ctx, W, 360, 520) : 560, g = ctx.svg(W, H), f = num(ctx, "people"), noun = hint<string>(ctx, "noun") ?? "items";
  // groups in the data, biggest first, in ink order (past six they share the rest colour)
  const CONT = d3.groups(countries, (r) => r.continent).map(([c, rs]) => ({ c, t: d3.sum(rs, (r) => r.people) })).sort((a, b) => b.t - a.t).map((x) => x.c);
  const ink = (i: number) => (i >= 0 && i < 6 ? ctx.ink(i) : ctx.rest);
  const tree = { name: "All", children: CONT.map((c) => ({ name: c, children: countries.filter((r) => r.continent === c) })) };
  const root = d3.pack<any>().size([W, H - 8]).padding((n) => (n.depth === 0 ? 18 : 1.5))(d3.hierarchy<any>(tree).sum((d: any) => d.people || 0).sort((a, b) => (b.value || 0) - (a.value || 0)));
  const total = root.value!;
  const conts = (root.children || []) as d3.HierarchyCircularNode<any>[];
  const ci = (n: d3.HierarchyCircularNode<any>) => CONT.indexOf(n.depth === 1 ? n.data.name : n.parent!.data.name);

  // continents: a tinted ring, named just above its top
  const cg = g.append("g").selectAll("g").data(conts).join("g");
  const ringC = cg.append("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => n.r).style("fill", (n) => ink(ci(n))).style("fill-opacity", 0.1).style("stroke", (n) => ink(ci(n))).attr("stroke-width", 1.5);
  // each continent's name goes just outside its ring, on the first side where it touches no other circle
  const allC = root.descendants().slice(1) as d3.HierarchyCircularNode<any>[];
  const placed: [number, number, number, number][] = []; // phones: names already placed (x0, y0, x1, y1), so two never meet
  const spot = (n: d3.HierarchyCircularNode<any>) => {
    const w = n.data.name.length * (narrow ? 8 : 7.4) * Math.max(1, tf(12) / 12), h = 14 * Math.max(1, tf(12) / 12);
    const tries: [number, number][] = [[n.x, n.y - n.r - 5], [n.x, n.y + n.r + 15], [n.x + n.r + 6 + w / 2, n.y + 4], [n.x - n.r - 6 - w / 2, n.y + 4],
      // phones: the bigger text needs more room, so also try sliding along the top and bottom
      ...(narrow ? ([[n.x + w * 0.3, n.y - n.r - 3], [n.x - w * 0.3, n.y - n.r - 3], [n.x + w * 0.3, n.y + n.r + 13], [n.x - w * 0.3, n.y + n.r + 13]] as [number, number][]) : [])];
    const free = ([x, y]: [number, number]) => x - w / 2 >= 0 && x + w / 2 <= W && y - h >= 0 && y <= H && allC.every((c) => c === n || n.children!.includes(c) ||
      Math.hypot(Math.max(x - w / 2, Math.min(c.x, x + w / 2)) - c.x, Math.max(y - h + 2, Math.min(c.y, y + 2)) - c.y) >= c.r) &&
      (!narrow || placed.every(([a, b, c, d]) => x + w / 2 <= a || x - w / 2 >= c || y + 2 <= b || y - h >= d));
    const at = tries.find(free) || tries[0];
    if (narrow) placed.push([at[0] - w / 2, at[1] - h, at[0] + w / 2, at[1] + 2]);
    return at;
  };
  cg.append("text").attr("class", "lab").each(function (n) { const [x, y] = spot(n); d3.select(this).attr("x", x).attr("y", y); }).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "12px")
    .style("fill", (n) => ink(ci(n))).text((n) => n.data.name);

  // countries
  const leaves = root.leaves() as d3.HierarchyCircularNode<any>[];
  const node = g.append("g").selectAll("g").data(leaves).join("g").attr("transform", (n) => `translate(${n.x},${n.y})`);
  const dot = node.append("circle").attr("r", (n) => n.r).style("fill", (n) => ink(ci(n))).style("fill-opacity", 0.9);
  node.filter((n) => n.r > (narrow ? 19 : 17)).each(function (n) {
    const t = d3.select(this), col = onInk(ctx, Math.min(5, ci(n))), fs = Math.min(15, Math.max(narrow ? 11 : 9, n.r / 3.4));
    // phones: whole names only, at the size they will show (tf); tap the rest
    const efs = tf(fs), evs = tf(fs * 0.8);
    if (narrow && (n.data.country.length * efs * 0.6 > n.r * 2 - 6 || efs * 1.2 > n.r * 2 - 4)) return;
    // phones: the value line only when it and the name both fit inside the circle at their shown sizes
    const val = narrow ? f.short(n.data.people).length * evs * 0.62 <= 2 * Math.sqrt(Math.max(0, n.r * n.r - (evs * 1.3) ** 2)) - 4 && efs + evs * 1.2 < n.r * 1.5 : n.r > 28;
    if (narrow) {
      t.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", val ? -efs * 0.1 : efs * 0.35).style("font-size", `${fs}px`).style("font-weight", 600).style("fill", col).style("pointer-events", "none").text(n.data.country);
      if (val) t.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", efs * 0.1 + evs * 1.05).style("font-size", `${fs * 0.8}px`).style("fill", col).style("pointer-events", "none").text(f.short(n.data.people));
      return;
    }
    t.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", n.r > 28 ? -1 : fs / 3).style("font-size", `${fs}px`).style("font-weight", 600).style("fill", col).style("pointer-events", "none").text(clip(n.data.country, Math.floor((n.r * 2 - 4) / (fs * 0.58))));
    if (n.r > (narrow ? 32 : 28)) t.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", fs).style("font-size", `${fs * 0.8}px`).style("fill", col).style("pointer-events", "none").text(f.short(n.data.people));
  });
  const info = (n: d3.HierarchyCircularNode<any>) => ({ label: n.data.country, value: f(n.data.people), note: `${((n.data.people / total) * 100).toFixed(1)}% of the total · ${((n.data.people / n.parent!.value!) * 100).toFixed(0)}% of ${n.parent!.data.name}, ${year}` });
  bind(ctx, node, info, (n) => Math.min(5, ci(n)));
  const cinfo = (n: d3.HierarchyCircularNode<any>) => ({ label: n.data.name, value: f(n.value!), note: `${((n.value! / total) * 100).toFixed(1)}% of the total, ${n.children?.length ?? 0} ${noun}, ${year}` });
  bind(ctx, ringC, cinfo, (n) => Math.min(5, ci(n)));
  const focus = (c: number | null) => { node.style("opacity", (n) => (c == null || ci(n) === c ? 1 : 0.2)); cg.style("opacity", (n) => (c == null || ci(n) === c ? 1 : 0.3)); };
  node.on("pointerenter.f", (_e, n) => focus(ci(n))).on("pointerleave.f", () => focus(null));
  ringC.on("pointerenter.f", (_e, n) => focus(ci(n))).on("pointerleave.f", () => focus(null)); // the space inside a group's ring keeps that group in focus (no blink between its circles)

  ctx.onEnter(() => {
    // continents open like bubbles, then their countries pop in, biggest first
    ringC.attr("r", 0).transition().duration(dur(ctx, 600)).delay((_n, i) => i * 140).ease(d3.easeBackOut.overshoot(1.2)).attr("r", (n) => n.r).on("start", (n) => ctx.sound.pop(Math.min(5, ci(n))));
    dot.attr("r", 0).transition().duration(dur(ctx, 450)).delay((n) => 400 + conts.indexOf(n.parent as any) * 140 + n.parent!.children!.indexOf(n) * 6).ease(d3.easeBackOut.overshoot(1.6)).attr("r", (n) => n.r);
    node.selectAll("text").style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 300)).style("opacity", 1);
  });
};
export default render;
