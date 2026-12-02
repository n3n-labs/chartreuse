import * as d3 from "d3";
import Matter from "matter-js";
import type { ChartRender } from "../../../lib/types";
import { bind, impact, trails, spinner, settleInto } from "../../../lib/kit";

// [name, award year, category index, gender: w | m | o (organisation)]
type Laureate = [string, number, number, string];
type Data = { categories: string[]; laureates: Laureate[] };

// the chart's own physics; the look's physics settings (meta.physics) change them
const OWN = { seed: 11, restitution: 0.25, friction: 0.02, drag: 0.012 };
const GENDER: Record<string, string> = { w: "Woman", m: "Man", o: "Organisation" };
const SHORT = ["Physics", "Chemistry", "Medicine", "Literature", "Peace", "Economics"];

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, L = D.laureates.slice().sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  // phones (docs/mobile.md): a 340-wide drawing with smaller balls and taller bins, short names, women on two lines
  const P = ctx.physics(OWN), narrow = ctx.width < 520, W = narrow ? 340 : 600, bw = W / 6, r0 = narrow ? 3.3 : 4.8, r = r0 * P.size, pad = narrow ? 4 : 7, top = 64;
  const most = d3.max(d3.rollup(L, (v) => v.length, (l) => l[2]).values()) || 1, prN = Math.floor((bw - pad * 2 - r0) / (2 * r0));
  // bigger balls (physics size above 1): the bins grow to the height the fullest pile settles to
  const floor = Math.max(narrow ? Math.max(300, top + 30 + Math.ceil(most / prN) * r0 * Math.sqrt(3) * 1.12) : 384, P.size > 1 ? top + 30 + (most * Math.PI * r * r) / (bw * 0.95) : 0), H = floor + 86;
  const g = ctx.svg(W, H), { Engine, Bodies, Composite, Events } = Matter;
  const fill = (l: Laureate) => (l[3] === "w" ? ctx.ink(0) : l[3] === "o" ? ctx.ink(1) : ctx.rest);

  // the resting frame: each bin hex-packed in award order, oldest at the bottom
  const perRow = Math.floor((bw - pad * 2 - r) / (2 * r)), filled = [0, 0, 0, 0, 0, 0];
  const rest = L.map((l) => { const k = filled[l[2]]++, row = Math.floor(k / perRow), col = k % perRow;
    return { x: l[2] * bw + pad + r + col * 2 * r + (row % 2 ? r : 0), y: floor - r - row * r * Math.sqrt(3) }; });

  // bins
  const bins = g.append("g");
  d3.range(7).forEach((i) => bins.append("line").attr("x1", i * bw).attr("x2", i * bw).attr("y1", top - 10).attr("y2", floor).style("stroke", "var(--line)").attr("stroke-width", 2).attr("stroke-linecap", "round"));
  bins.append("line").attr("x1", 0).attr("x2", W).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);

  // the balls
  const layer = g.append("g"), dots = layer.selectAll("circle").data(L).join("circle").attr("cx", (_l, i) => rest[i].x).attr("cy", (_l, i) => rest[i].y).attr("r", r - 0.3).style("fill", fill);
  const nodes = dots.nodes() as SVGCircleElement[];
  // feel (src/lib/feel.ts): a turning stripe (spin), streaks behind moving balls (trails), squash on impact; after the drop the
  // balls spring into their exact packed places, bottom row first
  const spin = spinner(dots, r - 0.3, P.spin), tr = trails(layer, P.trails, r * 1.3, "var(--muted)"), lastSq = new Float64Array(L.length).fill(-1e9);
  bind(ctx, dots, (l) => ({ label: l[0], value: `${D.categories[l[2]]}, ${l[1]}`, note: GENDER[l[3]] }), (l) => l[2]);

  // labels under each bin: name, total, women
  const stats = D.categories.map((c, i) => { const s = L.filter((l) => l[2] === i); return { c, i, n: s.length, w: s.filter((l) => l[3] === "w").length, o: s.filter((l) => l[3] === "o").length }; });
  const lab = g.append("g").selectAll("g").data(stats).join("g").attr("transform", (s) => `translate(${s.i * bw + bw / 2},${floor + 20})`);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-weight", 600).style("font-size", "12px").text((s) => (narrow ? SHORT[s.i].slice(0, 5).replace(/^(Physi|Chemi|Medic|Liter|Econo)$/, (m) => m.slice(0, 4) + ".") : SHORT[s.i]));
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 18).style("font-size", "12px").text((s) => `${s.n}`);
  lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 34).style("font-size", "11px").style("fill", ctx.ink(0)).text((s) => (narrow ? `${s.w} ♀` : `${s.w} ${s.w === 1 ? "woman" : "women"}`));
  lab.filter((s) => s.o > 0).append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 49).style("font-size", "11px").style("fill", ctx.ink(1)).text((s) => (narrow ? `${s.o} org` : `${s.o} orgs`));
  bind(ctx, lab, (s) => ({ label: s.c, value: `${s.n} laureates`, note: `${s.w} women, ${s.n - s.w - s.o} men${s.o ? `, ${s.o} organisations` : ""}` }), (s) => s.i);

  // legend and the year counter
  const key = g.append("g").attr("transform", "translate(2,18)");
  [["Women", ctx.ink(0)], ["Men", ctx.rest], ["Organisations", ctx.ink(1)]].forEach(([t, c], i) => { const k = key.append("g").attr("transform", narrow ? `translate(${(i % 2) * 70},${Math.floor(i / 2) * 18})` : `translate(${i * 78},0)`);
    k.append("circle").attr("r", 5).attr("cy", -4).style("fill", c); k.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11.5px").text(t); });
  const yr = g.append("text").attr("class", "big").attr("x", W - 2).attr("y", 30).attr("text-anchor", "end").style("font-size", "26px").text(`${L[0][1]}–${L[L.length - 1][1]}`);
  g.append("text").attr("class", "lab").attr("x", W - 2).attr("y", 46).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text("one ball per laureate");

  // Play: decade by decade
  const decades = d3.range(Math.floor(L[0][1] / 10) * 10, L[L.length - 1][1] + 1, 10);
  ctx.play(decades.length, (i) => { const end = decades[i] + 9; dots.style("opacity", (l) => (l[1] <= end ? 1 : 0.1)); yr.text(`${decades[0]}–${Math.min(end, L[L.length - 1][1])}`);
    const s = L.filter((l) => l[1] <= end); ctx.detail({ label: `Up to ${Math.min(end, L[L.length - 1][1])}`, value: `${s.length} laureates`, note: `${s.filter((l) => l[3] === "w").length} of them women` }); ctx.sound.tick(); }, decades.map((d) => `${d}s`));

  // the drop: a real Matter.js simulation, balls released in award order
  let raf = 0, eng: Matter.Engine | null = null, run = 0, dead = false;
  const drop = () => {
    cancelAnimationFrame(raf); if (eng) Engine.clear(eng); const me = ++run; tr.clear();
    const e = (eng = Engine.create({ enableSleeping: true, positionIterations: 8 })), rand = ctx.physics(OWN).rand;
    e.gravity.y = P.gravity;
    const wall = (x: number, y: number, w: number, h: number) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.2 });
    Composite.add(e.world, [wall(W / 2, floor + 40, W + 40, 80), ...d3.range(7).map((i) => (i % 6 ? wall(i * bw, (top - 400 + floor) / 2, 8, floor - top + 400) : wall(i ? W + 16 : -16, (top - 400 + floor) / 2, 40, floor - top + 400)))]); // tall, thick outer walls (unseen): no ball jumps out
    const body: (Matter.Body | null)[] = L.map(() => null);
    // sound: each ball's first touch is a settle (placed in stereo, duller as its bin fills); later knocks are light
    // landings from the impact speed (at most one every 60 ms); a soft rolling texture while balls move
    const idx = new Map<number, number>(), touched = new Uint8Array(L.length), per = d3.rollup(L, (v) => v.length, (l) => l[2]), got = new Map<number, number>();
    let lastLand = -1e9;
    Events.on(e, "collisionStart", (ev) => { const now = performance.now(); let v = 0, vx = W / 2;
      for (const p of ev.pairs) for (const bd of [p.bodyA, p.bodyB]) { const i = idx.get(bd.id); if (i == null) continue;
        const hit = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y);
        if (hit > 1.2 && now - lastSq[i] > 100) { lastSq[i] = now; impact(ctx, nodes[i], Math.min(1, hit / 8), (Math.atan2(p.collision.normal.y, p.collision.normal.x) * 180) / Math.PI); }
        if (!touched[i]) { touched[i] = 1; const bin = L[i][2], n = (got.get(bin) ?? 0) + 1; got.set(bin, n); ctx.sound.land(0.6, { x: bd.position.x / W, settle: true, fill: (n - 1) / (per.get(bin) ?? 1) }); continue; }
        const s = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (s > v) { v = s; vx = bd.position.x; } }
      if (v > 1 && now - lastLand >= 60) { lastLand = now; ctx.sound.land(Math.min(1, v / 10), { x: vx / W }); } });
    dots.style("opacity", 0);
    let k = 0, calm = 0, frames = 0;
    const frame = () => {
      for (let s = 0; s < 6 && k < L.length; s++, k++) { const l = L[k], x0 = l[2] * bw + pad + r + rand() * (bw - 2 * pad - 2 * r);
        const b = Bodies.circle(x0, top - 30 - rand() * 20, r, { restitution: P.restitution, friction: P.friction, frictionAir: P.drag, slop: 0.02 }); body[k] = b; idx.set(b.id, k); Composite.add(e.world, b); nodes[k].style.opacity = "1";
        if (k % 40 === 0) yr.text(`${l[1]}`); }
      Engine.update(e, 1000 / 60);
      let moving = 0, sx = 0;
      for (let i = 0; i < k; i++) { const b = body[i]!; if (b.isSleeping) continue; moving++; sx += b.position.x; nodes[i].setAttribute("cx", b.position.x.toFixed(1)); nodes[i].setAttribute("cy", b.position.y.toFixed(1)); spin(nodes[i], b.angle); tr.add(i, b.position.x, b.position.y); }
      tr.draw();
      if (moving) ctx.sound.roll(Math.min(1, moving / 30), sx / moving / W);
      calm = k === L.length && moving < 8 ? calm + 1 : 0;
      if (calm > 30 || (k === L.length && moving === 0) || ++frames > 60 * 40) { yr.text(`${L[0][1]}–${L[L.length - 1][1]}`); Engine.clear(e); eng = null; tr.clear();
        if (!ctx.feel.springiness) { ctx.sound.done(); return; }
        const order = d3.range(L.length).sort((a, b) => rest[b].y - rest[a].y || rest[a].x - rest[b].x); // perfect fit: each ball locks into its packed place
        settleInto(ctx, nodes, rest, order, () => !dead && me === run).then(() => { if (!dead && me === run) ctx.sound.done(); }); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  ctx.button("Drop again", () => { if (!ctx.reduced) drop(); });
  ctx.onEnter(drop);
  return () => { dead = true; cancelAnimationFrame(raf); if (eng) Engine.clear(eng); };
};
export default render;
