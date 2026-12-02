import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, gridY, dur } from "../../../lib/kit";

type Row = { year: number; anomaly: number };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, H = 430, L = 40, R = 18, T = 26, B = 30, g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(d3.extent(d, (r) => r.year) as [number, number]).range([L, W - R]);
  const y = d3.scaleLinear().domain([-1, 1.62]).range([H - B, T]);
  gridY(g, y, L, W - L - R, 5, (v) => `${v > 0 ? "+" : ""}${v}°`);
  axisX(g, x, H - B + 4, 7, (v) => `${v}`);
  g.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(0)).attr("y2", y(0)).style("stroke", "var(--muted)").attr("stroke-width", 1);
  g.append("text").attr("x", L + 4).attr("y", y(0) + 13).style("font-size", "10px").text("1951–1980 average");
  const at = (yr: number) => d.find((r) => r.year === yr)!;
  const coldest = d.reduce((m, r) => (r.anomaly < m.anomaly ? r : m)), warmest = d.reduce((m, r) => (r.anomaly > m.anomaly ? r : m));
  // bars under the line: blue below the average, orange above
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year) - 1.3).attr("width", 2.6).attr("y", (r) => Math.min(y(0), y(r.anomaly))).attr("height", (r) => Math.abs(y(r.anomaly) - y(0)))
    .style("fill", (r) => (r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("opacity", 0.35);
  const path = g.append("path").attr("d", d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.anomaly))(d)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.6).attr("stroke-linejoin", "round");
  // callouts: the year and value come from the data; the words explain the moment
  const pin = at(1992), elnino = at(1998), rec16 = at(2016);
  // ly: the label's height in °C, placed in empty space above or below the data; side: which side of the dot the text sits
  const notes = [
    { r: coldest, ly: -0.82, side: 1, t: `${coldest.year}: the coldest year`, s: `${Math.abs(coldest.anomaly)}° below the average` },
    { r: pin, ly: -0.82, side: -1, t: `${pin.year}: Pinatubo's haze`, s: `cools the planet ${(at(1991).anomaly - pin.anomaly).toFixed(2)}° in a year` },
    { r: elnino, ly: 1.3, side: -1, t: `${elnino.year}: a strong El Niño`, s: `a new record, +${elnino.anomaly}°` },
    { r: rec16, ly: 1.06, side: -1, t: `${rec16.year}: El Niño again`, s: `+${rec16.anomaly}°, another record` },
    { r: warmest, ly: 1.55, side: -1, t: `${warmest.year}: the warmest year`, s: `+${warmest.anomaly}° above the average` },
  ];
  const N = g.append("g").selectAll("g").data(notes).join("g");
  N.append("path").attr("d", (n) => { const px = x(n.r.year), py = y(n.r.anomaly), above = n.ly > n.r.anomaly; return `M${px},${py + (above ? -6 : 6)} L${px},${y(n.ly) + (above ? 4 : -12)}`; })
    .style("fill", "none").style("stroke", "var(--muted)");
  N.append("circle").attr("cx", (n) => x(n.r.year)).attr("cy", (n) => y(n.r.anomaly)).attr("r", 4.5).style("fill", (n) => (n.r.anomaly >= 0 ? ctx.ink(1) : ctx.ink(0))).style("stroke", "var(--surface)").attr("stroke-width", 2);
  N.append("text").attr("class", "lab").attr("x", (n) => x(n.r.year) + n.side * 6).attr("y", (n) => y(n.ly)).attr("text-anchor", (n) => (n.side < 0 ? "end" : "start")).style("font-size", "12px").style("font-weight", 700).text((n) => n.t);
  N.append("text").attr("x", (n) => x(n.r.year) + n.side * 6).attr("y", (n) => y(n.ly) + 14).attr("text-anchor", (n) => (n.side < 0 ? "end" : "start")).style("font-size", "10px").text((n) => n.s);
  // hover: snap to the nearest year
  const hov = g.append("g").style("pointer-events", "none").style("opacity", 0);
  hov.append("circle").attr("r", 5).style("fill", "var(--fg)");
  let cur = -1;
  g.append("rect").attr("x", L).attr("y", T).attr("width", W - L - R).attr("height", H - B - T).style("fill", "transparent").style("cursor", "crosshair")
    .on("pointermove pointerdown", (e: PointerEvent) => { const yr = Math.round(x.invert(d3.pointer(e, g.node())[0])), r = d.find((q) => q.year === yr); if (!r) return;
      hov.style("opacity", 1).select("circle").attr("cx", x(r.year)).attr("cy", y(r.anomaly));
      const rank = d.filter((q) => q.anomaly > r.anomaly).length + 1;
      ctx.tip.show(`${r.year}<br><b>${r.anomaly > 0 ? "+" : ""}${r.anomaly} °C</b><br>#${rank} warmest of ${d.length}`, e);
      ctx.detail({ label: `${r.year}`, value: `${r.anomaly > 0 ? "+" : ""}${r.anomaly} °C`, note: `#${rank} warmest of ${d.length} years` });
      if (r.year !== cur) { cur = r.year; ctx.sound.pop(Math.max(0, Math.round((r.anomaly + 0.5) * 5))); } })
    .on("pointerleave", () => { hov.style("opacity", 0); ctx.tip.hide(); cur = -1; });
  N.raise();
  // one underline: "warmest" in the record year's note, drawn once the line reaches it
  ctx.note.underline(N.filter((n) => n.r === warmest).select("text.lab"), { word: "warmest", ink: 1, delay: dur(ctx, 2700) });
  bind(ctx, N, (n) => ({ label: n.t, value: `${n.r.anomaly > 0 ? "+" : ""}${n.r.anomaly} °C`, note: n.s }), (_n) => 5);
  // Play: a guided tour of the callouts
  ctx.play(notes.length, (i) => { N.style("opacity", (_n, j) => (j === i ? 1 : 0.2)); const n = notes[i]; ctx.detail({ label: n.t, value: `${n.r.anomaly > 0 ? "+" : ""}${n.r.anomaly} °C`, note: n.s }); ctx.sound.chime(); }, notes.map((n) => `${n.r.year}`));
  ctx.onEnter(() => {
    const n = (path.node() as SVGPathElement).getTotalLength(), t = dur(ctx, 2200);
    path.attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().duration(t).ease(d3.easeLinear).attr("stroke-dashoffset", 0).on("end", () => path.attr("stroke-dasharray", null));
    bars.style("opacity", 0).transition().delay((r) => t * ((r.year - d[0].year) / (d.length - 1))).duration(dur(ctx, 200)).style("opacity", 0.35);
    N.style("opacity", 0).transition().delay((n) => t * ((n.r.year - d[0].year) / (d.length - 1)) + dur(ctx, 150)).duration(dur(ctx, 350)).style("opacity", 1).on("start", () => ctx.sound.tick());
  });
};
export default render;
