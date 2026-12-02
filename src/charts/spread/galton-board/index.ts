import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, num, impact, trails, spinner } from "../../../lib/kit";

type Row = { country: string; value: number };
type Data = { year: number; countries: Row[] };

const render: ChartRender = (ctx) => {
  // physics settings (meta.physics): gravity speeds the drop, restitution is the hop off each peg, size the balls, seed the order
  const P = ctx.physics({ seed: 23, restitution: 0.5 }), D = ctx.data as Data, rand = P.rand, hop = 7 * (P.restitution / 0.5) ** 2, tk = 1 / Math.sqrt(P.gravity);
  const f = num(ctx, "value");
  // bins of a round width giving about 17 bins across the data (two years for the example)
  const vmin = d3.min(D.countries, (c) => c.value)!, vmax = d3.max(D.countries, (c) => c.value)!;
  const st = d3.tickStep(vmin, vmax, 17) || 1, lo = st * Math.floor(vmin / st), hi = st * Math.ceil((vmax + st * 0.005) / st);
  const n = Math.max(2, Math.round((hi - lo) / st)), rows = n - 1; // n bins; n-1 rows of pegs
  const edge = (b: number) => lo + b * st, binLab = (b: number) => `${f.short(edge(b))}–${f.short(edge(b + 1))}`;
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the notes under the axis on their own lines
  const W = narrow ? 340 : 600, H = narrow ? 488 : 470, x0 = narrow ? 14 : 40, bw = (W - 2 * x0) / n, cx = x0 + (n / 2) * bw, py0 = 30, dy = 14, binTop = py0 + rows * dy + 14, floor = 404, r = 3.3 * P.size;
  const g = ctx.svg(W, H);
  const binOf = (v: number) => Math.max(0, Math.min(n - 1, Math.floor((v - lo) / st)));
  const x = d3.scaleLinear().domain([lo, hi]).range([x0, W - x0]);

  // a random drop order; each ball's path makes exactly as many right turns as its bin needs
  const order = d3.shuffle(D.countries.slice(), rand as any);
  const fill = new Array(n).fill(0), per = Math.max(1, Math.floor((bw - 2) / (2 * r)));
  const balls = order.map((c, i) => { const b = binOf(c.value), turns = d3.shuffle(d3.range(rows).map((k) => k < b), rand as any), slot = fill[b]++;
    return { ...c, i, b, turns, fx: x0 + b * bw + bw / 2 + ((slot % per) - (per - 1) / 2) * 2 * r, fy: floor - r - Math.floor(slot / per) * 2 * r * 0.95 }; });
  type Ball = (typeof balls)[number];

  // pegs, bins, floor
  const pegs = g.append("g");
  for (let j = 0; j < rows; j++) for (let m = 0; m <= j; m++) pegs.append("circle").attr("cx", cx + (m - j / 2) * bw).attr("cy", py0 + j * dy).attr("r", 2.2).style("fill", "var(--muted)").style("opacity", 0.45);
  d3.range(n + 1).forEach((i) => g.append("line").attr("x1", x0 + i * bw).attr("x2", x0 + i * bw).attr("y1", binTop).attr("y2", floor).style("stroke", "var(--line)").attr("stroke-width", 1.5));
  g.append("line").attr("x1", x0).attr("x2", W - x0).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);
  axisX(g, x, floor + 6, 8, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", narrow ? x0 : W - x0).attr("y", floor + 40).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px").style("fill", "var(--muted)").text((f.field as { description?: string } | undefined)?.description ?? f.word);

  // the median, a dashed line through the bins
  const med = d3.median(D.countries, (c) => c.value)!;
  g.append("line").attr("x1", x(med)).attr("x2", x(med)).attr("y1", binTop - 8).attr("y2", floor).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  g.append("text").attr("class", "v").attr("x", x(med) + 5).attr("y", binTop - 2).style("font-size", "11px").text(`median ${f.short(med)}`);

  // the extremes, named
  const lowest = d3.least(D.countries, (c) => c.value)!, highest = d3.greatest(D.countries, (c) => c.value)!;
  g.append("text").attr("class", "lab").attr("x", x0).attr("y", floor + (narrow ? 58 : 40)).style("font-size", "11px").text(`Lowest: ${lowest.country} ${f.short(lowest.value)}`);
  g.append("text").attr("class", "lab").attr("x", x0).attr("y", floor + (narrow ? 74 : 55)).style("font-size", "11px").text(`Highest: ${highest.country} ${f.short(highest.value)}`);

  // bins as hover targets
  const binData = d3.range(n).map((b) => ({ b, list: D.countries.filter((c) => binOf(c.value) === b) }));
  const hit = g.append("g").selectAll("rect").data(binData).join("rect").attr("x", (d) => x0 + d.b * bw).attr("y", binTop).attr("width", bw).attr("height", floor - binTop).style("fill", "transparent");
  bind(ctx, hit, (d) => ({ label: `${binLab(d.b)}${f.word ? " " + f.word : ""}`, value: `${d.list.length} ${d.list.length === 1 ? "country" : "countries"}`, note: d.list.slice(0, 4).map((c) => c.country).join(", ") + (d.list.length > 4 ? "…" : "") }), (d) => d.b);

  // Toy box (ctx.feel.toy): the balls take the theme's inks bin by bin (the colour encodes nothing else here)
  const layer = g.append("g"), dots = layer.selectAll("circle").data(balls).join("circle").attr("cx", (b) => b.fx).attr("cy", (b) => b.fy).attr("r", r - 0.2).style("fill", (b) => (ctx.feel.toy ? ctx.ink(b.b) : ctx.ink(0))).style("stroke", "var(--surface)").attr("stroke-width", 0.6);
  bind(ctx, dots, (b: Ball) => ({ label: b.country, value: f(b.value), note: `${D.year}` }), (b) => b.b);
  const nodes = dots.nodes() as SVGCircleElement[];
  // feel: spin, trails, squash on each peg and on landing; bounciness above 0.5 bounces the ball on its pile before it rests
  const spin = spinner(dots, r - 0.2, P.spin), tr = trails(layer, P.trails, r * 1.2, "var(--muted)");
  const bounce = Math.max(0, P.restitution - 0.5), bT = 1040 * tk * bounce, bH = 70 * bounce, nb = 2 + Math.round(bounce * 6);

  ctx.play(n, (i) => { dots.style("opacity", (b) => (b.b === i ? 1 : 0.18)); const d = binData[i]; ctx.detail({ label: `${binLab(i)}${f.word ? " " + f.word : ""}`, value: `${d.list.length} countries`, note: d.list.map((c) => c.country).slice(0, 6).join(", ") }); }, binData.map((d) => binLab(d.b)));

  // the drop: each ball bounces down the pegs on its own path, then falls onto its pile
  let raf = 0;
  const drop = () => {
    cancelAnimationFrame(raf); dots.style("opacity", 0);
    const gap = 26 * tk, rowT = 62 * tk, fallT = 260 * tk, t0 = performance.now(), landed = new Uint8Array(balls.length);
    // sound: a bead click on each peg (placed left to right in stereo), a settle as each ball lands (duller as its bin fills),
    // and a soft rolling texture while balls are moving
    const touch = new Uint8Array(balls.length), turn = new Float64Array(balls.length), px = balls.map((b) => b.fx); tr.clear();
    const row = new Int8Array(balls.length).fill(-1), inBin = new Array(n).fill(0), most = Math.max(1, ...binData.map((d) => d.list.length));
    const at = (b: Ball, t: number): [number, number] | null => {
      const u = t - b.i * gap; if (u < 0) return null;
      const k = Math.floor(u / rowT);
      if (k < rows) { let R = 0; for (let j = 0; j < k; j++) R += +b.turns[j]; const f = (u - k * rowT) / rowT, xa = cx + (R - k / 2) * bw, xb = cx + (R + +b.turns[k] - (k + 1) / 2) * bw;
        return [xa + (xb - xa) * f, py0 - 5 + k * dy + dy * f - Math.sin(Math.PI * f) * hop]; }
      const f = Math.min(1, (u - rows * rowT) / fallT), xs = cx + (b.b - rows / 2) * bw, ys = py0 - 5 + rows * dy;
      const v = bT ? Math.min(1, Math.max(0, (u - rows * rowT - fallT) / bT)) : 1; // hops on the pile, each lower than the last
      return [xs + (b.fx - xs) * f, ys + (b.fy - ys) * f * f - bH * Math.abs(Math.sin(Math.PI * nb * v)) * (1 - v) ** 2];
    };
    const frame = (now: number) => {
      const t = now - t0; let done = true;
      let moving = 0, sx = 0;
      balls.forEach((b, i) => { const p = at(b, t); if (!p) { done = false; return; } const el = nodes[i]; el.style.opacity = "1"; el.setAttribute("cx", p[0].toFixed(1)); el.setAttribute("cy", p[1].toFixed(1));
        turn[i] += (p[0] - px[i]) / r; px[i] = p[0]; spin(el, turn[i]);
        const k = Math.floor((t - b.i * gap) / rowT); if (k < rows && k > row[i]) { row[i] = k; ctx.sound.land(0.25 + 0.3 * (k / rows), { x: p[0] / W }); impact(ctx, el, 0.35, 90); }
        if (!touch[i] && t - b.i * gap >= rows * rowT + fallT) { touch[i] = 1; impact(ctx, el, 0.9, 90); }
        if (t - b.i * gap >= rows * rowT + fallT + bT) { if (!landed[i]) { landed[i] = 1; inBin[b.b]++; ctx.sound.land(0.6, { x: p[0] / W, settle: true, fill: (inBin[b.b] - 1) / most }); } } else { done = false; moving++; sx += p[0]; tr.add(i, p[0], p[1]); } });
      tr.draw();
      if (moving) ctx.sound.roll(Math.min(1, moving / 14), sx / moving / W);
      if (done) { tr.clear(); ctx.sound.done(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  ctx.button("Drop again", () => { if (!ctx.reduced) drop(); });
  ctx.onEnter(drop);
  return () => cancelAnimationFrame(raf);
};
export default render;
