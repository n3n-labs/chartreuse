import * as d3 from "d3";
import Matter from "matter-js";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, hint } from "../../../lib/kit";

// [name, year, category index, colour group code (the example: w woman | m man | o organisation)]
type Laureate = [string, number, number, string];
type Data = { categories: string[]; laureates: Laureate[] };
// a colour group: its code in the data, legend name, the words under a bin (one, many, phone) and rest: drawn in the resting colour
type Group = { code: string; name: string; one?: string; many?: string; short?: string; rest?: boolean };

// the chart's own physics; the look's physics settings (meta.physics) change them
const OWN = { seed: 11, restitution: 0.55, friction: 0.02, drag: 0.012 };
// the example's groups and short prize names: used when hints don't say otherwise and the data matches them
const WMO: Group[] = [{ code: "w", name: "Women", one: "woman", many: "women", short: "♀" }, { code: "m", name: "Men", rest: true }, { code: "o", name: "Organisations", one: "orgs", many: "orgs", short: "org" }];
const NOBEL = ["Physics", "Chemistry", "Physiology or Medicine", "Literature", "Peace", "Economic Sciences"], SHORT = ["Physics", "Chemistry", "Medicine", "Literature", "Peace", "Economics"];
const MAXB = 8; // bins: 2 to 8; past that the categories from the 8th on fold into one "Other" bin

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, over = D.categories.length > MAXB, K = over ? MAXB : D.categories.length;
  const cats = over ? [...D.categories.slice(0, K - 1), "Other"] : D.categories, nobel = cats.length === 6 && cats.every((c, i) => c === NOBEL[i] || c === SHORT[i]);
  const L: Laureate[] = D.laureates.filter((l) => l[2] >= 0 && l[2] < D.categories.length).map((l) => (!over || l[2] < K - 1 ? l : [l[0], l[1], K - 1, l[3]] as Laureate)).sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  if (!L.length) return;
  // colour groups: hints.groups, else w/m/o as the example (either only when it shares a code with the data), plus the data's other codes in order; highlighted groups take inks, past six they share the resting colour as "other"
  const codes = [...new Set(L.map((l) => l[3]))], fits = (gs?: Group[]) => gs && gs.some((g) => codes.includes(g.code)) ? gs : undefined;
  const G: Group[] = fits(hint<Group[]>(ctx, "groups")) ?? fits(WMO) ?? [];
  // inks follow the listed order (a listed group missing from the data keeps its place); the key and bin lines show only groups in the data
  const allG: Group[] = [...G, ...codes.filter((c) => !G.some((g) => g.code === c)).map((c) => ({ code: c, name: c }))], allHi = allG.filter((g) => !g.rest);
  const inkOf = new Map(allG.map((g) => [g.code, g.rest || allHi.indexOf(g) >= 6 ? ctx.rest : ctx.ink(allHi.indexOf(g))])), byCode = new Map(allG.map((g) => [g.code, g]));
  const groups = allG.filter((g) => codes.includes(g.code)), hi = groups.filter((g) => !g.rest);
  const unit = hint<{ one: string; many: string }>(ctx, "unit") ?? { one: "item", many: "items" };
  // phones (docs/mobile.md): a 340-wide drawing with smaller balls and taller bins, short names, the key on two lines
  // the key flows left to right under the year counter's width, wrapping as needed; the bins start below it
  const keyItems: Group[] = [...groups.filter((g) => g.rest || allHi.indexOf(g) < 6), ...(hi.some((g) => allHi.indexOf(g) >= 6) ? [{ code: "", name: "other", rest: true }] : [])];
  let kx = 0, ky = 0; const kpos = keyItems.map((k) => { const w = Math.max(ctx.width < 520 ? 70 : 78, 9 + k.name.length * 6.5 + 16); if (kx && kx + 9 + k.name.length * 6.5 > (ctx.width < 520 ? 190 : 420)) { kx = 0; ky++; } const p = [kx, ky]; kx += w; return p; });
  const P = ctx.physics(OWN), narrow = ctx.width < 520, W = narrow ? 340 : 600, bw = W / K, r0 = narrow ? 3.3 : 4.8, r = r0 * P.size, pad = narrow ? 4 : 7, top = 64 + Math.max(0, ky - 1) * 18;
  const most = d3.max(d3.rollup(L, (v) => v.length, (l) => l[2]).values()) || 1, prN = Math.floor((bw - pad * 2 - r0) / (2 * r0));
  // bigger balls (physics size above 1): the bins grow to the height the fullest pile settles to
  const floor = Math.max(narrow ? 300 : 384, top + 30 + Math.ceil(most / prN) * r0 * Math.sqrt(3) * 1.12, P.size > 1 ? top + 30 + (most * Math.PI * r * r) / (bw * 0.95) : 0), H = floor + 86;
  const g = ctx.svg(W, H), { Engine, Bodies, Composite, Events } = Matter;
  const fill = (l: Laureate) => inkOf.get(l[3]) ?? ctx.rest;

  // the resting frame: each bin hex-packed in award order, oldest at the bottom
  const perRow = Math.floor((bw - pad * 2 - r) / (2 * r)), filled = cats.map(() => 0);
  const rest = L.map((l) => { const k = filled[l[2]]++, row = Math.floor(k / perRow), col = k % perRow;
    return { x: l[2] * bw + pad + r + col * 2 * r + (row % 2 ? r : 0), y: floor - r - row * r * Math.sqrt(3) }; });

  // bins
  const bins = g.append("g");
  d3.range(K + 1).forEach((i) => bins.append("line").attr("x1", i * bw).attr("x2", i * bw).attr("y1", top - 10).attr("y2", floor).style("stroke", "var(--line)").attr("stroke-width", 2).attr("stroke-linecap", "round"));
  bins.append("line").attr("x1", 0).attr("x2", W).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);

  // the balls
  const dots = g.append("g").selectAll("circle").data(L).join("circle").attr("cx", (_l, i) => rest[i].x).attr("cy", (_l, i) => rest[i].y).attr("r", r - 0.3).style("fill", fill);
  const nodes = dots.nodes() as SVGCircleElement[];
  bind(ctx, dots, (l) => ({ label: l[0], value: `${cats[l[2]]}, ${l[1]}`, note: byCode.get(l[3])?.name }), (l) => l[2]);

  // labels under each bin: name, total, then the first two highlighted groups (the first always, the second when present); Play recounts them per frame
  const line = hi.slice(0, 2), word = (g: Group, n: number) => (narrow ? `${n} ${g.short ?? clip(g.name, 4)}` : `${n} ${n === 1 ? g.one ?? g.name : g.many ?? g.name}`);
  const count = (end: number) => cats.map((c, i) => { const s = L.filter((l) => l[2] === i && l[1] <= end); return { c, i, n: s.length, by: groups.map((g) => s.filter((l) => l[3] === g.code).length) }; });
  const stats = count(Infinity), lab = g.append("g").selectAll("g").data(stats).join("g").attr("transform", (s) => `translate(${s.i * bw + bw / 2},${floor + 20})`);
  const nameOf = (i: number) => (nobel ? (narrow ? SHORT[i].slice(0, 5).replace(/^(Physi|Chemi|Medic|Liter|Econo)$/, (m) => m.slice(0, 4) + ".") : SHORT[i]) : clip(cats[i], Math.max(3, Math.floor(bw / 7.5))));
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-weight", 600).style("font-size", "12px").text((s) => nameOf(s.i));
  const nT = lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 18).style("font-size", "12px");
  const gT = line.map((gr, j) => lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 34 + j * 15).style("font-size", "11px").style("fill", inkOf.get(gr.code)!));
  const show = (st: typeof stats) => { lab.data(st); nT.data(st).text((s) => `${s.n}`); line.forEach((gr, j) => { const gi = groups.indexOf(gr); gT[j].data(st).text((s) => (j && !s.by[gi] ? "" : word(gr, s.by[gi]))); }); };
  show(stats);
  bind(ctx, lab, (s) => ({ label: s.c, value: `${s.n} ${s.n === 1 ? unit.one : unit.many}`, note: groups.map((gr, gi) => (s.by[gi] ? `${s.by[gi]} ${gr.name.toLowerCase()}` : "")).filter(Boolean).join(", ") }), (s) => s.i);

  // legend and the year counter
  const key = g.append("g").attr("transform", "translate(2,18)");
  keyItems.forEach((it, i) => { const k = key.append("g").attr("transform", `translate(${kpos[i][0]},${kpos[i][1] * 18})`);
    k.append("circle").attr("r", 5).attr("cy", -4).style("fill", it.code ? inkOf.get(it.code)! : ctx.rest); k.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11.5px").text(it.name); });
  const yr = g.append("text").attr("class", "big").attr("x", W - 2).attr("y", 30).attr("text-anchor", "end").style("font-size", "26px").text(`${L[0][1]}–${L[L.length - 1][1]}`);
  g.append("text").attr("class", "lab").attr("x", W - 2).attr("y", 46).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`one ball per ${unit.one}`);

  // Play: decade by decade
  const decades = d3.range(Math.floor(L[0][1] / 10) * 10, L[L.length - 1][1] + 1, 10);
  ctx.play(decades.length, (i) => { const end = decades[i] + 9; dots.style("opacity", (l) => (l[1] <= end ? 1 : 0.1)); yr.text(`${decades[0]}–${Math.min(end, L[L.length - 1][1])}`);
    const s = L.filter((l) => l[1] <= end), h = hi[0]; show(count(end));
    ctx.detail({ label: `Up to ${Math.min(end, L[L.length - 1][1])}`, value: `${s.length} ${s.length === 1 ? unit.one : unit.many}`, note: h ? `${s.filter((l) => l[3] === h.code).length} of them ${(h.many ?? h.name).toLowerCase()}` : undefined }); ctx.sound.tick(); }, decades.map((d) => `${d}s`));

  // the drop: a real Matter.js simulation, balls released in award order
  let raf = 0, eng: Matter.Engine | null = null;
  const drop = () => {
    cancelAnimationFrame(raf); if (eng) Engine.clear(eng);
    const e = (eng = Engine.create({ enableSleeping: true, positionIterations: 8 })), rand = ctx.physics(OWN).rand;
    e.gravity.y = P.gravity;
    const wall = (x: number, y: number, w: number, h: number) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.2 });
    Composite.add(e.world, [wall(W / 2, floor + 40, W + 40, 80), ...d3.range(7).map((i) => (i % K ? wall(i * bw, (top - 400 + floor) / 2, 8, floor - top + 400) : wall(i ? W + 16 : -16, (top - 400 + floor) / 2, 40, floor - top + 400)))]); // tall, thick outer walls (unseen): no ball jumps out
    const body: (Matter.Body | null)[] = L.map(() => null);
    // sound: each ball's first touch is a settle (placed in stereo, duller as its bin fills); later knocks are light
    // landings from the impact speed (at most one every 60 ms); a soft rolling texture while balls move
    const idx = new Map<number, number>(), touched = new Uint8Array(L.length), per = d3.rollup(L, (v) => v.length, (l) => l[2]), got = new Map<number, number>();
    let lastLand = -1e9, tick = 0; const touchAt = new Float64Array(L.length);
    Events.on(e, "collisionStart", (ev) => { const now = performance.now(); let v = 0, vx = W / 2;
      for (const p of ev.pairs) for (const bd of [p.bodyA, p.bodyB]) { const i = idx.get(bd.id); if (i == null) continue;
        if (!touched[i]) { touched[i] = 1; touchAt[i] = tick; const bin = L[i][2], n = (got.get(bin) ?? 0) + 1; got.set(bin, n); ctx.sound.land(0.6, { x: bd.position.x / W, settle: true, fill: (n - 1) / (per.get(bin) ?? 1) }); continue; }
        const s = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y); if (s > v) { v = s; vx = bd.position.x; } }
      if (v > 1.5 && now - lastLand >= 60) { lastLand = now; ctx.sound.land(Math.min(1, v / 10), { x: vx / W }); } });
    dots.style("opacity", 0);
    let k = 0, calm = 0;
    const frame = () => {
      for (let s = 0; s < 6 && k < L.length; s++, k++) { const l = L[k], x0 = l[2] * bw + pad + r + rand() * (bw - 2 * pad - 2 * r);
        const b = Bodies.circle(x0, top - 30 - rand() * 20, r, { restitution: P.restitution, friction: P.friction, frictionAir: P.drag, slop: 0.02 }); body[k] = b; idx.set(b.id, k); Composite.add(e.world, b); nodes[k].style.opacity = "1";
        if (k % 40 === 0) yr.text(`${l[1]}`); }
      Engine.update(e, 1000 / 60); tick++;
      // a ball bounces freely for about a second after it first lands, then goes dead so the pile settles (and the sound stops)
      for (let i = 0; i < k; i++) { const b = body[i]!; if (touched[i] && tick - touchAt[i] > 60 && b.restitution > 0) { b.restitution = 0; b.frictionAir = Math.max(b.frictionAir, 0.05); } }
      let moving = 0, sx = 0;
      for (let i = 0; i < k; i++) { const b = body[i]!; if (b.isSleeping) continue; if (b.speed > 0.2) { moving++; sx += b.position.x; } nodes[i].setAttribute("cx", b.position.x.toFixed(1)); nodes[i].setAttribute("cy", b.position.y.toFixed(1)); }
      if (moving) ctx.sound.roll(Math.min(1, moving / 30), sx / moving / W);
      calm = k === L.length && moving < 8 ? calm + 1 : 0;
      if (calm > 30 || (k === L.length && moving === 0)) { yr.text(`${L[0][1]}–${L[L.length - 1][1]}`); ctx.sound.done(); Engine.clear(e); eng = null; return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };
  ctx.button("Drop again", () => { if (!ctx.reduced) drop(); });
  ctx.onEnter(drop);
  return () => { cancelAnimationFrame(raf); if (eng) Engine.clear(eng); };
};
export default render;
