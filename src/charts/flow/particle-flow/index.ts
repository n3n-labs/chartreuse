import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Route = { id: string; label: string; share: number; path: string[]; absorbedIn: string | null };
type Data = { unit: string; incomingWm2: number; routes: Route[] };
type P = { route: number; j: number; pts: [number, number][]; heatFrom: number; phase: number; x: number; y: number };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, R = D.routes, W = 600, H = 440, top = 34, atm = [128, 218] as const, ground = 360, x0 = 24, x1 = 420;
  const g = ctx.svg(W, H), rand = rng(5);
  const SUN = 2, HEAT = 1; // ink for sunlight and for heat
  // bands: space, air, ground
  g.append("rect").attr("x", 0).attr("y", atm[0]).attr("width", x1 + 8).attr("height", atm[1] - atm[0]).attr("rx", 10).style("fill", ctx.ink(0)).style("opacity", 0.1);
  g.append("rect").attr("x", 0).attr("y", ground).attr("width", x1 + 8).attr("height", 26).attr("rx", 4).style("fill", "var(--rest)");
  g.append("line").attr("x1", 0).attr("x2", x1 + 8).attr("y1", top).attr("y2", top).style("stroke", "var(--muted)").attr("stroke-dasharray", "2 4");
  [["Space", top - 10], ["Atmosphere", atm[0] + 16], ["Surface: land and ocean", ground + 17]].forEach(([t, y]) => g.append("text").attr("class", "lab").attr("x", 8).attr("y", y as number).style("font-weight", 700).style("font-size", "11px").style("fill", "var(--muted)").text(t as string));

  // lanes: each route gets a share of the width; each particle is 1% of incoming sunlight
  const lane = d3.scaleLinear().domain([0, 100]).range([x0 + 90, x1]);
  let acc = 0; const lanes = R.map((r) => { const a = lane(acc), b = lane(acc + r.share); acc += r.share; return [a, b] as [number, number]; });
  const yA = (atm[0] + atm[1]) / 2;
  const ps: P[] = [];
  R.forEach((r, ri) => { for (let j = 0; j < r.share; j++) { const [a, b] = lanes[ri], x = a + ((j + 0.5) / r.share) * (b - a), jit = (rand() - 0.5) * 22;
    const pts: [number, number][] = r.id === "reflected" ? [[x - 40, -4], [x, atm[0] + 10 + rand() * 30], [x + 40, -4]]
      : r.id === "atmosphere" ? [[x - 40, -4], [x, yA + jit], [x + 6, -4]]
      : r.id === "escaped" ? [[x - 40, -4], [x, ground + 4], [x + 16, -4]]
      : [[x - 40, -4], [x, ground + 4], [x + 4, yA + jit], [x + 10, -4]];
    ps.push({ route: ri, j, pts, heatFrom: r.absorbedIn ? 1 : 99, phase: rand(), x: 0, y: 0 }); } });
  // the route lines, faint, under the particles; wide invisible twins carry the hover
  const line = d3.line();
  const routeG = g.append("g").selectAll("g").data(R).join("g");
  const guide = routeG.append("path").attr("d", (_r, ri) => { const p = ps.filter((q) => q.route === ri), m = p[Math.floor(p.length / 2)]; return line(m.pts)!; })
    .style("fill", "none").style("stroke", (r) => ctx.ink(r.absorbedIn ? HEAT : SUN)).attr("stroke-width", 10).style("stroke-opacity", 0.08).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
  // where a particle is at time t (0..1) along its polyline, with even time per leg
  const at = (p: P, t: number): [number, number, number] => { const n = p.pts.length - 1, f = t * n, k = Math.min(n - 1, Math.floor(f)), u = d3.easeSinInOut(f - k), a = p.pts[k], b = p.pts[k + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, k]; };
  const dot = g.append("g").selectAll("circle").data(ps).join("circle").attr("r", 3.2).style("stroke", "var(--surface)").attr("stroke-width", 0.8);
  const place = (t: number) => dot.each(function (p) { const [x, y, k] = at(p, (t + p.phase) % 1); p.x = x; p.y = y; d3.select(this).attr("cx", x).attr("cy", y).style("fill", ctx.ink(k >= p.heatFrom ? HEAT : SUN)); });
  place(0.37);

  // legend: numbered routes with their share, and the two colours
  const lg = g.append("g").attr("transform", `translate(${x1 + 26},${top + 6})`);
  [["Sunlight", SUN], ["Heat (infrared)", HEAT]].forEach(([t, k], i) => { const r = lg.append("g").attr("transform", `translate(${i * 78},0)`); r.append("circle").attr("r", 4).attr("cy", -4).style("fill", ctx.ink(k as number)); r.append("text").attr("class", "lab").attr("x", 8).style("font-size", "10.5px").text(t as string); });
  const item = lg.selectAll("g.it").data(R).join("g").attr("class", "it").attr("transform", (_r, i) => `translate(0,${30 + i * 50})`);
  item.append("text").attr("class", "big").style("font-size", "20px").text((r) => `${r.share}%`).style("fill", (r) => ctx.ink(r.absorbedIn ? HEAT : SUN));
  item.append("text").attr("class", "lab").attr("y", 15).style("font-size", "10.5px").each(function (r) { const words = r.label.split(" "), t = d3.select(this); let line1 = "", line2 = "";
    for (const w of words) (line1.length + w.length < 26 && !line2 ? (line1 += (line1 ? " " : "") + w) : (line2 += (line2 ? " " : "") + w));
    t.append("tspan").attr("x", 0).text(line1); if (line2) t.append("tspan").attr("x", 0).attr("dy", 12).text(line2); });
  const foot = g.append("text").attr("class", "lab").attr("x", 8).attr("y", H - 30).style("font-size", "11px").style("fill", "var(--muted)");
  foot.append("tspan").text(`Each dot is 1% of the sunlight reaching Earth, ${D.incomingWm2} W/m² on average.`);
  foot.append("tspan").attr("x", 8).attr("dy", 15).text(`${100 - R[0].share}% is absorbed, and the same ${100 - R[0].share}% leaves again as heat.`);

  const info = (r: Route) => ({ label: r.label, value: `${r.share}% of incoming sunlight`, note: `${Math.round((r.share / 100) * D.incomingWm2)} W/m² · ${r.path.join(" → ")}` });
  bind(ctx, routeG, info, (r) => R.indexOf(r)); bind(ctx, item, info, (r) => R.indexOf(r)); bind(ctx, dot, (p) => info(R[p.route]), (p) => p.route);
  const light = (ri: number | null) => { dot.style("opacity", (p) => (ri == null || p.route === ri ? 1 : 0.12)); guide.style("stroke-opacity", (_r, i) => (ri == null ? 0.08 : i === ri ? 0.25 : 0.03)); item.style("opacity", (_r, i) => (ri == null || i === ri ? 1 : 0.35)); };
  routeG.on("pointerenter.f", (_e, r) => light(R.indexOf(r))).on("pointerleave.f", () => light(null));
  item.on("pointerenter.f", (_e, r) => light(R.indexOf(r))).on("pointerleave.f", () => light(null));

  ctx.play(R.length, (i) => { light(i); ctx.detail(info(R[i])); ctx.sound.tick(); }, R.map((r) => r.label));

  // the flow: slow, steady, quiet; one lap every 14 seconds; paused button and stopped in the cleanup
  let timer: d3.Timer | null = null, t0 = 0.37, running = false;
  const start = () => { if (ctx.reduced || running) return; running = true; const base = t0; timer = d3.timer((ms) => { t0 = base + ms / 14000; place(t0); }); };
  const stop = () => { running = false; timer?.stop(); timer = null; };
  const b = ctx.button("Pause", () => { if (running) { stop(); b.textContent = "Flow"; } else { start(); b.textContent = "Pause"; } });
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { dot.attr("r", 0).transition().duration(dur(ctx, 500)).delay((p) => p.route * 90 + p.j * 4).attr("r", 3.2); ctx.sound.whoosh(); start(); });
  return () => stop();
};
export default render;
