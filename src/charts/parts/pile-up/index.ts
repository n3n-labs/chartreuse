import * as d3 from "d3";
import Matter from "matter-js";
import type { ChartRender } from "../../../lib/types";
import { bind, num , edge } from "../../../lib/kit";

type Group = { name: string; objects: number };
type Data = { year: number; world: number; scope?: string; groups: Group[]; past: { year: number; world: number }[] };

// the chart's own physics; the look's physics settings (meta.physics) change them. count: more or fewer blocks for the same total
const OWN = { seed: 7, restitution: 0.12, friction: 1, drag: 0.04 };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, G = D.groups,
    // where the total counts (the example: "worldwide"); from the data, so other rows never inherit the example's word
    SCOPE = typeof D.scope === "string" ? D.scope.trim().slice(0, 40) : "", WORLD = /^(world|worldwide|globally|global)$/i.test(SCOPE), { Engine, Bodies, Composite, Events } = Matter;
  // phones (docs/mobile.md): a 340-wide drawing, narrower trays, every other tray's name a line lower so neighbours never touch
  const PH = ctx.physics(OWN), narrow = ctx.width < 520, W = narrow ? 340 : 600, floor = 300, s = 9 * PH.size, Z0 = narrow ? 110 : 250, H = narrow ? 420 : 376;
  const zw = G.map((_g, i) => (i === 0 ? Z0 : (W - Z0) / (G.length - 1))), zx: number[] = []; zw.reduce((a, w) => (zx.push(a + w / 2), a + w), 0);
  const f = num(ctx, "objects"), tot = d3.sum(G, (x) => x.objects) || 1;
  // one block is a nice round amount that keeps the pile near 240 blocks (20 objects in the example)
  const PER = ([1, 2, 5].flatMap((m) => d3.range(-6, 13).map((e) => m * 10 ** e)).sort((a, b) => a - b).find((p) => tot / p <= 240) ?? tot / 240) / PH.count;
  const counts = G.map((x) => Math.max(1, Math.round(x.objects / PER)));
  const colour = (i: number) => (i === G.length - 1 ? ctx.rest : ctx.ink(i));

  // one world, built the same way every time, so the live drop ends where the resting frame is drawn
  const world = () => {
    const e = Engine.create({ enableSleeping: true, positionIterations: 10 }), rand = ctx.physics(OWN).rand;
    e.gravity.y = PH.gravity;
    Composite.add(e.world, [Bodies.rectangle(W / 2, floor + 40, W + 200, 80, { isStatic: true, friction: 1 }), ...[0, ...zw.map((_w, i) => zx[i] + zw[i] / 2)].map((x) => Bodies.rectangle(x, floor - 14, 6, 28, { isStatic: true, friction: 1 }))]);
    const bodies: { b: Matter.Body; gi: number }[] = [], spawned = G.map(() => 0);
    const step = (f: number) => { if (f % 3 === 0) counts.forEach((c, i) => { if (spawned[i] < c) { const b = Bodies.rectangle(zx[i] + (rand() - 0.5) * 8, -10 - rand() * 10, s, s, { friction: PH.friction, frictionStatic: 10, frictionAir: PH.drag, restitution: PH.restitution, slop: 0.01, angle: rand() * Math.PI, chamfer: { radius: 1.5 } }); Composite.add(e.world, b); bodies.push({ b, gi: i }); spawned[i]++; } });
      Engine.update(e, 1000 / 60); return spawned.every((v, i) => v === counts[i]) && bodies.every((x) => x.b.isSleeping); };
    return { e, bodies, step };
  };
  const pre = world(); for (let f = 0; f < 1500 && !pre.step(f); f++);
  const rest = pre.bodies.map((x) => ({ gi: x.gi, x: x.b.position.x, y: x.b.position.y, a: x.b.angle })); Engine.clear(pre.e);

  const g = ctx.svg(W, H);
  // trays and floor
  [0, ...zw.map((_w, i) => zx[i] + zw[i] / 2)].forEach((x) => g.append("line").attr("x1", x).attr("x2", x).attr("y1", floor - 26).attr("y2", floor).style("stroke", "var(--line)").attr("stroke-width", 4).attr("stroke-linecap", "round"));
  g.append("line").attr("x1", 0).attr("x2", W).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);
  // blocks: a little satellite each, a body with a panel line
  const tf = (p: { x: number; y: number; a: number }) => `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${((p.a * 180) / Math.PI).toFixed(1)})`;
  const blk = g.append("g").selectAll("g").data(rest).join("g").attr("transform", tf);
  blk.append("rect").attr("x", -s / 2).attr("y", -s / 2).attr("width", s).attr("height", s).attr("rx", 1.5).style("fill", (p) => colour(p.gi));
  blk.append("line").attr("x1", -s / 2 + 1.5).attr("x2", s / 2 - 1.5).style("stroke", edge).attr("stroke-width", 1).style("opacity", 0.7);
  const nodes = blk.nodes() as SVGGElement[];
  const info = (i: number) => ({ label: `${G[i].name}, ${D.year}`, value: f(G[i].objects), note: `${((G[i].objects / (D.world || tot)) * 100).toFixed(1)}% of ${WORLD ? "the world's" : "the total"} ${f.short(D.world)}` });
  bind(ctx, blk, (p) => info(p.gi), (p) => p.gi);

  // names and counts under the trays
  const lab = g.append("g").selectAll("g").data(G).join("g").attr("transform", (_x, i) => `translate(${zx[i]},${floor + 20 + (narrow && i % 2 ? 40 : 0)})`);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-weight", 600).style("font-size", "11.5px").each(function (x) { const t = d3.select(this), w = x.name.split(" ");
    if (w.length > 1 && x.name.length > 9) { t.append("tspan").attr("x", 0).text(w[0]); t.append("tspan").attr("x", 0).attr("dy", 13).text(w.slice(1).join(" ")); } else t.text(x.name); });
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (x) => (x.name.split(" ").length > 1 && x.name.length > 9 ? 32 : 18)).style("font-size", "12px").style("fill", (_x, i) => (i === G.length - 1 ? "var(--muted)" : colour(i))).style("font-weight", 700).text((x) => f.short(x.objects));
  bind(ctx, lab, (x) => info(G.indexOf(x)), (x) => G.indexOf(x));

  // headline numbers and a key
  g.append("text").attr("class", "big").attr("x", 0).attr("y", 32).style("font-size", "30px").text(f.short(D.world));
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 50).style("font-size", "11.5px").text(`${f.word ? `${f.word} ` : ""}in ${D.year}${SCOPE ? `, ${SCOPE}` : ""}`);
  const key = g.append("g").attr("transform", "translate(0,72)");
  key.append("rect").attr("width", s).attr("height", s).attr("rx", 1.5).attr("y", -8).style("fill", "var(--muted)");
  key.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").style("fill", "var(--muted)").text(`= ${f(PER)}`);

  // the decade before: world launches per year, small bars at top right
  const P = D.past, bx = d3.scaleBand().domain(P.map((p) => `${p.year}`)).range([W - (narrow ? 130 : 200), W]).padding(0.25), by = d3.scaleLinear().domain([0, d3.max(P, (p) => p.world)!]).range([70, 14]);
  const bars = g.append("g").selectAll("rect").data(P).join("rect").attr("x", (p) => bx(`${p.year}`)!).attr("width", bx.bandwidth()).attr("y", (p) => by(p.world)).attr("height", (p) => 70 - by(p.world)).attr("rx", 1.5).style("fill", (p) => (p.year === D.year ? ctx.ink(0) : ctx.rest));
  bind(ctx, bars, (p) => ({ label: `${p.year}`, value: f(p.world), note: "whole world" }));
  g.append("text").attr("class", "v").attr("x", W - (narrow ? 130 : 200)).attr("y", 84).style("font-size", "10px").style("fill", "var(--muted)").text(`${P[0].year}`);
  g.append("text").attr("class", "v").attr("x", W).attr("y", 84).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(`${P[P.length - 1].year}`);


  // the live drop: replay the same world frame by frame
  let raf = 0, live: ReturnType<typeof world> | null = null;
  const pos = rest.map((p) => ({ ...p })); // where each block is drawn now (the drop spills over trays and off the edges, on purpose)
  const drop = () => {
    cancelAnimationFrame(raf); if (live) Engine.clear(live.e); blk.interrupt();
    const w = (live = world()); blk.style("opacity", 0); let f = 0, lastLand = -1e9;
    // a landing sound per real impact, pitch and loudness from the impact speed; at most one every 60 ms
    Events.on(w.e, "collisionStart", (ev) => { const now = performance.now(); if (now - lastLand < 60) return; let v = 0;
      for (const p of ev.pairs) v = Math.max(v, Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y));
      if (v > 1) { lastLand = now; ctx.sound.land(Math.min(1, v / 10)); } });
    const frame = () => {
      const done = w.step(f++);
      const put = (x: { b: Matter.Body }, i: number) => { pos[i] = { gi: pos[i].gi, x: x.b.position.x, y: x.b.position.y, a: x.b.angle }; nodes[i]?.setAttribute("transform", tf(pos[i])); };
      w.bodies.forEach((x, i) => { const el = nodes[i]; if (!el || x.b.isSleeping) return; el.style.opacity = x.b.position.y < 100 ? "0" : "1"; put(x, i); });
      if (done || f > 1500) { w.bodies.forEach((x, i) => { const el = nodes[i]; if (el) { el.style.opacity = "1"; put(x, i); } }); Engine.clear(w.e); live = null; ctx.sound.done(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  // Clean up: every block slides into its own tray, squared off in neat rows from the floor up (blocks that fell off come back)
  const tidy = rest.map((p, i) => { const k = rest.slice(0, i).filter((q) => q.gi === p.gi).length, gap = s + 1.2, cols = Math.max(1, Math.floor((zw[p.gi] - 10) / gap));
    return { gi: p.gi, x: zx[p.gi] - (cols * gap) / 2 + ((k % cols) + 0.5) * gap, y: floor - s / 2 - 1 - Math.floor(k / cols) * gap, a: 0 }; });
  const cleanUp = () => {
    cancelAnimationFrame(raf); if (live) { Engine.clear(live.e); live = null; }
    let left = tidy.length; const t = ctx.reduced ? 0 : 650, rows = (p: { y: number }) => Math.round((floor - p.y) / (s + 1.2));
    blk.interrupt().style("opacity", 1).transition().duration(t).delay((_p, i) => (t ? Math.min(rows(tidy[i]) * 40 + (i % 7) * 12, 500) : 0)).ease(d3.easeCubicInOut)
      .attrTween("transform", (_p, i) => { const a = { ...pos[i] }, b = tidy[i]; const da = ((b.a - a.a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; // the shortest turn
        return (u: number) => { pos[i] = { gi: b.gi, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, a: a.a + da * u }; return tf(pos[i]); }; })
      .on("end", () => { if (--left === 0) ctx.sound.done(); });
  };
  ctx.button("Drop again", () => { if (!ctx.reduced) drop(); });
  ctx.button("Clean up", cleanUp);
  ctx.onEnter(drop);
  return () => { cancelAnimationFrame(raf); if (live) Engine.clear(live.e); };
};
export default render;
