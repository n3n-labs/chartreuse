import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-50m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, fillRow, hint, num } from "../../../lib/kit";

type Storm = { id: string; name: string; pts: [number, number, number, string][] }; // lon, lat, a value (the example: wind in knots), yyyymmdd
const day = (s: string) => (/^\d{8}$/.test(String(s)) ? new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : String(s ?? ""));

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
  // the value's unit, after the coordinates' degrees ("° and knots" → "knots"); knots also read in km/h
  const vu = num(ctx, "pts").unit.replace(/^°\s*(and\s*)?/, "").trim(), knots = /^(knots?|kts?|kn)$/i.test(vu);
  const val = (v: number) => `${(Math.abs(v) >= 10 ? Math.round(v) : +v.toFixed(1)).toLocaleString("en-GB")}${vu ? ` ${vu}` : ""}`, show = (v: number) => (knots ? `${Math.round(v * 1.852)} km/h` : val(v));
  const raw = (ctx.data as Storm[]).map((s) => ({ ...s, peak: s.pts.reduce((a, b) => (b[2] > a[2] ? b : a)) }));
  // levels of peak value: hints.breaks ([{ min, name }], the example: Saffir–Simpson), else the peaks' thirds
  const brk = hint<{ min: number; name: string }[]>(ctx, "breaks"), pv = raw.map((s) => s.peak[2]).sort(d3.ascending);
  const LV = Array.isArray(brk) && brk.length ? brk.slice().sort((a, b) => a.min - b.min) : (() => { const q1 = d3.quantile(pv, 1 / 3)!, q2 = d3.quantile(pv, 2 / 3)!;
    return [{ min: -Infinity, name: `under ${val(q1)}` }, { min: q1, name: `${val(q1).split(" ")[0]} to ${val(q2)}` }, { min: q2, name: `${val(q2)} or more` }]; })();
  const top = LV.length - 1, lv = (v: number) => Math.max(0, d3.max(LV, (l, i) => (v >= l.min ? i : -1))!), CAT = LV.map((l) => l.name);
  const storms = raw.map((s) => ({ ...s, c: lv(s.peak[2]) })), sw = (c: number) => (c * 5) / Math.max(1, top);
  // words for the data (meta.hints): one name for the middle levels, the label before a path's name ("lowest; others"), the phone list's heading
  const mid = hint<string>(ctx, "midName") || (top - 1 > 1 ? `${CAT[1]} to ${CAT[top - 1]}` : CAT[1]), pre = (hint<string>(ctx, "prefixes") || "").split(";").map((w) => w.trim());
  // phones (docs/mobile.md): the map full width, the key as rows, then the storms ranked by peak wind as a list
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? 230 : 370, NL = 8, LT = H + 108, RH = narrow ? fillRow(ctx, W, NL, LT + 6, 34, 56) : 0;
  const g = ctx.svg(W, narrow ? LT + NL * RH + 6 : H + 30);
  const all = storms.flatMap((s) => s.pts.map((p) => [p[0], p[1]]));
  const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: all } as any), path = d3.geoPath(proj);
  g.append("rect").attr("width", W).attr("height", H).attr("rx", 8).style("fill", "var(--hl)");
  const clipId = `rl-${Math.random().toString(36).slice(2, 8)}`;
  g.append("clipPath").attr("id", clipId).append("rect").attr("width", W).attr("height", H).attr("rx", 8);
  const map = g.append("g").attr("clip-path", `url(#${clipId})`);
  map.append("path").attr("d", path(feature(world as any, (world as any).objects.land) as any)!).style("fill", ctx.rest).style("opacity", 0.55);
  // stronger paths in stronger ink: the top level in ink 3, the middle levels in ink 1, the lowest in ink 2
  const col = (c: number) => (c === top ? ctx.ink(3) : c >= 1 ? ctx.ink(1) : ctx.ink(2));
  const line = d3.line<[number, number, number, string]>().x((p) => proj([p[0], p[1]])![0]).y((p) => proj([p[0], p[1]])![1]).curve(d3.curveCatmullRom.alpha(0.5));
  const order = storms.slice().sort((a, b) => String(a.pts[0][3] ?? "").localeCompare(String(b.pts[0][3] ?? "")));
  const tracks = map.append("g").selectAll("path").data(order).join("path").attr("d", (s) => line(s.pts)).style("fill", "none").style("stroke", (s) => col(s.c))
    .attr("stroke-width", (s) => (narrow ? 1.6 + sw(s.c) * 0.5 : 1.4 + sw(s.c) * 0.55)).attr("stroke-linecap", "round").style("opacity", 0.9);
  const hit = map.append("g").selectAll("path").data(order).join("path").attr("d", (s) => line(s.pts)).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 12);
  const info = (s: (typeof storms)[number]) => ({ label: `${pre[Math.min(s.c, 1)] || pre[0] ? `${pre[Math.min(s.c, 1)] || pre[0]} ` : ""}${s.name}`, value: `peak ${val(s.peak[2])}, ${CAT[s.c]}`, note: `${day(s.pts[0][3])} to ${day(s.pts[s.pts.length - 1][3])}; peak on ${day(s.peak[3])}` });
  bind(ctx, hit, info, (s) => s.c);
  hit.on("pointerenter.f", (_e, s) => tracks.style("opacity", (t) => (t === s ? 1 : 0.2))).on("pointerleave.f", () => tracks.style("opacity", 0.9));
  // the paths that reached the top level (the strongest 6 at most), marked and named at their peak
  const five = storms.filter((s) => s.c === top), marked = five.slice().sort((a, b) => b.peak[2] - a.peak[2] || String(a.pts[0][3]).localeCompare(String(b.pts[0][3]))).slice(0, 6);
  const pk = map.append("g").style("pointer-events", "none").selectAll("g").data(marked).join("g").attr("transform", (s) => `translate(${proj([s.peak[0], s.peak[1]])})`);
  pk.append("circle").attr("r", 5).style("fill", "var(--surface)").style("stroke", ctx.ink(3)).attr("stroke-width", 2);
  // each name takes the first spot (right above, right below, left, …) that stays in the frame and clears the other names and rings
  const name = (s: (typeof storms)[number]) => (narrow ? s.name : `${s.name}, ${show(s.peak[2])}`), boxes: number[][] = [];
  const rings = marked.map((s) => proj([s.peak[0], s.peak[1]])!), hits = (b: number[], q: number[]) => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3];
  const spot = new Map(marked.map((s, i) => { const [px, py] = rings[i], w = name(s).length * 6.3;
    const opts: [number, number, string][] = [[9, -7, "start"], [9, 14, "start"], [-9, 4, "end"], [-9, -9, "end"], [-9, 16, "end"], [9, 4, "start"]];
    const box = (o: [number, number, string]) => [px + (o[2] === "end" ? o[0] - w : o[0]), py + o[1] - 10, px + (o[2] === "end" ? o[0] : o[0] + w), py + o[1] + 2];
    const ok = (o: [number, number, string]) => { const b = box(o); return b[0] >= 2 && b[2] <= W - 2 && b[1] >= 2 && b[3] <= H - 2 && !boxes.some((q) => hits(b, q)) && !rings.some(([rx, ry], j) => j !== i && hits(b, [rx - 6, ry - 6, rx + 6, ry + 6])); };
    const o = opts.find(ok) ?? opts[0]; boxes.push(box(o)); return [s, o] as const; }));
  pk.append("text").attr("class", "lab").attr("x", (s) => spot.get(s)![0]).attr("y", (s) => spot.get(s)![1]).attr("text-anchor", (s) => spot.get(s)![2]).style("font-size", "11px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3)
    .text(name);
  // key
  const keys = ([[`${CAT[top]} (${five.length})`, top], ...(top > 1 ? [[`${mid} (${storms.filter((s) => s.c >= 1 && s.c < top).length})`, 1]] : []), [`${CAT[0]} (${storms.filter((s) => !s.c).length})`, 0]] as [string, number][]);
  const kx = keys.map((_k, i) => d3.sum(keys.slice(0, i), (k) => Math.max(150, k[0].length * 6.2 + 40)));
  const key = g.append("g").attr("transform", `translate(6,${H + 20})`).selectAll("g").data(keys)
    .join("g").attr("transform", (_k, i) => (narrow ? `translate(0,${i * 22})` : `translate(${kx[i]},0)`));
  key.append("line").attr("x2", 22).attr("y1", -4).attr("y2", -4).style("stroke", (k) => col(k[1])).attr("stroke-width", (k) => 1.4 + sw(k[1]) * 0.55).attr("stroke-linecap", "round");
  key.append("text").attr("class", "lab").attr("x", 28).style("font-size", "11px").text((k) => k[0]);
  if (narrow) phoneList(ctx, g, storms.slice().sort((a, b) => b.peak[2] - a.peak[2]).slice(0, NL), { y: LT, W, RH, head: hint<string>(ctx, "rankHead") || "Highest peak first", name: (s) => `${s.name}, ${CAT[s.c]}`, v: (s) => s.peak[2], text: (s) => show(s.peak[2]), fill: (s) => col(s.c), info });
  const drawOn = (sel: d3.Selection<any, any, any, any>, stagger: number) => sel.each(function (this: SVGPathElement, _s: any, i: number) { const p = this, L = p.getTotalLength();
    d3.select(p).attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * stagger).duration(dur(ctx, 1100)).ease(d3.easeSinInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
  ctx.play(order.length, (i) => { tracks.style("opacity", (_t, j) => (j < i ? 0.25 : j === i ? 1 : 0)); drawOn(tracks.filter((_t, j) => j === i), 0); ctx.detail(info(order[i])); if (order[i].c === top) ctx.sound.chime(); }, order.map((s) => s.name));
  ctx.onEnter(() => {
    // the paths replay: each is drawn in the order it began
    drawOn(tracks, dur(ctx, 160));
    pk.style("opacity", 0).transition().delay(dur(ctx, 2600)).duration(dur(ctx, 400)).style("opacity", 1);
    ctx.sound.whoosh();
  });
};
export default render;
