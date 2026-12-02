import * as d3 from "d3";
import Matter from "matter-js";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, num, hint, fillH } from "../../../lib/kit";

type Row = { country: string; users: number; year: number };
type Data = { world: { year: number; users: number }; countries: Row[] };


const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, C = D.countries, { Engine, Bodies, Composite, Body, Events, Sleeping } = Matter;
  // phones (docs/mobile.md): a 340-wide pit, taller to fill the height, with the header on three short lines; a bubble
  // names itself only when its name fits at 11 px, the rest are read by tapping
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 470, 640) : 440, rim = narrow ? 118 : 78;
  // colour groups (regions for the example) come from meta.hints; without them every bubble shares one ink
  const REGIONS = hint<string[]>(ctx, "groups") ?? [], REGION = hint<Record<string, number>>(ctx, "groupOf") ?? {};
  const f = num(ctx, "users"), sum = d3.sum(C, (c) => c.users) || 1, share = (v: number) => (v / D.world.users) * 100;
  // bubble area is a share of the total, so the pit fills the same way at any magnitude
  const rOf = (u: number) => 163.5 * (narrow ? 1.3 : 1) * Math.sqrt(((W - 6) * (H - rim)) / (594 * 362)) * Math.sqrt(Math.max(0, u) / sum);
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
  g.append("text").attr("class", "big").attr("x", 0).attr("y", 30).style("font-size", "28px").text(f(sum));
  (narrow ? [`in these ${C.length} countries,`, `of ${f(D.world.users)} worldwide in ${D.world.year}`] : [`in these ${C.length} countries, of ${f(D.world.users)} worldwide in ${D.world.year}`])
    .forEach((t, j) => g.append("text").attr("class", "lab").attr("x", narrow && j ? 0 : 0).attr("y", 48 + j * 15).style("font-size", "11.5px").text(t));
  const key = g.append("g").attr("transform", narrow ? "translate(4,96)" : `translate(${W - 290},26)`);
  REGIONS.forEach((t, i) => { const kk = key.append("g").attr("transform", `translate(${i * 74},0)`); kk.append("circle").attr("r", 5).attr("cy", -4).style("fill", ctx.ink(i)); kk.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });
  if (!narrow) g.append("text").attr("class", "lab").attr("x", W).attr("y", 48).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("drag a bubble to shove the others");

  const bub = g.append("g").selectAll("g").data(C).join("g").attr("transform", (_c, i) => `translate(${rest[i].x},${rest[i].y})`);
  bub.append("circle").attr("r", (c) => rOf(c.users) - 1).style("fill", (c) => ctx.ink(REGION[c.country] ?? 0)).style("fill-opacity", 0.22).style("stroke", (c) => ctx.ink(REGION[c.country] ?? 0)).attr("stroke-width", 2);
  const fits = (c: Row) => !narrow || 2 * rOf(c.users) - 6 >= c.country.length * 6.8;
  bub.filter(fits).append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", (c) => (rOf(c.users) > 30 ? -2 : 4)).style("font-weight", 700).style("font-size", (c) => `${Math.min(14, Math.max(9, rOf(c.users) / 3.4))}px`)
    .text((c) => clip(c.country, Math.floor((2 * rOf(c.users)) / (Math.min(14, Math.max(9, rOf(c.users) / 3.4)) * 0.6))));
  bub.filter((c) => rOf(c.users) > 30 && fits(c)).append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 13).style("font-size", (c) => `${Math.min(13, Math.max(9.5, rOf(c.users) / 4))}px`).text((c) => f.short(c.users));
  const info = (c: Row) => ({ label: `${c.country}, ${c.year}`, value: f(c.users), note: f.format === "percent" ? undefined : `${share(c.users).toFixed(1)} of every 100 worldwide` });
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
      const p = ev.pairs.find((q) => !q.bodyA.isStatic && !q.bodyB.isStatic); if (!p) return; const v = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (v > 1.5) { lastPlink = now; ctx.sound.land(Math.min(1, v / 12)); } });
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
