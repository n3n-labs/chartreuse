import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Star = { hip: number; con: string; name: string | null; bayer: string | null; ra: number; dec: number; mag: number; bv: number };
type Line = { con: string; stars: number[] };
type Data = { stars: Star[]; lines: Line[] };

const NAMES: Record<string, string> = { Ori: "Orion", CMa: "Canis Major", CMi: "Canis Minor", Tau: "Taurus", Gem: "Gemini", Aur: "Auriga" };
const GENITIVE: Record<string, string> = { Ori: "Orionis", CMa: "Canis Majoris", CMi: "Canis Minoris", Tau: "Tauri", Gem: "Geminorum", Aur: "Aurigae" };
// The Winter Hexagon's corners (Hipparcos numbers): Sirius, Rigel, Aldebaran, Capella, Pollux, Procyon.
const HEX = [32349, 24436, 21421, 24608, 37826, 37279];

const render: ChartRender = (ctx) => {
  const { stars, lines } = ctx.data as Data;
  const cons = Array.from(new Set(lines.map((l) => l.con)));
  const byHip = new Map(stars.map((s) => [s.hip, s]));
  const W = 600, H = 520, g = ctx.svg(W, H).style("overflow", "hidden");
  // the sky seen from inside: east to the left
  const proj = d3.geoStereographic().reflectX(true).rotate([-95, -12]);
  proj.fitExtent([[30, 40], [W - 30, H - 30]], { type: "MultiPoint", coordinates: stars.map((s) => [s.ra, s.dec]) } as any);
  const xy = (s: Star) => proj([s.ra, s.dec])!;
  const r = (m: number) => Math.max(1.3, 2.2 + (4.6 - m) * 1.35);
  const col = (c: string) => ctx.ink(cons.indexOf(c));
  const label = (s: Star) => s.name || `${s.bayer} ${GENITIVE[s.con]}`;

  // a faint graticule, like a star chart
  const sky = d3.geoPath(proj);
  g.append("path").attr("d", sky(d3.geoGraticule().step([15, 10])())!).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-width", 0.7);
  // the Winter Hexagon, dashed
  const hexPts = HEX.map((h) => byHip.get(h)).filter(Boolean).map((s) => xy(s!));
  const hex = g.append("path").attr("d", hexPts.length === 6 ? `M${hexPts.join("L")}Z` : "").style("fill", "none").style("stroke", "var(--muted)").attr("stroke-dasharray", "2 6").attr("stroke-width", 1.2).style("opacity", 0.8);
  // the figures
  const fig = g.append("g").selectAll("path").data(lines).join("path").attr("d", (l) => d3.line()(l.stars.map((h) => xy(byHip.get(h)!)))!)
    .style("fill", "none").style("stroke", (l) => col(l.con)).attr("stroke-width", 1.4).style("opacity", 0.6).attr("stroke-linejoin", "round");
  // stars: size by brightness (lower magnitude = brighter), a soft glow for the brightest
  const S = g.append("g").selectAll("g").data(stars.slice().sort((a, b) => b.mag - a.mag)).join("g").attr("transform", (s) => `translate(${xy(s)})`);
  S.filter((s) => s.mag < 1.2).append("circle").attr("r", (s) => r(s.mag) * 2.6).style("fill", (s) => col(s.con)).style("opacity", 0.16);
  const core = S.append("circle").attr("r", (s) => r(s.mag)).style("fill", (s) => col(s.con)).style("stroke", "var(--surface)").attr("stroke-width", 1);
  S.filter((s) => s.mag < 1.2).append("path").attr("d", (s) => { const k = r(s.mag) * 2.2; return `M${-k},0H${k}M0,${-k}V${k}`; }).style("stroke", "var(--fg)").attr("stroke-width", 0.7).style("opacity", 0.5);
  S.append("circle").attr("r", 11).style("fill", "transparent");
  // names for the bright ones, and for each figure
  const bright = stars.filter((s) => s.mag < 1.2);
  g.append("g").style("pointer-events", "none").selectAll("text").data(bright).join("text").attr("class", "lab").attr("x", (s) => xy(s)[0] + r(s.mag) + 6).attr("y", (s) => xy(s)[1] + 4).style("font-weight", 600).style("font-size", "11.5px")
    .style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((s) => s.name!);
  const conLab = cons.map((c) => { const pts = stars.filter((s) => s.con === c).map(xy); return { c, x: d3.mean(pts, (p) => p[0])!, y: d3.min(pts, (p) => p[1])! - 14 }; });
  const CL = g.append("g").style("pointer-events", "none").selectAll("text").data(conLab).join("text").attr("x", (l) => l.x).attr("y", (l) => Math.max(14, l.y)).attr("text-anchor", "middle")
    .style("font-size", "10px").style("letter-spacing", "0.14em").style("fill", (l) => col(l.c)).text((l) => NAMES[l.c].toUpperCase());
  g.append("text").attr("x", W - 12).attr("y", H - 10).attr("text-anchor", "end").style("font-size", "10px").text("dashed: the Winter Hexagon · bigger dot = brighter star");

  const info = (s: Star) => ({ label: label(s), value: `magnitude ${s.mag.toFixed(2)}`, note: `${NAMES[s.con]} · lower magnitude is brighter` });
  bind(ctx, S, info, (s) => Math.round(5 - s.mag));
  bind(ctx, fig, (l) => ({ label: NAMES[l.con], value: `${l.stars.length} stars joined in this line`, note: `brightest: ${label(stars.filter((s) => s.con === l.con).sort((a, b) => a.mag - b.mag)[0])}` }), (l) => cons.indexOf(l.con));
  const light = (c: string | null) => { fig.style("opacity", (l) => (!c || l.con === c ? 0.75 : 0.12)); S.style("opacity", (s) => (!c || s.con === c ? 1 : 0.25)); CL.style("opacity", (l) => (!c || l.c === c ? 1 : 0.3)); };
  ctx.play(cons.length, (i) => { light(cons[i]); const st = stars.filter((s) => s.con === cons[i]).sort((a, b) => a.mag - b.mag)[0]; ctx.detail({ label: NAMES[cons[i]], value: `brightest star: ${label(st)}`, note: `magnitude ${st.mag.toFixed(2)}` }); }, cons.map((c) => NAMES[c]));

  // stars come out brightest first, as at dusk; then the figures are drawn; the brightest twinkle quietly
  let raf = 0;
  ctx.onEnter(() => {
    core.attr("r", 0).transition().delay((s) => dur(ctx, 120) * (s.mag + 1.5) * 1.6).duration(dur(ctx, 500)).attr("r", (s) => r(s.mag)).on("start", (s) => s.mag < 0.5 && ctx.sound.pop(Math.round(5 - s.mag)));
    fig.each(function () { const p = this as SVGPathElement, n = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay(dur(ctx, 1500)).duration(dur(ctx, 1400)).attr("stroke-dashoffset", 0); });
    hex.style("opacity", 0).transition().delay(dur(ctx, 2900)).duration(dur(ctx, 600)).style("opacity", 0.8).on("end", () => ctx.sound.chime());
    if (!ctx.reduced) { const tw = S.filter((s) => s.mag < 1.2).select("circle"); const t0 = performance.now();
      const tick = (t: number) => { const s = (t - t0) / 1000; tw.style("opacity", (_d, i) => 0.13 + 0.06 * Math.sin(s * 2.1 + i * 1.7)); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  });
  return () => cancelAnimationFrame(raf);
};
export default render;
