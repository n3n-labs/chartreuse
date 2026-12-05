import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type F = { food: string; kgCO2e: number };

const render: ChartRender = (ctx) => {
  const all = (ctx.data as F[]).slice().sort((a, b) => a.kgCO2e - b.kgCO2e), by = new Map(all.map((f) => [f.food, f]));
  // the pairs to ask, from hints.pairs ([[a, b], …]), each kept only when both items are in the data
  const pairs = (hint<[string, string][]>(ctx, "pairs") ?? []).filter((p) => Array.isArray(p) && by.has(p[0]) && by.has(p[1]) && p[0] !== p[1]).map(([a, b]) => [by.get(a)!, by.get(b)!] as [F, F]);
  // too few (other data): top up to seven with pairs spread across the range, a few places apart so they are close enough to be a real question
  const want = Math.min(7, all.length - 1), key = (p: [F, F]) => [p[0].food, p[1].food].sort().join("|"), seen = new Set(pairs.map(key));
  for (let i = 0; pairs.length < want && i < all.length * 2; i++) { const n = all.length, a = (i * 5) % n, b = (a + Math.min(3, n - 1)) % n, p = (i % 2 ? [all[a], all[b]] : [all[b], all[a]]) as [F, F];
    if (a !== b && !seen.has(key(p))) { seen.add(key(p)); pairs.push(p); } }
  const f = num(ctx, "kgCO2e");
  const W = 600, H = 360, g = ctx.svg(W, H), CW = 250, CH = 170, CY = 50, gap = W - 2 * CW - 40;
  const q = g.append("text").attr("class", "lab").attr("x", 20).attr("y", 24).style("font-size", "14px").style("font-weight", 600).style("fill", "var(--fg)");
  const scoreT = g.append("text").attr("class", "v").attr("x", W - 20).attr("y", 24).attr("text-anchor", "end").style("font-size", "12px");
  const cards = g.append("g").selectAll("g").data([0, 1]).join("g").attr("transform", (i) => `translate(${20 + i * (CW + gap)},${CY})`).style("cursor", "pointer");
  const uid = Math.random().toString(36).slice(2, 7);
  cards.append("clipPath").attr("id", (i) => `qc-${uid}-${i}`).append("rect").attr("width", CW).attr("height", CH).attr("rx", 16);
  const face = cards.append("rect").attr("width", CW).attr("height", CH).attr("rx", 16).style("fill", "var(--hl)").style("stroke", "var(--line)").attr("stroke-width", 1.5);
  const fillR = cards.append("rect").attr("clip-path", (i) => `url(#qc-${uid}-${i})`).attr("width", CW).attr("y", CH).attr("height", 0).style("fill", (i) => ctx.ink(i)).style("opacity", 0.85);
  const name = cards.append("text").attr("class", "big").attr("x", CW / 2).attr("y", 58).attr("text-anchor", "middle").style("font-size", "22px");
  const val = cards.append("text").attr("class", "v").attr("x", CW / 2).attr("y", 96).attr("text-anchor", "middle").style("font-size", "16px").style("font-weight", 700);
  const mark = cards.append("text").attr("class", "lab").attr("x", CW / 2).attr("y", CH - 16).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 600);
  g.append("text").attr("class", "big").attr("x", W / 2).attr("y", CY + CH / 2 + 8).attr("text-anchor", "middle").style("font-size", "18px").style("fill", "var(--muted)").text("or");
  const why = g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", CY + CH + 28).attr("text-anchor", "middle").style("font-size", "13px");
  // the strip: every item on a log scale, its range and 1-2-5 ticks from the data
  const pos = all.map((r) => r.kgCO2e).filter((v) => v > 0), lo = (d3.min(pos) ?? 1) * 0.7, hi = (d3.max(pos) ?? 10) * 1.2;
  const SY = 310, x = d3.scaleLog().domain([lo, hi]).range([30, W - 30]).clamp(true);
  g.append("line").attr("x1", 30).attr("x2", W - 30).attr("y1", SY).attr("y2", SY).style("stroke", "var(--grid)").attr("stroke-width", 2);
  const tks = d3.range(Math.floor(Math.log10(lo)), Math.ceil(Math.log10(hi)) + 1).flatMap((e) => [1, 2, 5].map((m) => m * 10 ** e)).filter((v) => v >= lo && v <= hi);
  tks.forEach((v) => g.append("text").attr("class", "v").attr("x", x(v)).attr("y", SY + 22).attr("text-anchor", "middle").style("font-size", "10px").style("fill", "var(--muted)").text(f.short(v)));
  g.append("text").attr("class", "lab").attr("x", 30).attr("y", SY + 40).style("font-size", "10px").style("fill", "var(--muted)").text(`${f.word ? f.word + ", " : ""}log scale; each dot is one of ${all.length}`);
  const dots = g.append("g").selectAll("circle").data(all).join("circle").attr("cx", (f) => x(f.kgCO2e)).attr("cy", SY).attr("r", 5).style("fill", ctx.rest).style("stroke", "var(--surface)");
  bind(ctx, dots, (r) => ({ label: r.food, value: f(r.kgCO2e) }), (r) => all.indexOf(r) % 8);
  const tags = g.append("g").selectAll("text").data([0, 1]).join("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("fill", (i) => ctx.ink(i));
  const top = d3.max(all, (r) => r.kgCO2e) || 1, h = d3.scaleSqrt().domain([0, top]).range([0, CH]).clamp(true);
  let qi = 0, answered = false, score = 0, tries = 0;
  const ask = (i: number) => {
    qi = i; answered = false; const [a, b] = pairs[i];
    q.text(`${i + 1} of ${pairs.length}: ${hint<string>(ctx, "question") ?? "which is bigger?"}`); scoreT.text(tries ? `${score} / ${tries} right` : "");
    name.text((k) => (k ? b : a).food); val.text(""); mark.text("tap to choose"); why.text("");
    fillR.interrupt().attr("y", CH).attr("height", 0); face.style("stroke", "var(--line)");
    dots.style("fill", ctx.rest).attr("r", 5); tags.text("");
  };
  const reveal = (pick: number | null, quiet = false) => {
    if (answered) return; answered = true; const p = pairs[qi], big = p[0].kgCO2e >= p[1].kgCO2e ? 0 : 1, right = pick === big;
    if (pick != null) { tries++; if (right) score++; if (!quiet) right ? ctx.sound.chime() : ctx.sound.pop(0); }
    scoreT.text(tries ? `${score} / ${tries} right` : "");
    fillR.transition().duration(dur(ctx, 800)).ease(d3.easeCubicOut).attr("y", (k) => CH - h(p[k].kgCO2e)).attr("height", (k) => h(p[k].kgCO2e));
    val.text((k) => f(p[k].kgCO2e));
    mark.text((k) => (k === big ? (pick == null ? "bigger" : right ? "bigger: you got it" : "bigger") : pick === k ? "your pick" : ""));
    face.style("stroke", (k) => (k === big ? ctx.ink(k) : "var(--line)"));
    const ratio = p[big].kgCO2e / p[1 - big].kgCO2e;
    why.text(ratio < 1.15 ? `Almost a tie: ${p[big].food} is only ${ratio.toFixed(2)}× ${p[1 - big].food.toLowerCase()}` : `${p[big].food} is ${ratio.toFixed(1)}× ${p[1 - big].food.toLowerCase()}`);
    dots.style("fill", (f) => (f === p[0] ? ctx.ink(0) : f === p[1] ? ctx.ink(1) : ctx.rest)).attr("r", (f) => (f === p[0] || f === p[1] ? 7 : 5));
    dots.filter((f) => f === p[0] || f === p[1]).raise();
    const xa = x(p[0].kgCO2e), xb = x(p[1].kgCO2e), close = Math.abs(xa - xb) < 90;
    tags.text((k) => p[k].food).attr("x", (k) => x(p[k].kgCO2e)).attr("y", (k) => (close && k === 1 ? SY + 0 - 26 : SY - 13)).attr("dy", (k) => (close && k === 1 ? 0 : 0));
    if (close) tags.attr("y", (k) => (k === 0 ? SY - 13 : SY - 28));
    ctx.detail({ label: `${p[big].food} vs ${p[1 - big].food}`, value: `${f.short(p[big].kgCO2e)} vs ${f(p[1 - big].kgCO2e)}`, note: pick == null ? undefined : right ? "Right" : "Not this time" });
  };
  cards.on("click", (_e, k) => reveal(k)).on("pointerenter", function (_e, k) { if (!answered) { d3.select(this).select("rect").style("stroke", ctx.ink(k)); ctx.sound.pop(k * 4); } })
    .on("pointerleave", function () { if (!answered) d3.select(this).select("rect").style("stroke", "var(--line)"); });
  ctx.button("Next", () => ask((qi + 1) % pairs.length));
  ask(0);
  ctx.onEnter(() => cards.attr("transform", (i) => `translate(${20 + i * (CW + gap)},${CY + 30})`).style("opacity", 0).transition().duration(dur(ctx, 500)).delay((i) => i * 120).ease(d3.easeBackOut)
    .attr("transform", (i) => `translate(${20 + i * (CW + gap)},${CY})`).style("opacity", 1));
};
export default render;
