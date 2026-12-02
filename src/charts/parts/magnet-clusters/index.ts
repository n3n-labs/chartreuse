import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillH } from "../../../lib/kit";

type Data = { groups: string[]; countries: [string, number, number][]; year: number };
type N = { name: string; gi: number; pop: number; r: number; x: number; y: number; vx?: number; vy?: number };

const render: ChartRender = (ctx) => {
  // physics settings (meta.physics): gravity is the magnets' pull, drag the force simulation's velocity decay, size the dots, seed the scatter
  const P = ctx.physics({ seed: 5, drag: 0.4 }), D = ctx.data as Data, G = D.groups, rand = P.rand;
  // phones (docs/mobile.md): the magnets in a 2 × 2 grid on a 340-wide drawing, each with its cluster and its numbers under it
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, cols = narrow ? Math.min(2, G.length) : G.length, rowsN = Math.ceil(G.length / cols);
  const rowH = narrow ? Math.max(270, fillH(ctx, W, rowsN * 280) / rowsN) : 420, H = rowsN * rowH, col = W / cols;
  const mx = (i: number) => col * (i % cols) + col / 2, oy = (i: number) => Math.floor(i / cols) * rowH, cyOf = (i: number) => oy(i) + (narrow ? 40 + (rowH - 120) / 2 : 232);
  const total = d3.sum(D.countries, (c) => c[2]), f = num(ctx, "countries[][2]"), people = (v: number) => f(v);
  const in100 = (v: number) => `${((v / (total || 1)) * 100).toFixed(0)} in 100${f.word ? ` ${f.word}` : ""}`;
  const maxPop = d3.max(D.countries, (c) => c[2])!;
  let byPeople = true;
  const radius = (n: N) => P.size * (byPeople ? Math.max(1.3, (narrow ? 25 : 30) * Math.sqrt(n.pop / maxPop)) : narrow ? 3.6 : 4.6);
  const nodes: N[] = D.countries.map(([name, gi, pop]) => ({ name, gi, pop, r: 0, x: mx(gi) + (rand() - 0.5) * 60, y: cyOf(gi) + (rand() - 0.5) * 60 }));
  nodes.forEach((n) => (n.r = radius(n)));
  const sim = d3.forceSimulation<N>(nodes).force("x", d3.forceX<N>((n) => mx(n.gi)).strength(0.09 * P.gravity)).force("y", d3.forceY<N>((n) => cyOf(n.gi)).strength(0.09 * P.gravity))
    .force("c", d3.forceCollide<N>((n) => n.r + 0.8).iterations(2)).alphaDecay(0.03).velocityDecay(P.drag).stop();
  for (let i = 0; i < 320; i++) sim.tick();

  const g = ctx.svg(W, H);
  // magnets: a horseshoe per group, poles pointing down at its cluster
  const mag = g.append("g").selectAll("g").data(G).join("g").attr("transform", (_t, i) => `translate(${mx(i)},${oy(i) + (narrow ? 34 : 84)})`);
  mag.append("path").attr("d", "M-24,34 L-24,10 A24,24 0 0 1 24,10 L24,34").style("fill", "none").style("stroke", (_t, i) => ctx.ink(i)).attr("stroke-width", 13);
  mag.append("path").attr("d", "M-30.5,28 h13 v8 h-13Z M17.5,28 h13 v8 h-13Z").style("fill", "var(--muted)");

  const dot = g.append("g").selectAll("circle").data(nodes).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => n.r).style("fill", (n) => ctx.ink(n.gi)).style("stroke", "var(--surface)").attr("stroke-width", 0.7);
  bind(ctx, dot, (n) => ({ label: n.name, value: people(n.pop), note: G[n.gi] }), (n) => n.gi);

  // labels under each cluster
  const stats = G.map((t, i) => { const s = nodes.filter((n) => n.gi === i); return { t, i, n: s.length, pop: d3.sum(s, (x) => x.pop) }; });
  const lab = g.append("g").selectAll("g").data(stats).join("g").attr("transform", (s) => `translate(${mx(s.i)},${oy(s.i) + rowH - 58})`);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "12px").text((s) => s.t);
  const big = lab.append("text").attr("class", "big").attr("text-anchor", "middle").attr("y", 26).style("font-size", "22px").style("fill", (s) => ctx.ink(s.i));
  const small = lab.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 43).style("font-size", "11px").style("fill", "var(--muted)");
  const pc = (v: number) => ((v / (total || 1)) * 100).toFixed(0);
  // shares of the total as "8 in 100", so they read right whatever the unit
  const words = () => { big.text(null); big.each(function (s) { const t = d3.select(this); t.append("tspan").text(byPeople ? pc(s.pop) : `${s.n}`); if (byPeople) t.append("tspan").style("font-size", "13px").text(" in 100"); });
    small.text((s) => (byPeople ? `${f.word ? `${f.word} · ` : ""}${s.n} countries` : `countries · ${in100(s.pop)}`)); };
  words();
  bind(ctx, lab, (s) => ({ label: s.t, value: `${s.n} countries, ${people(s.pop)}`, note: `${in100(s.pop)} in these ${nodes.length} countries` }), (s) => s.i);

  const place = () => dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => n.r);
  sim.on("tick", place).on("end", () => ctx.sound.chime());
  const pull = (a = 0.9) => { if (ctx.reduced) { sim.stop(); for (let i = 0; i < 320; i++) sim.tick(); place(); return; } sim.alpha(a).restart(); };

  const mode = (people: boolean) => { byPeople = people; nodes.forEach((n) => (n.r = radius(n))); (sim.force("c") as d3.ForceCollide<N>).radius((n) => n.r + 0.8); words(); ctx.sound.whoosh(); pull(0.7); };
  const b1 = ctx.button("Size by people", () => { b1.setAttribute("aria-pressed", "true"); b2.setAttribute("aria-pressed", "false"); mode(true); }, true);
  const b2 = ctx.button("One dot per country", () => { b1.setAttribute("aria-pressed", "false"); b2.setAttribute("aria-pressed", "true"); mode(false); }, false);

  ctx.play(G.length, (i) => { dot.style("opacity", (n) => (n.gi === i ? 1 : 0.15)); lab.style("opacity", (_s, j) => (j === i ? 1 : 0.35)); const s = stats[i]; ctx.detail({ label: s.t, value: `${s.n} countries`, note: people(s.pop) }); ctx.sound.tick(); }, G);
  // on enter: filings scattered across the field, then the magnets switch on
  ctx.onEnter(() => { nodes.forEach((n) => { n.x = 20 + rand() * (W - 40); n.y = narrow ? 20 + rand() * (H - 40) : 130 + rand() * 180; }); place(); dot.style("opacity", 0).transition().duration(dur(ctx, 300)).style("opacity", 1); ctx.sound.whoosh(); setTimeout(() => pull(1), dur(ctx, 450)); });
  return () => sim.stop();
};
export default render;
