import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt, hint, domainFor, fillH } from "../../../lib/kit";

type D = { year?: number; births: number; deaths: number; history?: { year: number; births: number; deaths: number }[] };
const SEC = 365 * 24 * 3600;
const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);

const render: ChartRender = (ctx) => {
  const D = ctx.data as D, rb = D.births / SEC, rd = D.deaths / SEC;
  // phones (docs/mobile.md): a 340-wide drawing, the three counters closer and smaller, a taller field when there is height
  const h = D.history?.length ? D.history : null;
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, FH = narrow ? Math.max(150, fillH(ctx, W, 420) - (h ? 270 : 112)) : 150, H = h ? (narrow ? 270 : 230) + FH : 112 + FH, g = ctx.svg(W, H), rand = rng(11);
  // the counters' names: hints.in / hints.out / hints.net (Born, Died, More people in the example), else neutral words;
  // the small chart's lines: hints.names, else the key; its title: hints.history, else built from the two names
  const H0 = (k: string, alt: string) => String(hint<string>(ctx, k) ?? "") || alt, names = hint<Record<string, string>>(ctx, "names") ?? {};
  const line = (k: "births" | "deaths") => names[k] ?? k;
  const cols = [
    { key: H0("in", "In"), rate: rb, ink: ctx.ink(0), x: narrow ? 2 : 20 },
    { key: H0("out", "Out"), rate: rd, ink: ctx.ink(1), x: narrow ? 114 : 220 },
    { key: H0("net", "Net"), rate: rb - rd, ink: "var(--fg)", x: narrow ? 226 : 420 },
  ];
  const cg = g.append("g").selectAll("g").data(cols).join("g").attr("transform", (c) => `translate(${c.x},0)`);
  // a long name shrinks to fit its column
  const colW = narrow ? 110 : 180;
  cg.append("text").attr("class", "lab").attr("y", 20).style("font-size", (c) => `${Math.min(12, +(colW / (0.72 * c.key.length)).toFixed(1))}px`).style("font-weight", 600).style("fill", (c) => c.ink).text((c) => c.key.toUpperCase());
  const num = cg.append("text").attr("class", "big").attr("y", 66).style("font-size", narrow ? "30px" : "46px").style("fill", (c) => c.ink).text("0");
  cg.append("text").attr("class", "v").attr("y", 88).style("font-size", "11px").style("fill", "var(--muted)").text((c) => `${c.rate.toFixed(2)} a second`);
  bind(ctx, cg, (c) => ({ label: `${c.key}, ${D.year != null ? `${D.year} ` : ""}average`, value: `${c.rate.toFixed(2)} a second`, note: `${d3.format(",")(Math.round(c.rate * 86400))} a day, ${d3.format(",")(Math.round(c.rate * SEC))} a year` }));
  // the field: one dot per person
  const FY = 104;
  g.append("rect").attr("x", 0).attr("y", FY).attr("width", W).attr("height", FH).attr("rx", 12).style("fill", "var(--hl)");
  const field = g.append("g");
  const since = g.append("text").attr("class", "v").attr("x", W - 10).attr("y", FY + FH - 10).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)");
  // the small history chart (optional: without history the field takes its place)
  let lines: d3.Selection<SVGPathElement, unknown, null, undefined>[] = [];
  if (h) {
  const HY = FY + FH + 36, HH = narrow ? 96 : 66, x = d3.scaleLinear().domain(d3.extent(h, (r) => r.year) as [number, number]).range([40, W - 70]);
  const fh = numFmt(ctx, "history");
  const y = d3.scaleLinear().domain(domainFor(ctx, h.flatMap((r) => [r.births, r.deaths]), "history")).range([HY + HH, HY]);
  // tick labels in millions (or thousands, or as they are) to suit the data
  const top = y.domain()[1], div = top >= 1e7 ? 1e6 : top >= 1e4 ? 1e3 : 1, divName = div === 1e6 ? ", millions" : div === 1e3 ? ", thousands" : "";
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", HY - 10).style("font-size", "11px").text(`${H0("history", `${line("births").replace(/^./, (c) => c.toUpperCase())} and ${line("deaths")} per year`)}${divName}`);
  [0, top / 2, top].forEach((v) => { g.append("line").attr("x1", 40).attr("x2", W - 70).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--grid)"); g.append("text").attr("class", "v").attr("x", 34).attr("y", y(v) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(d3.format("~g")(+(v / div).toPrecision(3))); });
  lines = (["births", "deaths"] as const).map((k, i) => {
    const p = g.append("path").attr("d", d3.line<any>().x((r) => x(r.year)).y((r) => y(r[k]))(h)).style("fill", "none").style("stroke", ctx.ink(i)).attr("stroke-width", 2.5);
    const pts = g.append("g").selectAll("circle").data(h).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r[k])).attr("r", narrow ? 5 : 3.5).style("fill", ctx.ink(i));
    bind(ctx, pts, (r) => ({ label: `${r.year}`, value: `${fh(r[k])} (${line(k)})` }), () => i * 3);
    g.append("text").attr("class", "lab").attr("x", W - 64).attr("y", y(h[h.length - 1][k]) + 4).style("font-size", "11px").style("fill", ctx.ink(i)).text(line(k));
    return p; });
  [...new Set([h[0].year, h[Math.floor(h.length / 2)].year, h[h.length - 1].year])].forEach((yr) => g.append("text").attr("class", "v").attr("x", x(yr)).attr("y", HY + HH + (narrow ? 18 : 14)).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(yr));
  }
  // the clock
  // the clock never stops by itself, so it is silent (sound is for single moments) and has Pause
  let t0 = performance.now(), nb = 0, nd = 0, raf = 0, paused = 0;
  const add = (kind: 0 | 1) => {
    const c = field.append("circle").attr("cx", 10 + rand() * (W - 20)).attr("cy", FY + 10 + rand() * (FH - 30)).style("fill", ctx.ink(kind));
    if (ctx.reduced) c.attr("r", 4); else c.attr("r", 0).transition().duration(260).ease(d3.easeBackOut.overshoot(3)).attr("r", 4.5);
    const all = field.selectAll("circle"); if (all.size() > 260) all.filter((_d, i) => i === 0).remove();
  };
  const tick = (now: number) => {
    const s = (now - t0) / 1000, b = Math.floor(s * rb), d = Math.floor(s * rd);
    while (nb < b) { nb++; add(0); } while (nd < d) { nd++; add(1); }
    num.text((c, i) => d3.format(",")(i === 0 ? nb : i === 1 ? nd : nb - nd));
    since.text(`${Math.floor(s)} s since you arrived`);
    raf = requestAnimationFrame(tick);
  };
  let started = false;
  const start = () => { if (started) return; started = true; t0 = performance.now(); raf = requestAnimationFrame(tick); };
  const pause = ctx.button("Pause", (b) => { if (!started) return;
    if (paused) { t0 += performance.now() - paused; paused = 0; raf = requestAnimationFrame(tick); b.textContent = "Pause"; b.setAttribute("aria-pressed", "false"); }
    else { paused = performance.now(); cancelAnimationFrame(raf); b.textContent = "Resume"; b.setAttribute("aria-pressed", "true"); } }, false);
  ctx.button("Restart", () => { t0 = performance.now(); nb = 0; nd = 0; field.selectAll("*").remove(); if (paused) { paused = 0; pause.textContent = "Pause"; pause.setAttribute("aria-pressed", "false"); raf = requestAnimationFrame(tick); } start(); });
  ctx.onEnter(() => { lines.forEach((p) => { const len = (p.node() as SVGPathElement).getTotalLength(); p.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 1200)).attr("stroke-dashoffset", 0); }); start(); });
  // reduced motion never fires onEnter, so start the counters anyway: numbers changing is not motion
  if (ctx.reduced) start();
  return () => cancelAnimationFrame(raf);
};
export default render;
