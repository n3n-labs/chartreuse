import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, gridY, dur, num, fillH } from "../../../lib/kit";

type Data = { dice: number; throws: number; counts: { fives: number; throws: number }[] };

const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const choose = (n: number, k: number) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, n = D.dice, K = D.counts.length - 1; // the last bin holds K or more
  const fair = D.counts.map((c) => (c.fives < K ? choose(n, c.fives) * (1 / 3) ** c.fives * (2 / 3) ** (n - c.fives) : d3.sum(d3.range(K, n + 1), (k) => choose(n, k) * (1 / 3) ** k * (2 / 3) ** (n - k))));
  const obs = D.counts.map((c) => c.throws / D.throws);
  const mine = new Array(K + 1).fill(0); let rolls = 0;
  const lab = (k: number) => (k === K ? `${K}+` : `${k}`);

  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the dice in two rows of six, the running tally in three short lines
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 520) : 470, top = narrow ? 196 : 150, base = H - 70, L = 34;
  const g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d3.range(K + 1)).range([L, W - 6]).padding(0.28);
  const fT = num(ctx, "throws");
  const y = d3.scaleLinear().domain([0, Math.max(d3.max(obs)!, d3.max(fair)!) * 1.08]).nice().range([base, top]);
  gridY(g, y, L, W - L - 6, 5, (v) => `${Math.round(v * 100)}%`);
  g.selectAll(null).data(d3.range(K + 1)).join("text").attr("class", "v").attr("x", (k) => x(k)! + x.bandwidth() / 2).attr("y", base + 16).attr("text-anchor", "middle").style("font-size", "11px").text(lab);
  g.append("text").attr("class", "lab").attr("x", W - 6).attr("y", base + 34).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(`dice out of ${n} showing a 5 or a 6`);

  // the dice tray
  const perRow = narrow ? Math.ceil(n / 2) : n, tray = g.append("g").attr("transform", narrow ? "translate(0,6)" : "translate(0,18)"), ds = narrow ? 30 : 34, gap = (W - perRow * ds) / (perRow - 1);
  // a hit area behind the dice, so a tap between two dice still throws them
  tray.append("rect").attr("x", -4).attr("y", -4).attr("width", W + 8).attr("height", (narrow ? 2 : 1) * (ds + 8)).style("fill", "transparent");
  const die = tray.selectAll("g").data(d3.range(n)).join("g").attr("transform", (i) => `translate(${(i % perRow) * (ds + gap) + ds / 2},${Math.floor(i / perRow) * (ds + 8) + ds / 2})`);
  const spin = die.append("g"); // each die tumbles inside its own group: a hop, a spin, a landing
  spin.append("rect").attr("x", -ds / 2).attr("y", -ds / 2).attr("width", ds).attr("height", ds).attr("rx", 7).style("stroke", "var(--muted)").attr("stroke-width", 1.4);
  const pipG = spin.append("g");
  const face = (vals: number[]) => { die.select("rect").style("fill", (i) => (vals[i] >= 5 ? ctx.ink(1) : "var(--surface)"));
    pipG.each(function (i) { d3.select(this).selectAll("circle").data(PIPS[vals[i]]).join("circle").attr("cx", (p) => p[0] * 8.5).attr("cy", (p) => p[1] * 8.5).attr("r", 3).style("fill", vals[i] >= 5 ? "var(--surface)" : "var(--fg)"); }); };
  const roll = () => d3.range(n).map(() => 1 + Math.floor(Math.random() * 6));
  face([6, 2, 5, 1, 3, 4, 2, 6, 3, 1, 5, 4]);
  const tally = g.append("text").attr("class", "lab").attr("x", 0).attr("y", narrow ? 100 : 84).style("font-size", "11.5px");

  // Weldon's bars, fair-dice marks, your marks
  const bars = g.append("g").selectAll("rect").data(d3.range(K + 1)).join("rect").attr("x", (k) => x(k)!).attr("width", x.bandwidth()).attr("y", (k) => y(obs[k])).attr("height", (k) => base - y(obs[k])).attr("rx", 3).style("fill", ctx.ink(0));
  const fairM = g.append("g").selectAll("line").data(d3.range(K + 1)).join("line").attr("x1", (k) => x(k)! - 4).attr("x2", (k) => x(k)! + x.bandwidth() + 4).attr("y1", (k) => y(fair[k])).attr("y2", (k) => y(fair[k])).style("stroke", "var(--fg)").attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  const mineM = g.append("g").selectAll("circle").data(d3.range(K + 1)).join("circle").attr("cx", (k) => x(k)! + x.bandwidth() / 2).attr("r", 5).style("fill", ctx.ink(1)).style("stroke", "var(--surface)").attr("stroke-width", 1.5).style("opacity", 0);
  const key = g.append("g").attr("transform", `translate(${narrow ? 4 : W - 250},${top - 16})`);
  key.append("rect").attr("width", 12).attr("height", 10).attr("y", -9).attr("rx", 2).style("fill", ctx.ink(0)); key.append("text").attr("class", "lab").attr("x", 16).style("font-size", "11px").text("Weldon, 1894");
  key.append("line").attr("x1", 96).attr("x2", 112).attr("y1", -4).attr("y2", -4).style("stroke", "var(--fg)").attr("stroke-width", 2.4); key.append("text").attr("class", "lab").attr("x", 116).style("font-size", "11px").text("fair dice");
  key.append("circle").attr("cx", 180).attr("cy", -4).attr("r", 5).style("fill", ctx.ink(1)); key.append("text").attr("class", "lab").attr("x", 189).style("font-size", "11px").text("your rolls");

  const mean = (arr: number[]) => d3.sum(arr, (p, k) => p * k);
  const words = () => { tally.text(null);
    if (narrow) { tally.append("tspan").attr("x", 0).text(`Weldon's ${fT(D.throws)} averaged ${mean(obs).toFixed(2)}`); tally.append("tspan").attr("x", 0).attr("dy", 16).text(`fives or sixes; fair dice average ${(n / 3).toFixed(2)}.`); }
    else tally.append("tspan").attr("x", 0).text(`Weldon's ${fT(D.throws)} averaged ${mean(obs).toFixed(2)} fives or sixes; fair dice average ${(n / 3).toFixed(2)}.`);
    tally.append("tspan").attr("x", 0).attr("dy", narrow ? 16 : 15).style("fill", rolls ? ctx.ink(1) : "var(--muted)").text(rolls ? `Your ${d3.format(",")(rolls)} ${rolls === 1 ? "roll" : "rolls"} averaged ${(d3.sum(mine, (c, k) => c * k) / rolls).toFixed(2)}.` : "Roll the dice to add rolls of your own."); };
  words();
  const info = (k: number) => ({ label: `${lab(k)} of ${n} dice showing 5 or 6`, value: `Weldon ${(obs[k] * 100).toFixed(1)}% · fair ${(fair[k] * 100).toFixed(1)}%`, note: `${fT(D.counts[k].throws)} of Weldon's${rolls ? ` · you ${((mine[k] / rolls) * 100).toFixed(1)}%` : ""}` });
  const hit = g.append("g").selectAll("rect").data(d3.range(K + 1)).join("rect").attr("x", (k) => x(k)! - (x.step() - x.bandwidth()) / 2).attr("width", x.step()).attr("y", top - 6).attr("height", base - top + 6).style("fill", "transparent");
  bind(ctx, hit, info, (k) => k);
  const showMine = (ms: number) => mineM.style("opacity", rolls ? 1 : 0).transition().duration(ms).attr("cy", (k) => y(rolls ? mine[k] / rolls : 0));

  let timer: d3.Timer | null = null;
  const add = (vals: number[]) => { const k = Math.min(K, vals.filter((v) => v >= 5).length); mine[k]++; rolls++; return k; };
  // the throw ends on a label: how many came up 5 or 6, and how often fair dice do that (a callout with an arrow to its column)
  let label: ReturnType<typeof ctx.note.callout> | null = null;
  const odds = (k: number) => { label?.remove(); bars.interrupt().style("opacity", (j) => (j === k ? 1 : 0.35));
    const p = fair[k], cx = x(k)! + x.bandwidth() / 2, ty = y(Math.max(obs[k], fair[k])) - 6, right = k <= K / 2;
    const inN = p > 0 ? Math.round(1 / p) : 0, pct = p >= 0.1 ? `${Math.round(p * 100)}%` : `${(p * 100).toFixed(p >= 0.01 ? 1 : 2)}%`;
    label = ctx.note.callout([`${lab(k)} of ${n} showed a 5 or 6`, `fair dice: ${pct} of throws${inN > 1 ? `, about 1 in ${d3.format(",")(inN)}` : ""}`],
      [right ? W - 6 : L + 4, top + 18], { anchor: right ? "end" : "start", ink: 1, to: [cx, ty], size: narrow ? 12 : 13 });
    // a halo in the card's colour keeps the label clear of the gridlines behind it
    label.g.selectAll("text").style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", 4).style("stroke-linejoin", "round"); };
  const clear = () => { label?.remove(); label = null; bars.interrupt().style("opacity", 1); };
  const one = () => { timer?.stop(); clear(); let last = -1; const T = dur(ctx, 760);
    // each die hops on its own arc and turns a whole number of quarter turns, so it lands square; faces flip silently on the way
    const hop = d3.range(n).map(() => ({ h: 16 + Math.random() * 22, r: (Math.random() < 0.5 ? -1 : 1) * 90 * (2 + Math.floor(Math.random() * 4)), lag: Math.random() * 0.15 }));
    timer = d3.timer((t) => { const f = Math.floor(t / 90); if (f !== last) { last = f; face(roll()); }
      spin.attr("transform", (i) => { const u = Math.max(0, Math.min(1, (t / (T || 1) - hop[i].lag) / (1 - hop[i].lag))), e = d3.easeCubicOut(u);
        return T ? `translate(0,${(-hop[i].h * Math.sin(Math.PI * u)).toFixed(1)}) rotate(${(hop[i].r * e).toFixed(1)})` : null; });
      if (t >= T) { timer!.stop(); spin.attr("transform", null); const v = roll(); face(v); const k = add(v); words(); showMine(300); ctx.detail(info(k)); odds(k); ctx.sound.land(0.55); } }); };
  // tap the dice to throw them (the drawing holds its own control), or use the buttons
  tray.style("cursor", "pointer").attr("role", "button").attr("tabindex", 0).attr("aria-label", `Throw ${n} dice`)
    .on("click", one).on("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); one(); } });
  ctx.button(`Roll ${n} dice`, one);
  ctx.button("Roll 1,000 times", () => { timer?.stop(); clear(); let v = roll(); for (let i = 0; i < 1000; i++) { v = roll(); add(v); } face(v); words(); showMine(dur(ctx, 600)); ctx.sound.whoosh(); });
  ctx.button("Reset", () => { timer?.stop(); clear(); mine.fill(0); rolls = 0; words(); showMine(200); });

  ctx.onEnter(() => { bars.attr("y", base).attr("height", 0).transition().delay((k) => k * 60).duration(dur(ctx, 700)).ease(d3.easeCubicOut).attr("y", (k) => y(obs[k])).attr("height", (k) => base - y(obs[k]));
    fairM.style("opacity", 0).transition().delay(dur(ctx, 900)).duration(dur(ctx, 400)).style("opacity", 1); });
  return () => timer?.stop();
};
export default render;
