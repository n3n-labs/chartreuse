import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { country: string; year: number; coal: number; gas: number; oil: number; nuclear: number; hydro: number; wind: number; solar: number };
type K = Exclude<keyof Row, "country" | "year">;
const AX: { k: K; name: string }[] = [
  { k: "coal", name: "Coal" }, { k: "gas", name: "Gas" }, { k: "oil", name: "Oil" }, { k: "nuclear", name: "Nuclear" },
  { k: "hydro", name: "Hydro" }, { k: "wind", name: "Wind" }, { k: "solar", name: "Solar" },
];

const render: ChartRender = (ctx) => {
  const all = ctx.data as Row[], world = all.find((r) => r.country === "World")!, d = all.filter((r) => r !== world);
  const W = 600, H = 440, cx = 230, cy = 222, R = 168, g = ctx.svg(W, H);
  // square-root radius, so 5% is visible and 90% still fits
  const r = d3.scaleSqrt().domain([0, 100]).range([0, R]);
  const ang = (i: number) => (i / AX.length) * Math.PI * 2 - Math.PI / 2;
  const pt = (i: number, v: number): [number, number] => [cx + Math.cos(ang(i)) * r(v), cy + Math.sin(ang(i)) * r(v)];
  const shape = (row: Row) => d3.line().curve(d3.curveLinearClosed)(AX.map((a, i) => pt(i, row[a.k])))!;
  // web
  [5, 25, 50, 100].forEach((v) => {
    g.append("path").attr("d", d3.line().curve(d3.curveLinearClosed)(AX.map((_a, i) => pt(i, v)))!).style("fill", "none").style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", cx + 4).attr("y", cy - r(v) - 3).style("font-size", "9px").style("fill", "var(--muted)").text(`${v}%`);
  });
  AX.forEach((a, i) => {
    const [x2, y2] = pt(i, 100), [lx, ly] = [cx + Math.cos(ang(i)) * (R + 16), cy + Math.sin(ang(i)) * (R + 16)];
    g.append("line").attr("x1", cx).attr("y1", cy).attr("x2", x2).attr("y2", y2).style("stroke", "var(--grid)");
    g.append("text").attr("class", "lab").attr("x", lx).attr("y", ly + 4).attr("text-anchor", Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end").style("font-size", "12px").style("font-weight", 600).text(a.name);
  });
  // the world, dashed, as the yardstick
  g.append("path").attr("d", shape(world)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-dasharray", "4 4").attr("stroke-width", 1.2).style("opacity", 0.7);
  const polys = g.append("g").selectAll("path").data(d).join("path").attr("d", shape)
    .style("fill", (_r, i) => ctx.ink(i)).style("fill-opacity", 0.1).style("stroke", (_r, i) => ctx.ink(i)).attr("stroke-width", 2).attr("stroke-linejoin", "round");
  // vertices you can hover, per country
  const verts = g.append("g").selectAll("g").data(d).join("g");
  verts.each(function (row, ci) {
    const v = d3.select(this).selectAll("circle").data(AX).join("circle").attr("cx", (_a, i) => pt(i, row[AX[i].k])[0]).attr("cy", (_a, i) => pt(i, row[AX[i].k])[1]).attr("r", 3.5).style("fill", ctx.ink(ci));
    bind(ctx, v, (a) => ({ label: `${row.country}: ${a.name.toLowerCase()}`, value: `${row[a.k]}% of electricity`, note: `World ${world[a.k]}%` }), () => ci);
  });
  // the side list: one row per country with its biggest source, doubling as the focus control
  const top = (row: Row) => AX.reduce((m, a) => (row[a.k] > row[m.k] ? a : m), AX[0]);
  const side = g.append("g").attr("transform", `translate(${W - 150},${60})`);
  side.append("text").style("font-size", "11px").text(`Share of electricity, ${world.year}`);
  const item = side.selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(0,${26 + i * 46})`).style("cursor", "pointer");
  item.append("rect").attr("x", -8).attr("y", -16).attr("width", 156).attr("height", 40).attr("rx", 8).style("fill", "var(--hl)").style("opacity", 0);
  item.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_r, i) => ctx.ink(i));
  item.append("text").attr("class", "lab").attr("x", 12).style("font-size", "13px").style("font-weight", 700).text((row) => row.country);
  item.append("text").attr("class", "v").attr("x", 12).attr("y", 15).style("font-size", "10.5px").text((row) => `${top(row).name.toLowerCase()} ${Math.round(row[top(row).k])}%`);
  const wl = side.append("g").attr("transform", `translate(0,${26 + d.length * 46})`);
  wl.append("line").attr("x1", -4).attr("x2", 12).attr("y1", -4).attr("y2", -4).style("stroke", "var(--fg)").attr("stroke-dasharray", "4 3");
  wl.append("text").attr("class", "lab").attr("x", 18).style("font-size", "12px").text("World, for scale");
  let pinned: number | null = null;
  const focus = (i: number | null) => {
    polys.style("fill-opacity", (_r, j) => (i == null ? 0.1 : j === i ? 0.32 : 0.02)).style("stroke-opacity", (_r, j) => (i == null || j === i ? 1 : 0.15)).attr("stroke-width", (_r, j) => (j === i ? 3 : 2));
    verts.style("opacity", (_r, j) => (i == null || j === i ? 1 : 0.1)).style("pointer-events", (_r, j) => (i == null || j === i ? "all" : "none"));
    item.select("rect").style("opacity", (_r, j) => (j === i ? 1 : 0));
    if (i != null) polys.filter((_r, j) => j === i).raise();
  };
  item.on("pointerenter", (_e, row) => { focus(d.indexOf(row)); ctx.sound.pop(d.indexOf(row)); })
    .on("pointerleave", () => focus(pinned))
    .on("click", (_e, row) => { const i = d.indexOf(row); pinned = pinned === i ? null : i; focus(pinned); ctx.sound.chime(); ctx.detail({ label: row.country, value: `${top(row).name} ${row[top(row).k]}%`, note: AX.map((a) => `${a.name} ${row[a.k]}%`).join(" · ") }); });
  bind(ctx, polys, (row) => ({ label: row.country, value: `${top(row).name}: ${row[top(row).k]}% of electricity`, note: AX.map((a) => `${a.name} ${row[a.k]}%`).join(" · ") }), (row) => d.indexOf(row));
  ctx.play(d.length, (i) => { pinned = i; focus(i); const row = d[i]; ctx.detail({ label: row.country, value: `${top(row).name} ${row[top(row).k]}%`, note: AX.map((a) => `${a.name} ${row[a.k]}%`).join(" · ") }); }, d.map((r) => r.country));
  ctx.onEnter(() => {
    const zero = d3.line().curve(d3.curveLinearClosed)(AX.map(() => [cx, cy]))!;
    polys.attr("d", zero).transition().duration(dur(ctx, 900)).delay((_r, i) => i * 160).ease(d3.easeBackOut.overshoot(1.1)).attr("d", shape);
    verts.style("opacity", 0).transition().delay((_r, i) => dur(ctx, 700) + i * 160).duration(dur(ctx, 300)).style("opacity", 1);
    d.forEach((_r, i) => d3.timeout(() => ctx.sound.pop(i), dur(ctx, i * 160)));
  });
};
export default render;
