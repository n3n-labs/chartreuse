import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, hint } from "../../../lib/kit";

type Row = Record<string, number> & { country: string; year: number };
type K = string;
const MAX = 8; // the most spokes; past it the rest are left out and the chart says so
// a key as a name: windSolar → "Wind solar"
const pretty = (k: string) => { const s = k.replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

const render: ChartRender = (ctx) => {
  // the reference row (hints.reference, "World" in the example) is drawn dashed when the data has it, else left out
  const refName = hint<string>(ctx, "reference"), all = ctx.data as Row[], world = refName == null ? undefined : all.find((r) => r.country === refName), d = all.filter((r) => r !== world);
  // one spoke per number key in the rows but the item's own fields (country, year): the meta's first, in its order, then the rest
  // as they come; named from hints.names, else the key
  const own = new Set(ctx.meta.fields.filter((fl) => !fl.series).map((fl) => fl.name)), seen: string[] = [];
  for (const r of all) for (const k of Object.keys(r)) if (!own.has(k) && !seen.includes(k) && typeof r[k] === "number") seen.push(k);
  const order = ctx.meta.fields.map((fl) => fl.name), keys = [...order.filter((k) => seen.includes(k)), ...seen.filter((k) => !order.includes(k))];
  const names = hint<Record<string, string>>(ctx, "names") ?? {}, left = Math.max(0, keys.length - MAX);
  const AX: { k: K; name: string }[] = keys.slice(0, MAX).map((k) => ({ k, name: names[k] ?? pretty(k) }));
  // the spokes share one unit: a field the meta describes, else the meta's first series field's
  const s0 = ctx.meta.fields.find((fl) => fl.series), f = num(ctx, AX[0]?.k ?? "value", s0 && { unit: s0.unit, format: s0.format }), vals = all.flatMap((row) => AX.map((a) => row[a.k]));
  // phones (docs/mobile.md): 340 wide, the web on top and the country list under it in two columns
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, R = narrow ? 104 : 168, cx = narrow ? 170 : 230, cy = narrow ? R + 34 : 222;
  const LY = cy + R + 34, H = narrow ? LY + 26 + Math.ceil(d.length / 2) * 44 + 24 : Math.max(440, 60 + 26 + (d.length + (world ? 1 : 0)) * 46 + 8), g = ctx.svg(W, H);
  // square-root radius, so small values are visible and the biggest still fits (0–100 for shares)
  const max = domainFor(ctx, vals, AX[0]?.k ?? "value", { whole: true })[1];
  const r = d3.scaleSqrt().domain([0, max]).range([0, R]);
  const ang = (i: number) => (i / AX.length) * Math.PI * 2 - Math.PI / 2;
  const pt = (i: number, v: number): [number, number] => [cx + Math.cos(ang(i)) * r(v), cy + Math.sin(ang(i)) * r(v)];
  const shape = (row: Row) => d3.line().curve(d3.curveLinearClosed)(AX.map((a, i) => pt(i, row[a.k])))!;
  // web
  [0.05, 0.25, 0.5, 1].map((p) => p * max).forEach((v) => {
    g.append("path").attr("d", d3.line().curve(d3.curveLinearClosed)(AX.map((_a, i) => pt(i, v)))!).style("fill", "none").style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", cx + 4).attr("y", cy - r(v) - 3).style("font-size", "9px").style("display", narrow && v < max * 0.2 ? "none" : "inline").style("fill", "var(--muted)").text(f.short(v));
  });
  AX.forEach((a, i) => {
    const [x2, y2] = pt(i, max), [lx, ly] = [cx + Math.cos(ang(i)) * (R + 16), cy + Math.sin(ang(i)) * (R + 16)];
    g.append("line").attr("x1", cx).attr("y1", cy).attr("x2", x2).attr("y2", y2).style("stroke", "var(--grid)");
    g.append("text").attr("class", "lab").attr("x", lx).attr("y", ly + 4).attr("text-anchor", Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end").style("font-size", "12px").style("font-weight", 600).text(a.name);
  });
  // the world, dashed, as the yardstick
  if (world) g.append("path").attr("d", shape(world)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-dasharray", "4 4").attr("stroke-width", 1.2).style("opacity", 0.7);
  const ink = (i: number) => (i < 6 ? ctx.ink(i) : ctx.rest); // six colours; any more items share the resting grey
  const polys = g.append("g").selectAll("path").data(d).join("path").attr("d", shape)
    .style("fill", (_r, i) => ink(i)).style("fill-opacity", 0.1).style("stroke", (_r, i) => ink(i)).attr("stroke-width", 2).attr("stroke-linejoin", "round");
  // vertices you can hover, per country
  const verts = g.append("g").selectAll("g").data(d).join("g");
  verts.each(function (row, ci) {
    const v = d3.select(this).selectAll("circle").data(AX).join("circle").attr("cx", (_a, i) => pt(i, row[AX[i].k])[0]).attr("cy", (_a, i) => pt(i, row[AX[i].k])[1]).attr("r", narrow ? 5 : 3.5).style("fill", ink(ci));
    bind(ctx, v, (a) => ({ label: `${row.country}: ${a.name.toLowerCase()}`, value: f(row[a.k]), note: world ? `${refName} ${f.short(world[a.k])}` : undefined }), () => ci);
  });
  // the side list: one row per country with its biggest source, doubling as the focus control
  const top = (row: Row) => AX.reduce((m, a) => (row[a.k] > row[m.k] ? a : m), AX[0]);
  const side = g.append("g").attr("transform", narrow ? `translate(8,${LY})` : `translate(${W - 150},${60})`);
  side.append("text").style("font-size", "11px").text(`Largest of each${d[0]?.year ? `, ${d[0].year}` : ""}`);
  const item = side.selectAll("g").data(d).join("g").attr("transform", (_r, i) => (narrow ? `translate(${(i % 2) * 166},${26 + Math.floor(i / 2) * 44})` : `translate(0,${26 + i * 46})`)).style("cursor", "pointer");
  item.append("rect").attr("x", -8).attr("y", -16).attr("width", 156).attr("height", 40).attr("rx", 8).style("fill", "var(--hl)").style("opacity", 0);
  item.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_r, i) => ink(i));
  item.append("text").attr("class", "lab").attr("x", 12).style("font-size", "13px").style("font-weight", 700).text((row) => row.country);
  item.append("text").attr("class", "v").attr("x", 12).attr("y", 15).style("font-size", "10.5px").text((row) => `${top(row).name.toLowerCase()} ${f.short(row[top(row).k])}`);
  const wl = side.append("g").style("display", world ? "inline" : "none").attr("transform", `translate(0,${narrow ? 26 + Math.ceil(d.length / 2) * 44 : 26 + d.length * 46})`);
  wl.append("line").attr("x1", -4).attr("x2", 12).attr("y1", -4).attr("y2", -4).style("stroke", "var(--fg)").attr("stroke-dasharray", "4 3");
  wl.append("text").attr("class", "lab").attr("x", 18).style("font-size", "12px").text(world ? `${refName}, for scale` : "");
  if (left > 0) g.append("text").attr("x", 8).attr("y", H - 6).style("font-size", "10px").style("fill", "var(--muted)").text(`the first ${AX.length} of ${keys.length} measures`);
  let pinned: number | null = null;
  const focus = (i: number | null) => {
    polys.style("fill-opacity", (_r, j) => (i == null ? 0.1 : j === i ? 0.32 : 0.02)).style("stroke-opacity", (_r, j) => (i == null || j === i ? 1 : 0.15)).attr("stroke-width", (_r, j) => (j === i ? 3 : 2));
    verts.style("opacity", (_r, j) => (i == null || j === i ? 1 : 0.1)).style("pointer-events", (_r, j) => (i == null || j === i ? "all" : "none"));
    item.select("rect").style("opacity", (_r, j) => (j === i ? 1 : 0));
    if (i != null) polys.filter((_r, j) => j === i).raise();
  };
  item.on("pointerenter", (_e, row) => { focus(d.indexOf(row)); ctx.sound.pop(d.indexOf(row)); })
    .on("pointerleave", () => focus(pinned))
    .on("click", (_e, row) => { const i = d.indexOf(row); pinned = pinned === i ? null : i; focus(pinned); ctx.sound.chime(); ctx.detail({ label: row.country, value: `${top(row).name} ${f.short(row[top(row).k])}`, note: AX.map((a) => `${a.name} ${f.short(row[a.k])}`).join(" · ") }); });
  bind(ctx, polys, (row) => ({ label: row.country, value: `${top(row).name}: ${f(row[top(row).k])}`, note: AX.map((a) => `${a.name} ${f.short(row[a.k])}`).join(" · ") }), (row) => d.indexOf(row));
  ctx.onEnter(() => {
    const zero = d3.line().curve(d3.curveLinearClosed)(AX.map(() => [cx, cy]))!;
    polys.attr("d", zero).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 160).ease(d3.easeBackOut.overshoot(1.1)).attr("d", shape);
    verts.style("opacity", 0).transition().delay((_r, i) => dur(ctx, 700) + i * 160).duration(dur(ctx, 300)).style("opacity", 1);
    d.forEach((_r, i) => d3.timeout(() => ctx.sound.pop(i), dur(ctx, i * 160)));
  });
};
export default render;
