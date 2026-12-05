import * as d3 from "d3";
import { feature } from "topojson-client";
import land110 from "world-atlas/land-110m.json";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, clip, hint } from "../../../lib/kit";

type Data = { from: string; to: string; quakes: [number, number, number, number][]; biggest: { place: string; mag: number; time: string; lon: number; lat: number }[] };
// time bins: the fourth number of each point counts bins (months in the example, hints.bin: day, week, month, year) from `from`
const BIN: Record<string, [d3.CountableTimeInterval, string]> = { day: [d3.utcDay, "%-d %b %Y"], week: [d3.utcWeek, "week of %-d %b %Y"], month: [d3.utcMonth, "%b %Y"], year: [d3.utcYear, "%Y"] };

// Pointy-top hexagonal binning (the same maths as d3-hexbin), so no extra dependency.
function hexbin(pts: { x: number; y: number; m: number }[], r: number) {
  const dx = r * Math.sqrt(3), dy = r * 1.5, bins = new Map<string, { x: number; y: number; n: number; max: number }>();
  for (const p of pts) {
    let py = p.y / dy, pj = Math.round(py), px = p.x / dx - (pj & 1) / 2, pi = Math.round(px);
    const py1 = py - pj;
    if (Math.abs(py1) * 3 > 1) {
      const px1 = px - pi, pi2 = pi + (px < pi ? -1 : 1) / 2, pj2 = pj + (py < pj ? -1 : 1), px2 = px - pi2, py2 = py - pj2;
      if (px1 * px1 + py1 * py1 > px2 * px2 + py2 * py2) { pi = pi2 + (pj & 1 ? 1 : -1) / 2; pj = pj2; }
    }
    const k = `${pi},${pj}`, b = bins.get(k) || { x: (pi + (pj & 1) / 2) * dx, y: pj * dy, n: 0, max: 0 };
    b.n++; b.max = Math.max(b.max, p.m); bins.set(k, b);
  }
  return [...bins.values()];
}
const hexPath = (r: number) => "M" + d3.range(6).map((i) => { const a = (i * Math.PI) / 3; return `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}`; }).join("L") + "Z";

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide map, the strongest points numbered on it and listed under it
  // words from hints (quake, magnitude, M, strongest in the example), neutral otherwise
  const one = hint<string>(ctx, "noun") ?? "point", many = hint<string>(ctx, "nouns") ?? `${one}s`, noun = (n: number) => (n === 1 ? one : many);
  const vw = hint<string>(ctx, "valueWord") ?? "value", pre = hint<string>(ctx, "valuePrefix") ?? "", top1 = hint<string>(ctx, "maxWord") ?? "top", trim = hint<string>(ctx, "trim");
  const dp = D.quakes.every((q) => Number.isInteger(q[2])) ? 0 : 1; // whole values print whole; magnitudes keep one decimal
  // the bins between from and to (at least as many as the data counts), each named by its date
  const [iv, bf] = BIN[hint<string>(ctx, "bin") ?? "month"] ?? BIN.month, t0 = iv.floor(new Date(String(D.from).slice(0, 10) + "T00:00:00Z")), t1 = new Date(String(D.to).slice(0, 10) + "T00:00:00Z");
  const NB = Math.max(1, iv.count(t0, t1) + 1, (d3.max(D.quakes, (q) => q[3]) ?? 0) + 1), BINS = d3.range(NB).map((k) => d3.utcFormat(bf)(iv.offset(t0, k))), binW = hint<string>(ctx, "bin") ?? "month";
  const W = narrow ? 340 : 600, H = narrow ? 172 : 330, R = narrow ? 4.5 : 6.5, g = ctx.svg(W, narrow ? H + 168 : H + 26);
  // centred on the Pacific (160°E), so the Ring of Fire is drawn whole
  const landF = feature(land110 as any, (land110 as any).objects.land) as any;
  const proj = d3.geoEqualEarth().rotate([-160, 0]).fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" } as any), path = d3.geoPath(proj);
  g.append("path").attr("d", path({ type: "Sphere" } as any)!).style("fill", "var(--hl)").style("stroke", "var(--line)");
  g.append("path").attr("d", path(landF)!).style("fill", ctx.rest).style("opacity", 0.55);
  const pts = D.quakes.map(([lon, lat, m, mo]) => { const p = proj([lon, lat])!; return { x: p[0], y: p[1], m, mo }; });
  // shade and size run up to the busiest hexagon of the whole window (about 120 quakes in the example)
  const top = Math.max(2, d3.max(hexbin(pts, R), (b) => b.n) ?? 2);
  const op = d3.scaleLog().domain([1, top]).range([0.25, 1]).clamp(true);
  const size = d3.scaleSqrt().domain([1, top]).range([R * 0.55, R]).clamp(true);
  const layer = g.append("g");
  const draw = (upTo: number) => {
    const bins = hexbin(pts.filter((p) => p.mo <= upTo), R);
    const hx = layer.selectAll<SVGPathElement, any>("path").data(bins, (b: any) => `${b.x},${b.y}`).join(
      (en) => en.append("path").attr("transform", (b) => `translate(${b.x},${b.y})`).style("fill", ctx.ink(1)).attr("d", hexPath(0.1)),
      (up) => up, (ex) => ex.remove());
    hx.attr("d", (b) => hexPath(size(b.n))).style("fill-opacity", (b) => op(b.n));
    bind(ctx, hx, (b) => ({ label: `${b.n} ${noun(b.n)} here`, value: `${top1} ${pre}${b.max.toFixed(dp)}`, note: `a hexagon about ${Math.round((R * 2 * 40030) / (2 * Math.PI * proj.scale()) / 10) * 10} km across` }), (b) => Math.min(5, Math.floor(Math.log2(b.n))));
    return hx;
  };
  let hx = draw(NB - 1);
  // the strongest (up to five), ringed and named; labels placed left or right so they don't collide
  const big = D.biggest.slice(0, 5).map((b) => { const p = proj([b.lon, b.lat])!, n = b.place.split(", ").pop() || b.place; return { ...b, x: p[0], y: p[1], name: trim && n.endsWith(trim) ? n.slice(0, -trim.length) : n }; });
  const ring = g.append("g").selectAll("circle").data(big).join("circle").attr("cx", (b) => b.x).attr("cy", (b) => b.y).attr("r", 9).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.4);
  const boxes: { x: number; y: number; w: number; h: number }[] = big.map((b) => ({ x: b.x - 10, y: b.y - 10, w: 20, h: 20 }));
  const labs = big.map((b) => { const w = (`${pre}${b.mag} ${b.name}`).length * 6 + 4;
    for (const [dx, dy, a] of [[12, 4, "start"], [-12, 4, "end"], [12, 16, "start"], [-12, -8, "end"], [12, -8, "start"], [-12, 16, "end"]] as const) {
      const bx = a === "start" ? b.x + dx : b.x + dx - w, box = { x: bx, y: b.y + dy - 10, w, h: 13 };
      if (bx < 0 || bx + w > W || boxes.some((o) => box.x < o.x + o.w && o.x < box.x + box.w && box.y < o.y + o.h && o.y < box.y + box.h)) continue;
      boxes.push(box); return { b, x: b.x + dx, y: b.y + dy, a }; }
    return { b, x: b.x + 12, y: b.y + 4, a: "start" as const }; });
  if (narrow) {
    g.append("g").style("pointer-events", "none").selectAll("text").data(big).join("text").attr("class", "lab").attr("x", (b) => b.x).attr("y", (b) => b.y - 12).attr("text-anchor", "middle")
      .style("font-size", "11px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((_b, i) => i + 1);
    const li = g.append("g").attr("transform", `translate(0,${H + 66})`).selectAll("g").data(big).join("g").attr("transform", (_b, i) => `translate(0,${i * 20})`);
    li.append("text").attr("class", "lab").style("font-size", "12px").style("font-weight", 700).text((_b, i) => `${i + 1}`);
    li.append("text").attr("class", "lab").attr("x", 16).style("font-size", "12px").text((b) => clip(`${pre}${b.mag} ${b.name}`, 46));
  }
  if (!narrow) g.append("g").style("pointer-events", "none").selectAll("text").data(labs).join("text").attr("class", "lab").attr("x", (l) => l.x).attr("y", (l) => l.y).attr("text-anchor", (l) => l.a)
    .style("font-size", "10.5px").style("font-weight", 600).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 3).text((l) => `${pre}${l.b.mag} ${l.b.name}`);
  bind(ctx, ring, (b) => ({ label: b.place, value: `${vw} ${b.mag}`, note: b.time }), () => 5);
  // footer: count and key
  const foot = g.append("g").attr("transform", `translate(0,${H + 18})`);
  const count = foot.append("text").attr("class", "v").style("font-size", "11px").text(`${d3.format(",")(D.quakes.length)} ${noun(D.quakes.length)} of ${vw} ${d3.min(pts, (p) => p.m)?.toFixed(dp) ?? "–"} or more`);
  const kx = narrow ? 80 : W - 190, ky = narrow ? 24 : 0;
  foot.append("text").attr("x", kx - 6).attr("y", ky).attr("text-anchor", "end").style("font-size", "10px").text("per hexagon");
  // key steps: 1, then roughly 1/25, 1/6 and 5/6 of the busiest hexagon, rounded
  const keyN = [...new Set([1, ...[0.04, 0.17, 0.83].map((p) => { const v = top * p, e = 10 ** Math.floor(Math.log10(Math.max(1, v))); return Math.max(1, Math.round(v / e) * e); })])].sort((a, b) => a - b);
  keyN.forEach((n, i) => { foot.append("path").attr("transform", `translate(${kx + 8 + i * 46},${ky - 4})`).attr("d", hexPath(size(n))).style("fill", ctx.ink(1)).style("fill-opacity", op(n));
    foot.append("text").attr("class", "v").attr("x", kx + 18 + i * 46).attr("y", ky).style("font-size", "10px").text(i === keyN.length - 1 && n < top ? `${n}+` : n); });
  ctx.play(NB, (i) => { hx = draw(i); const n = pts.filter((p) => p.mo <= i).length, m = pts.filter((p) => p.mo === i).length; count.text(`${d3.format(",")(n)} ${noun(n)} by the end of ${BINS[i]}`); ctx.detail({ label: BINS[i], value: `${m} ${noun(m)} that ${binW}`, note: `${d3.format(",")(n)} so far` }); }, BINS);
  ctx.onEnter(() => {
    // hexes appear in a sweep from west to east, like a day passing over the map
    hx.attr("d", hexPath(0.1)).transition().delay((b: any) => (b.x / W) * dur(ctx, 1400)).duration(dur(ctx, 400)).ease(d3.easeBackOut).attr("d", (b: any) => hexPath(size(b.n)));
    ring.attr("r", 30).style("opacity", 0).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 600)).attr("r", 9).style("opacity", 1);
    ctx.sound.whoosh(); d3.timeout(() => ctx.sound.chime(), dur(ctx, 1600));
  });
};
export default render;
