import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Yr = { year: number; lowCarbon: number; fossil: number };
type Place = { place: string; years: Yr[] };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Place[];
  const W = 600, H = 470, px = 300, py = 215, arm = 170, str = 26, base = 330, maxTilt = 20;
  const FOS = ctx.ink(1), LOW = ctx.ink(0);
  const g = ctx.svg(W, H);
  let P = D[0], yi = P.years.length - 1, tilt = 0;
  const tiltOf = (r: Yr) => -Math.max(-maxTilt, Math.min(maxTilt, (r.fossil - r.lowCarbon) * 0.6));

  // stand
  g.append("path").attr("d", `M${px - 70},${base} L${px + 70},${base} L${px + 12},${base - 16} L${px - 12},${base - 16}Z`).style("fill", "var(--line)");
  g.append("rect").attr("x", px - 4).attr("y", py).attr("width", 8).attr("height", base - py - 14).attr("rx", 3).style("fill", "var(--line)");
  // beam, pans, weights
  const beam = g.append("g");
  beam.append("rect").attr("x", -arm - 6).attr("y", -4).attr("width", 2 * arm + 12).attr("height", 8).attr("rx", 4).style("fill", "var(--muted)");
  g.append("circle").attr("cx", px).attr("cy", py).attr("r", 9).style("fill", "var(--fg)");
  const side = (k: 0 | 1) => { const s = g.append("g"); s.append("rect").attr("x", -4).attr("width", 8).attr("height", str).style("fill", "var(--muted)");
    s.append("path").attr("d", "M-58,0 L58,0 L50,7 L-50,7Z").style("fill", "var(--muted)");
    const w = s.append("rect").attr("x", -42).attr("width", 84).attr("rx", 7).style("fill", k ? LOW : FOS);
    const v = s.append("text").attr("class", "big").attr("text-anchor", "middle").style("font-size", "22px").style("fill", k ? LOW : FOS);
    s.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", str + 22).style("font-weight", 700).style("font-size", "12.5px").text(k ? "Low-carbon" : "Fossil fuels");
    s.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", str + 36).style("font-size", "11px").style("fill", "var(--muted)").text(k ? "renewables and nuclear" : "coal, gas and oil");
    return { s, w, v }; };
  const L = side(0), R = side(1);
  const placeT = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 22).style("font-weight", 700).style("font-size", "14px");
  const yearT = g.append("text").attr("class", "big").attr("x", W).attr("y", 30).attr("text-anchor", "end").style("font-size", "30px");
  const verdict = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 40).style("font-size", "11.5px").style("fill", "var(--muted)");

  const pose = (deg: number, r: Yr) => {
    const a = (deg * Math.PI) / 180, ends = [[-arm, 0], [arm, 0]].map(([x, y]) => [px + x * Math.cos(a) - y * Math.sin(a), py + x * Math.sin(a) + y * Math.cos(a)]);
    beam.attr("transform", `translate(${px},${py}) rotate(${deg})`);
    [L, R].forEach((S, k) => { const [ex, ey] = ends[k], share = k ? r.lowCarbon : r.fossil, h = share * 1.05;
      S.s.attr("transform", `translate(${ex},${ey - str})`);
      S.w.attr("y", -h).attr("height", h); S.v.attr("y", -h - 8).text(`${share.toFixed(0)}%`); });
  };
  const tippedIn = (p: Place) => p.years.find((r, i) => i > 0 && r.lowCarbon > r.fossil && p.years[i - 1].lowCarbon <= p.years[i - 1].fossil)?.year;
  const set = (i: number, ms: number) => {
    yi = i; const r = P.years[i], to = tiltOf(r), from = tilt; tilt = to;
    placeT.text(P.place); yearT.text(`${r.year}`);
    const t = tippedIn(P); verdict.text(r.lowCarbon > r.fossil ? `Tipped to low-carbon${t && t <= r.year ? ` in ${t}` : ""}` : `Still weighed down by fossil fuels`);
    if (!ms) { pose(to, r); cursor(); return; }
    g.interrupt().transition().duration(ms).ease(d3.easeElasticOut.amplitude(1).period(0.45)).tween("tilt", () => (u) => pose(from + (to - from) * u, r));
    cursor();
  };

  // the strip: both shares over the years; tap a year to weigh it
  const sx = d3.scaleLinear().range([30, W - 30]), sy = d3.scaleLinear().domain([0, 100]).range([H - 24, H - 104]);
  const strip = g.append("g");
  strip.append("line").attr("x1", 30).attr("x2", W - 30).attr("y1", sy(50)).attr("y2", sy(50)).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 4");
  strip.append("text").attr("class", "v").attr("x", 26).attr("y", sy(50) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text("50%");
  const lf = strip.append("path").style("fill", "none").style("stroke", FOS).attr("stroke-width", 2.2);
  const ll = strip.append("path").style("fill", "none").style("stroke", LOW).attr("stroke-width", 2.2);
  const cur = strip.append("line").attr("y1", sy(100)).attr("y2", sy(0)).style("stroke", "var(--fg)").style("opacity", 0.5);
  const yA = strip.append("text").attr("class", "v").attr("y", H - 8).style("font-size", "10px").style("fill", "var(--muted)");
  const yB = strip.append("text").attr("class", "v").attr("y", H - 8).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)");
  let hits = strip.append("g");
  function cursor() { const r = P.years[yi]; cur.attr("x1", sx(r.year)).attr("x2", sx(r.year)); }
  const drawStrip = () => {
    sx.domain(d3.extent(P.years, (r) => r.year) as [number, number]);
    lf.attr("d", d3.line<Yr>().x((r) => sx(r.year)).y((r) => sy(r.fossil))(P.years)); ll.attr("d", d3.line<Yr>().x((r) => sx(r.year)).y((r) => sy(r.lowCarbon))(P.years));
    yA.attr("x", 30).text(`${P.years[0].year}`); yB.attr("x", W - 30).text(`${P.years[P.years.length - 1].year}`);
    hits.remove(); hits = strip.append("g");
    const bw = (W - 60) / P.years.length;
    const h = hits.selectAll("rect").data(P.years).join("rect").attr("x", (r) => sx(r.year) - bw / 2).attr("width", bw).attr("y", sy(100)).attr("height", sy(0) - sy(100)).style("fill", "transparent");
    bind(ctx, h, (r) => ({ label: `${P.place}, ${r.year}`, value: `${r.fossil}% fossil · ${r.lowCarbon}% low-carbon`, note: "share of electricity" }), (r) => P.years.indexOf(r) % 8);
    h.on("click.set", (_e, r) => set(P.years.indexOf(r), dur(ctx, 1200)));
  };
  bind(ctx, L.s, () => ({ label: `${P.place}, ${P.years[yi].year}`, value: `${P.years[yi].fossil}% from fossil fuels`, note: "coal, gas and oil" }), () => 0);
  bind(ctx, R.s, () => ({ label: `${P.place}, ${P.years[yi].year}`, value: `${P.years[yi].lowCarbon}% from low-carbon sources`, note: "renewables and nuclear" }), () => 3);

  const choose = (p: Place) => { P = p; drawStrip(); set(P.years.length - 1, dur(ctx, 1200)); ctx.play(P.years.length, (i) => { set(i, dur(ctx, 700)); ctx.sound.tick(); }, P.years.map((r) => `${r.year}`)); };
  const chips = D.map((p, i) => ctx.button(p.place.replace(" (27)", ""), () => { chips.forEach((c, j) => c.setAttribute("aria-pressed", String(j === i))); choose(p); }, i === 0));
  drawStrip(); set(yi, 0);
  ctx.play(P.years.length, (i) => { set(i, dur(ctx, 700)); ctx.sound.tick(); }, P.years.map((r) => `${r.year}`));
  ctx.onEnter(() => { tilt = 0; pose(0, P.years[yi]); setTimeout(() => { set(yi, dur(ctx, 1600)); ctx.sound.whoosh(); }, 250); });
  return () => g.interrupt();
};
export default render;
