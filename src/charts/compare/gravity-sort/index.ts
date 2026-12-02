import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, num, hint, domainFor } from "../../../lib/kit";

type Row = { body: string; gravity: number };
type Physics = { unit: string; earth: number; drop: number };

const render: ChartRender = (ctx) => {
  const D = (ctx.data as Row[]).slice().sort((a, b) => b.gravity - a.gravity); // landing order
  // colour groups (kinds of world for the example) come from meta.hints; without them every ball shares one ink
  const KINDS = hint<string[]>(ctx, "groups") ?? [], KIND = hint<Record<string, number>>(ctx, "groupOf") ?? {};
  const f = num(ctx, "gravity"), top = d3.max(D, (d) => d.gravity) || 1;
  // the real-world notes (× Earth, a 10 m drop) only while the field is still in the hint's unit
  const ph = hint<Physics>(ctx, "physics"), PH = ph && ph.unit === f.unit ? ph : null;
  // K: px/s² per unit, scaled so the strongest ball always falls at the same pace (86 for the example's m/s²)
  // physics settings (meta.physics): gravity speeds every fall alike (the landing order is the data's), size the balls
  const P = ctx.physics(), W = 600, H = 400, floor = 330, r = 12 * P.size, y0 = 78, K = (1990 / top) * P.gravity;
  const x = d3.scaleLinear().domain(domainFor(ctx, D.map((d) => d.gravity), "gravity")).range([40, W - 30]);
  const g = ctx.svg(W, H);

  // where each ball comes to rest: on the floor at its value, or stacked on the balls that landed before it
  const placed: { x: number; y: number }[] = [];
  const balls = D.map((d, i) => { const bx = x(d.gravity); let by = floor - r, moved = true;
    for (let guard = 0; moved && guard < 40; guard++) { moved = false; for (const p of placed) { const dx = Math.abs(p.x - bx); if (dx * dx + (p.y - by) ** 2 < (2 * r - 0.5) ** 2) { by = p.y - Math.sqrt((2 * r) ** 2 - dx * dx); moved = true; } } }
    placed.push({ x: bx, y: by }); return { ...d, i, x: bx, y: by, a: Math.max(d.gravity, top * 0.02) * K, t10: PH ? Math.sqrt((2 * PH.drop) / d.gravity) : NaN }; });
  type Ball = (typeof balls)[number];

  // floor, axis, the release line
  g.append("line").attr("x1", 20).attr("x2", W - 10).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);
  axisX(g, x, floor + 6, 6, (v) => f.short(v));
  g.append("text").attr("class", "lab").attr("x", W - 30).attr("y", floor + 38).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(f.word);
  g.append("line").attr("x1", 20).attr("x2", W - 10).attr("y1", y0 - r - 4).attr("y2", y0 - r - 4).style("stroke", "var(--line)").attr("stroke-dasharray", "3 5");
  g.append("text").attr("class", "lab").attr("x", 20).attr("y", y0 - r - 10).style("font-size", "11px").style("fill", "var(--muted)").text("all released together from here");

  // legend
  const key = g.append("g").attr("transform", "translate(20,22)");
  KINDS.forEach((t, i) => { const k = key.append("g").attr("transform", `translate(${i * 120},0)`); k.append("circle").attr("r", 5).attr("cy", -4).style("fill", ctx.ink(i)); k.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });

  const ball = g.append("g").selectAll("g").data(balls).join("g").attr("transform", (b) => `translate(${b.x},${b.y})`);
  ball.append("circle").attr("r", r).style("fill", (b) => ctx.ink(KIND[b.body] ?? 0)).style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  ball.append("circle").attr("r", 3.2).attr("cx", -4).attr("cy", -4).style("fill", "var(--surface)").style("opacity", 0.35);
  const info = (b: Ball) => ({ label: `${b.body}, lands ${["1st", "2nd", "3rd"][b.i] ?? `${b.i + 1}th`}`, value: f(b.gravity), note: PH ? `${(b.gravity / PH.earth).toFixed(2)} × Earth · a ball dropped ${PH.drop} m lands in ${b.t10.toFixed(1)} s` : undefined });
  bind(ctx, ball, info, (b) => b.i);

  // labels: centred above each ball, lifted lane by lane until clear, with a leader line when lifted
  const boxes = balls.map((b) => ({ x0: b.x - r, x1: b.x + r, y0: b.y - r, y1: b.y + r }));
  const hit = (q: { x0: number; x1: number; y0: number; y1: number }) => boxes.some((p) => q.x0 < p.x1 && q.x1 > p.x0 && q.y0 < p.y1 && q.y1 > p.y0);
  const labs = g.append("g");
  balls.slice().sort((a, b) => a.x - b.x).forEach((b) => { const t = `${b.body} ${f.short(b.gravity)}`, w = t.length * 6.2 + 4;
    const near = balls.filter((o) => Math.abs(o.x - b.x) < w / 2 + r), base = Math.min(...near.map((o) => o.y)) - r - 6;
    const side = [{ x: b.x + r + 4, a: "start", q: { x0: b.x + r + 3, x1: b.x + r + 4 + w, y0: b.y - 6, y1: b.y + 6 } }, { x: b.x - r - 4, a: "end", q: { x0: b.x - r - 4 - w, x1: b.x - r - 3, y0: b.y - 6, y1: b.y + 6 } }].find((o) => !hit(o.q) && o.q.x0 > 0 && o.q.x1 < W);
    let lx = b.x, ly = b.y + 4, anchor = "middle";
    if (side) { boxes.push(side.q); lx = side.x; anchor = side.a; }
    else { for (let k = 0; k < 14; k++) { ly = base - k * 14; const q = { x0: b.x - w / 2, x1: b.x + w / 2, y0: ly - 10, y1: ly + 3 }; if (!hit(q)) { boxes.push(q); break; } }
      if (ly + 4 < b.y - r - 3) labs.append("line").attr("x1", b.x).attr("x2", b.x).attr("y1", ly + 3).attr("y2", b.y - r - 1).style("stroke", "var(--muted)").style("opacity", 0.6); }
    const tx = labs.append("text").attr("class", "lab").attr("x", lx).attr("y", ly).attr("text-anchor", anchor).style("font-size", "11px");
    tx.append("tspan").style("font-weight", 700).text(b.body); tx.append("tspan").attr("class", "v").attr("dx", 4).style("fill", "var(--muted)").text(f.short(b.gravity)); });

  ctx.play(balls.length, (i) => { ball.style("opacity", (_b, j) => (j === i ? 1 : 0.25)); ctx.detail(info(balls[i])); ctx.sound.plink(0.3 + (balls[i].gravity / top) * 0.77); }, balls.map((b) => b.body));

  // the drop: every ball falls from the same height under its own world's gravity
  let raf = 0;
  const drop = () => {
    cancelAnimationFrame(raf); labs.style("opacity", 0);
    const t0 = performance.now(), landed = new Uint8Array(balls.length), nodes = ball.nodes() as SVGGElement[];
    const frame = (now: number) => {
      const t = (now - t0) / 1000; let done = true;
      balls.forEach((b, i) => { const y = Math.min(b.y, y0 + 0.5 * b.a * t * t); nodes[i].setAttribute("transform", `translate(${b.x},${y.toFixed(1)})`);
        if (y >= b.y) { if (!landed[i]) { landed[i] = 1; ctx.sound.plink(0.3 + (b.gravity / top) * 0.77); ctx.detail(info(b)); } } else done = false; });
      if (done) { labs.transition().duration(400).style("opacity", 1); ctx.sound.chime(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  ctx.button("Drop again", () => { if (!ctx.reduced) drop(); });
  ctx.onEnter(drop);
  return () => cancelAnimationFrame(raf);
};
export default render;
