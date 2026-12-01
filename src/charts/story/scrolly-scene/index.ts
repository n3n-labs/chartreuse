import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur } from "../../../lib/kit";

type Row = { year: number; objects: number };
type Scene = { from: number; to: number; max: number; head: string; text: string };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const first = d[0], last = d[d.length - 1], get = (y: number) => d.find((r) => r.year === y)!;
  const race = d.filter((r) => r.year < 1975).reduce((m, r) => (r.objects > m.objects ? r : m), d[0]);
  const mid = d.filter((r) => r.year >= 1975 && r.year <= 2012), midMean = Math.round(d3.mean(mid, (r) => r.objects)!);
  const k1000 = d.find((r) => r.objects >= 1000)!;
  // how many of the first years add up to less than the latest year alone
  let acc = 0, n = 0; for (const r of d) { if (acc + r.objects > last.objects) break; acc += r.objects; n++; }
  const scenes: Scene[] = [
    { from: first.year, to: first.year, max: 200, head: `${first.year}`, text: `The space age begins: ${first.objects} objects reach orbit all year.` },
    { from: first.year, to: 1974, max: 200, head: "The space race", text: `Launches climb fast, peaking at ${race.objects} in ${race.year}.` },
    { from: 1975, to: 2012, max: 200, head: "Forty quiet years", text: `About ${midMean} a year from 1975 to 2012, give or take.` },
    { from: 2013, to: k1000.year, max: last.objects * 1.08, head: "The scale breaks", text: `Small satellites arrive; ${k1000.year} is the first year past a thousand (${d3.format(",")(k1000.objects)}).` },
    { from: first.year, to: last.year, max: last.objects * 1.08, head: `${last.year}: ${d3.format(",")(last.objects)}`, text: `More than the first ${n} years of spaceflight put together (${first.year}–${first.year + n - 1}).` },
  ];
  const W = 600, H = 300, L = 46, R = 14, T = 16, B = 28, g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d.map((r) => r.year)).range([L, W - R]).padding(0.15);
  const y = d3.scaleLinear().domain([0, scenes[4].max]).range([H - B, T]);
  const yAxis = g.append("g").attr("class", "gridl").attr("transform", `translate(${L},0)`);
  const drawAxis = (t: number) => { yAxis.transition().duration(t).call(d3.axisLeft(y).ticks(4).tickSize(-(W - L - R)).tickPadding(6).tickFormat(d3.format(",")) as any).call((a) => a.select(".domain").remove()); };
  drawAxis(0);
  axisX(g, d3.scaleLinear().domain([first.year, last.year]).range([x(first.year)! + x.bandwidth() / 2, x(last.year)! + x.bandwidth() / 2]), H - B + 4, 7, (v) => `${v}`);
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year)!).attr("width", x.bandwidth()).attr("rx", 1.5)
    .attr("y", (r) => y(r.objects)).attr("height", (r) => y(0) - y(r.objects)).style("fill", ctx.ink(0));
  bind(ctx, bars, (r) => ({ label: `${r.year}`, value: `${d3.format(",")(r.objects)} objects launched` }), (r) => Math.min(7, Math.floor(Math.log2(r.objects + 1))));
  const clipNote = g.append("text").attr("class", "lab").attr("x", W - R).attr("y", T + 4).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)");
  // the caption column: scroll it to move the scene
  const box = document.createElement("div");
  box.style.cssText = "height:150px;overflow-y:auto;scroll-snap-type:y mandatory;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-top:8px;padding:0 4px;overscroll-behavior:contain";
  const cards = scenes.map((s, i) => { const c = document.createElement("div");
    c.style.cssText = "min-height:146px;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:8px 4px;transition:opacity .3s";
    c.innerHTML = `<span style="font:600 11px var(--f-mono);color:var(--muted)">${i + 1} / ${scenes.length}${i < scenes.length - 1 ? " · scroll ↓" : ""}</span><b style="font:700 20px var(--f-display);color:var(--fg)">${s.head}</b><span style="font-size:14px;color:var(--fg-2)">${s.text}</span>`;
    box.appendChild(c); return c; });
  ctx.el.appendChild(box);
  let cur = -1;
  const show = (i: number, quiet = false) => {
    if (i === cur) return; const s = scenes[i], prevMax = y.domain()[1]; cur = i;
    cards.forEach((c, j) => (c.style.opacity = j === i ? "1" : "0.3"));
    y.domain([0, s.max]); const t = dur(ctx, 800);
    if (prevMax !== s.max) { drawAxis(t); if (!quiet) ctx.sound.whoosh(); } else if (!quiet) ctx.sound.tick();
    bars.transition().duration(t).ease(d3.easeCubicInOut).attr("y", (r) => y(Math.min(r.objects, s.max))).attr("height", (r) => y(0) - y(Math.min(r.objects, s.max)))
      .style("fill", (r) => (r.year >= s.from && r.year <= s.to ? ctx.ink(0) : ctx.rest));
    const cut = d.filter((r) => r.objects > s.max).length;
    clipNote.text(cut ? `${cut} later years run off the top` : "");
    ctx.detail({ label: s.head, value: s.text });
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show(cards.indexOf(e.target as HTMLDivElement)); }), { root: box, threshold: 0.6 });
  cards.forEach((c) => io.observe(c));
  show(0, true); ctx.detail(null);
  ctx.play(scenes.length, (i) => { box.scrollTo({ top: cards[i].offsetTop - box.offsetTop, behavior: ctx.reduced ? "auto" : "smooth" }); show(i, true); }, scenes.map((s) => s.head));
  ctx.onEnter(() => { bars.attr("height", 0).attr("y", y(0)).transition().duration(dur(ctx, 600)).delay((_r, i) => i * 8).attr("y", (r) => y(Math.min(r.objects, y.domain()[1]))).attr("height", (r) => y(0) - y(Math.min(r.objects, y.domain()[1]))); });
  return () => io.disconnect();
};
export default render;
