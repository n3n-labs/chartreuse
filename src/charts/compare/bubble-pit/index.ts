import * as d3 from "d3";
import Matter from "matter-js";
import type { ChartRender } from "../../../lib/types";
import { bind, clip } from "../../../lib/kit";

type Row = { country: string; users: number; year: number };
type Data = { world: { year: number; users: number }; countries: Row[] };

const REGION: Record<string, number> = { China: 0, India: 0, Indonesia: 0, Pakistan: 0, Japan: 0, Bangladesh: 0, Vietnam: 0, Iran: 0, Philippines: 0, "United States": 1, Brazil: 1, Mexico: 1, Russia: 2, Germany: 2, Nigeria: 3, Egypt: 3 };
const REGIONS = ["Asia", "Americas", "Europe", "Africa"];
const bn = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)} bn` : `${Math.round(v / 1e6)} m`);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, C = D.countries, { Engine, Bodies, Composite, Body, Events, Sleeping } = Matter;
  const W = 600, H = 440, rim = 78, k = 2.55;
  const rOf = (u: number) => k * Math.sqrt(u / 1e6);
  const g = ctx.svg(W, H);

  const build = () => {
    const e = Engine.create({ enableSleeping: true });
    const st = { isStatic: true, friction: 0.1 };
    Composite.add(e.world, [Bodies.rectangle(W / 2, H + 37, W + 200, 80, st), Bodies.rectangle(-30, H / 2 - 200, 60, H + 400, st), Bodies.rectangle(W + 30, H / 2 - 200, 60, H + 400, st)]);
    const bodies = C.map((c, i) => Bodies.circle(70 + ((i * 137) % (W - 140)), -rOf(c.users) - i * 70, rOf(c.users), { restitution: 0.55, friction: 0.04, frictionAir: 0.012, density: 0.001 }));
    Composite.add(e.world, bodies);
    return { e, bodies };
  };
  // the resting frame: the same pit, settled ahead of time
  const pre = build(); for (let i = 0; i < 900; i++) Engine.update(pre.e, 1000 / 60);
  const rest = pre.bodies.map((b) => ({ x: b.position.x, y: b.position.y })); Engine.clear(pre.e);

  // pit walls and a header
  g.append("path").attr("d", `M3,${rim} L3,${H - 3} L${W - 3},${H - 3} L${W - 3},${rim}`).style("fill", "none").style("stroke", "var(--line)").attr("stroke-width", 4).attr("stroke-linecap", "round").attr("stroke-linejoin", "round");
  const sum = d3.sum(C, (c) => c.users);
  g.append("text").attr("class", "big").attr("x", 0).attr("y", 30).style("font-size", "28px").text(bn(sum).replace(" bn", " billion"));
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 48).style("font-size", "11.5px").text(`online in these 16 countries, of ${bn(D.world.users).replace(" bn", " billion")} worldwide in ${D.world.year}`);
  const key = g.append("g").attr("transform", `translate(${W - 290},26)`);
  REGIONS.forEach((t, i) => { const kk = key.append("g").attr("transform", `translate(${i * 74},0)`); kk.append("circle").attr("r", 5).attr("cy", -4).style("fill", ctx.ink(i)); kk.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });
  g.append("text").attr("class", "lab").attr("x", W).attr("y", 48).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("drag a bubble to shove the others");

  const bub = g.append("g").selectAll("g").data(C).join("g").attr("transform", (_c, i) => `translate(${rest[i].x},${rest[i].y})`);
  bub.append("circle").attr("r", (c) => rOf(c.users) - 1).style("fill", (c) => ctx.ink(REGION[c.country] ?? 0)).style("fill-opacity", 0.22).style("stroke", (c) => ctx.ink(REGION[c.country] ?? 0)).attr("stroke-width", 2);
  bub.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", (c) => (rOf(c.users) > 30 ? -2 : 4)).style("font-weight", 700).style("font-size", (c) => `${Math.min(14, Math.max(9, rOf(c.users) / 3.4))}px`)
    .text((c) => clip(c.country, Math.floor((2 * rOf(c.users)) / (Math.min(14, Math.max(9, rOf(c.users) / 3.4)) * 0.6))));
  bub.filter((c) => rOf(c.users) > 30).append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 13).style("font-size", (c) => `${Math.min(13, Math.max(9.5, rOf(c.users) / 4))}px`).text((c) => bn(c.users));
  const info = (c: Row) => ({ label: `${c.country}, ${c.year}`, value: `${bn(c.users)} internet users`, note: `${((c.users / D.world.users) * 100).toFixed(1)}% of the world's users` });
  bind(ctx, bub, info, (c) => C.indexOf(c));
  ctx.play(C.length, (i) => { bub.style("opacity", (_c, j) => (j === i ? 1 : 0.3)); ctx.detail(info(C[i])); ctx.sound.tick(); }, C.map((c) => c.country));

  // the live pit: Matter.js, woken by a drop or a drag, asleep when still
  let raf = 0, world: ReturnType<typeof build> | null = null, dragging = -1, lastPlink = 0;
  const nodes = bub.nodes() as SVGGElement[];
  const loop = () => {
    if (!world) return; Engine.update(world.e, 1000 / 60);
    world.bodies.forEach((b, i) => nodes[i].setAttribute("transform", `translate(${b.position.x.toFixed(1)},${b.position.y.toFixed(1)})`));
    if (dragging < 0 && world.bodies.every((b) => b.isSleeping)) { raf = 0; return; }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf && world) raf = requestAnimationFrame(loop); };
  const start = (fromRest: boolean) => {
    cancelAnimationFrame(raf); raf = 0; if (world) Engine.clear(world.e);
    world = build();
    if (fromRest) world.bodies.forEach((b, i) => Body.setPosition(b, rest[i]));
    Events.on(world.e, "collisionStart", (ev) => { const now = performance.now(); if (now - lastPlink < 70) return;
      const p = ev.pairs.find((q) => !q.bodyA.isStatic && !q.bodyB.isStatic); if (!p) return; const v = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (v > 1.5) { lastPlink = now; ctx.sound.plink(Math.min(1, v / 12)); } });
    wake();
  };
  start(true);
  let last = { x: 0, y: 0 };
  bub.call(d3.drag<SVGGElement, Row>()
    .on("start", (ev, c) => { if (!world) start(true); dragging = C.indexOf(c); last = { x: ev.x, y: ev.y }; world!.bodies.forEach((b) => Sleeping.set(b, false)); ctx.sound.pop(dragging); wake(); })
    .on("drag", (ev) => { if (!world || dragging < 0) return; const b = world.bodies[dragging], x = Math.max(b.circleRadius!, Math.min(W - b.circleRadius!, ev.x)), y = Math.min(H - b.circleRadius!, ev.y);
      Body.setVelocity(b, { x: (x - last.x) * 0.8, y: (y - last.y) * 0.8 }); Body.setPosition(b, { x, y }); last = { x, y }; })
    .on("end", () => { dragging = -1; wake(); }) as any);
  ctx.onEnter(() => { start(false); ctx.sound.whoosh(); });
  ctx.button("Drop again", () => { if (!ctx.reduced) start(false); });
  return () => { cancelAnimationFrame(raf); if (world) Engine.clear(world.e); world = null; };
};
export default render;
