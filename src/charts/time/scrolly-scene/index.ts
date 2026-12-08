import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, fillH } from "../../../lib/kit";
import { esc } from "../../../lib/table";

type Row = { year: number; objects: number };
type Scene = { from: number; to: number; max: number; head: string; text: string };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year);
  const f = num(ctx, "objects"), first = d[0], last = d[d.length - 1], N = d.length;
  // the story comes from the data: an early climb (the first quarter of the years), a middle stretch, then the year the values
  // outgrow everything before by a fifth or more (the scale breaks), and the latest year against the first ones put together
  const q = Math.max(1, Math.ceil(N / 4));
  const race = d.slice(0, q).reduce((m, r) => (r.objects > m.objects ? r : m), d[0]);
  let bi = -1; for (let i = q, mx = d3.max(d.slice(0, q), (r) => r.objects)!; i < N; i++) { if (d[i].objects > mx * 1.2) { bi = i; break; } mx = Math.max(mx, d[i].objects); }
  if (bi < 0) bi = Math.max(q, Math.min(N - 1, Math.floor(N * 0.8)));
  const brk = d[bi], lowMax = d3.nice(0, d3.max(d.slice(0, bi), (r) => r.objects) ?? brk.objects, 4)[1] || 1, topMax = Math.max(last.objects, d3.max(d, (r) => r.objects)!) * 1.08;
  const mid = d.slice(q, bi), midMean = d3.mean(mid, (r) => r.objects);
  const bigAt = lowMax * 5, big = d.slice(bi).find((r) => r.objects >= bigAt);
  // how many of the first years add up to less than the latest year alone
  let acc = 0, n = 0; for (const r of d) { if (acc + r.objects > last.objects) break; acc += r.objects; n++; }
  const scenes: Scene[] = [
    { from: first.year, to: first.year, max: lowMax, head: `${first.year}`, text: `It starts at ${f(first.objects)}.` },
    { from: first.year, to: d[q - 1].year, max: lowMax, head: "The early climb", text: `It climbs fast, peaking at ${f.short(race.objects)} in ${race.year}.` },
    ...(mid.length ? [{ from: mid[0].year, to: mid[mid.length - 1].year, max: lowMax, head: `${mid[mid.length - 1].year - mid[0].year + 1} steadier years`, text: `About ${f.short(midMean!)} a year from ${mid[0].year} to ${mid[mid.length - 1].year}, give or take.` }] : []),
    { from: brk.year, to: (big ?? last).year, max: topMax, head: "The scale breaks", text: big ? `From ${brk.year} the values outgrow the old scale; ${big.year} is the first year past ${f.short(bigAt)} (${f.short(big.objects)}).` : `From ${brk.year} the values outgrow the old scale.` },
    { from: first.year, to: last.year, max: topMax, head: `${last.year}: ${f.short(last.objects)}`, text: n > 1 ? `More than the first ${n} years put together (${first.year}–${d[n - 1].year}).` : `The latest year, ${f(last.objects)}.` },
  ];
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, one caption at a time with Previous / Next instead of a scroll box
  const W = narrow ? 340 : 600, H = narrow ? Math.max(260, fillH(ctx, 340, 410, 640) - 150) : 300, L = narrow ? 40 : 46, R = 14, T = 16, B = 28, g = ctx.svg(W, H);
  const x = d3.scaleBand<number>().domain(d.map((r) => r.year)).range([L, W - R]).padding(0.15);
  const y = d3.scaleLinear().domain([0, topMax]).range([H - B, T]);
  const yAxis = g.append("g").attr("class", "gridl").attr("transform", `translate(${L},0)`);
  const drawAxis = (t: number) => { yAxis.transition().duration(t).call(d3.axisLeft(y).ticks(4).tickSize(-(W - L - R)).tickPadding(6).tickFormat((v) => f.short(+v)) as any).call((a) => a.select(".domain").remove()); };
  drawAxis(0);
  axisX(g, d3.scaleLinear().domain([first.year, last.year]).range([x(first.year)! + x.bandwidth() / 2, x(last.year)! + x.bandwidth() / 2]), H - B + 4, 7, (v) => `${v}`);
  const bars = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year)!).attr("width", x.bandwidth()).attr("rx", 1.5)
    .attr("y", (r) => y(r.objects)).attr("height", (r) => y(0) - y(r.objects)).style("fill", ctx.ink(0));
  bind(ctx, bars, (r) => ({ label: `${r.year}`, value: f(r.objects) }), (r) => Math.max(0, Math.min(7, Math.floor((r.objects / topMax) * 8))));
  const clipNote = g.append("text").attr("class", "lab").attr("x", W - R).attr("y", T + 4).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)");
  // the caption column: scroll it to move the scene
  const box = document.createElement("div");
  box.style.cssText = narrow ? "border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-top:8px;padding:0 4px" : "height:150px;overflow-y:auto;scroll-snap-type:y mandatory;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-top:8px;padding:0 4px;overscroll-behavior:contain";
  const cards = scenes.map((s, i) => { const c = document.createElement("div");
    c.style.cssText = narrow ? "display:flex;flex-direction:column;gap:4px;padding:8px 4px" : "min-height:146px;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:8px 4px;transition:opacity .3s";
    c.innerHTML = `<span style="font:600 11px var(--f-mono);color:var(--muted)">${i + 1} / ${scenes.length}${narrow ? "" : i < scenes.length - 1 ? " · scroll ↓" : ""}</span><b style="font:700 20px var(--f-display);color:var(--fg)">${esc(s.head)}</b><span style="font-size:14px;color:var(--fg-2)">${esc(s.text)}</span>`;
    box.appendChild(c); return c; });
  ctx.el.appendChild(box);
  let cur = -1, mark = () => {};
  const show = (i: number, quiet = false) => {
    if (i === cur) return; const s = scenes[i], prevMax = y.domain()[1]; cur = i; mark();
    cards.forEach((c, j) => (narrow ? (c.style.display = j === i ? "flex" : "none") : (c.style.opacity = j === i ? "1" : "0.3")));
    y.domain([0, s.max]); const t = dur(ctx, 800);
    if (prevMax !== s.max) { drawAxis(t); if (!quiet) ctx.sound.whoosh(); } else if (!quiet) ctx.sound.tick();
    bars.transition().duration(t).ease(d3.easeCubicInOut).attr("y", (r) => y(Math.min(r.objects, s.max))).attr("height", (r) => y(0) - y(Math.min(r.objects, s.max)))
      .style("fill", (r) => (r.year >= s.from && r.year <= s.to ? ctx.ink(0) : ctx.rest));
    const cut = d.filter((r) => r.objects > s.max).length;
    clipNote.text(cut ? `${cut} later years run off the top` : "");
    ctx.detail({ label: s.head, value: s.text });
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) show(cards.indexOf(e.target as HTMLDivElement)); }), { root: box, threshold: 0.6 });
  if (!narrow) cards.forEach((c) => io.observe(c));
  // the controls live in the drawing, under the captions: previous, one dot per scene, next (the chart is self-contained)
  const go = (i: number) => { const k = (i + scenes.length) % scenes.length; if (narrow) show(k); else box.scrollTo({ top: cards[k].offsetTop - box.offsetTop, behavior: ctx.reduced ? "auto" : "smooth" }); };
  const nav = document.createElement("div"); nav.style.cssText = "display:flex;align-items:center;justify-content:center;gap:6px;margin-top:8px";
  const btn = (label: string, aria: string, on: () => void) => { const b = document.createElement("button"); b.type = "button"; b.className = "cr-chip"; b.textContent = label; b.setAttribute("aria-label", aria);
    b.style.cssText = "padding:2px 10px;font-size:13px"; b.addEventListener("click", on); nav.appendChild(b); return b; };
  btn("‹", "Previous scene", () => go(cur - 1));
  const dots = scenes.map((sc, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", `Scene ${i + 1}: ${sc.head}`);
    b.style.cssText = "width:22px;height:22px;padding:0;border:0;background:none;cursor:pointer;display:grid;place-items:center"; b.innerHTML = `<i style="display:block;width:8px;height:8px;border-radius:50%;background:var(--rest);transition:background .2s,transform .2s"></i>`;
    b.addEventListener("click", () => go(i)); nav.appendChild(b); return b; });
  btn("›", "Next scene", () => go(cur + 1));
  ctx.el.appendChild(nav);
  mark = () => dots.forEach((b, j) => { const i = b.firstElementChild as HTMLElement; i.style.background = j === cur ? ctx.ink(0) : "var(--rest)"; i.style.transform = j === cur ? "scale(1.25)" : ""; b.setAttribute("aria-current", String(j === cur)); });
  show(0, true); ctx.detail(null);
  ctx.onEnter(() => { bars.attr("height", 0).attr("y", y(0)).transition().duration(dur(ctx, 600)).delay((_r, i) => i * 8).attr("y", (r) => y(Math.min(r.objects, y.domain()[1]))).attr("height", (r) => y(0) - y(Math.min(r.objects, y.domain()[1]))); });
  return () => io.disconnect();
};
export default render;
