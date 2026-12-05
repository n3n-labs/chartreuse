import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, axisX, dur, num, domainFor, fillRow, clip } from "../../../lib/kit";

type Row = { city: string; date: string; tmax: number };

const rng = (s: number) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)), ((s ^= s >>> 16) >>> 0) / 4294967296);
const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const render: ChartRender = (ctx) => {
  const all = ctx.data as Row[];
  // one lane per city, in the data's order (six at most); the pair the counter compares is meta.hints.pair ("London; Paris"), else the first two
  const named = [...new Set(all.map((r) => r.city))], CITIES = named.slice(0, 6), rows = all.filter((r) => CITIES.includes(r.city));
  const hp = String((ctx.meta.hints ?? {}).pair ?? "").split(";").map((t) => t.trim()).filter((t) => CITIES.includes(t));
  const [A, Z] = hp.length === 2 && hp[0] !== hp[1] ? hp : CITIES, two = !!Z;
  const noun = String((ctx.meta.hints ?? {}).noun ?? "places"), n = CITIES.length;
  const across = (n === 1 ? `in ${CITIES[0]}` : `${n === 2 ? "both" : `all ${["three", "four", "five", "six"][n - 3]}`} ${noun}`) + (named.length > n ? ` (the first ${n} of ${named.length})` : "");
  const at = d3.rollup(rows, (v) => v[0].tmax, (r) => r.date, (r) => r.city);
  // only days with a value in every lane can be drawn
  const dates = [...at.keys()].filter((d) => CITIES.every((c) => Number.isFinite(at.get(d)!.get(c)))).sort();
  // a fixed shuffled order of real days: each frame is one July day that actually happened
  const rnd = rng(2025), order = dates.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const N = Math.min(40, dates.length);
  const f = num(ctx, "tmax");
  // the month the days come from (July for the example), named from the data
  const month = d3.greatest(d3.rollups(dates, (v) => v.length, (d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" })), (e) => e[1])?.[0] ?? "";
  const narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the day and both tallies stacked on the left above the lanes
  const W = narrow ? 340 : 600, L = narrow ? 64 : 70, R = narrow ? 16 : 24, T = narrow ? 104 : 64, lane = narrow ? fillRow(ctx, 340, CITIES.length, 140, 64, 110) : 56, H = narrow ? T + CITIES.length * lane + 34 : Math.max(300, T + CITIES.length * lane + 36), g = ctx.svg(W, H);
  const x = d3.scaleLinear().domain(domainFor(ctx, rows.map((r) => r.tmax), "tmax", { zero: false })).range([L, W - R]);
  axisX(g, x, T + CITIES.length * lane + 4, 8, (v) => f.short(v));
  const head = g.append("text").attr("class", "big").attr("x", narrow ? 0 : L).attr("y", 26).style("font-size", "20px");
  const sub = g.append("text").attr("class", "lab").attr("x", narrow ? 0 : L).attr("y", narrow ? 46 : 44).style("font-size", "11px");
  const tally = g.append("text").attr("class", "v").attr("x", narrow ? 0 : W - R).attr("y", narrow ? 68 : 26).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px");
  const tally2 = g.append("text").attr("class", "lab").attr("x", narrow ? 0 : W - R).attr("y", narrow ? 85 : 44).attr("text-anchor", narrow ? "start" : "end").style("font-size", "11px");
  const lanes = g.selectAll("g.l").data(CITIES).join("g").attr("class", "l").attr("transform", (_c, i) => `translate(0,${T + i * lane + lane / 2})`);
  lanes.append("text").attr("class", "lab").attr("y", 4).style("font-weight", 600).text((c) => clip(c, 10));
  lanes.append("line").attr("x1", L).attr("x2", W - R).style("stroke", "var(--grid)");
  const ghosts = lanes.append("g");
  const ball = lanes.append("circle").attr("r", 10).style("fill", (_c, i) => ctx.ink(i)).style("stroke", "var(--surface)").attr("stroke-width", 2);
  const val = lanes.append("text").attr("class", "v").attr("y", -15).attr("text-anchor", "middle").style("font-size", "12px");
  let shown = 0;
  const draw = (k: number, animate: boolean) => {
    const d = order[k], m = at.get(d)!;
    head.text(day(d)); sub.text(`draw ${k + 1} of ${N}: one real ${month} day, ${across}`);
    ball.datum((c) => c).transition().duration(animate ? dur(ctx, 320) : 0).ease(d3.easeBackOut).attr("cx", (c) => x(m.get(c)!));
    val.transition().duration(animate ? dur(ctx, 320) : 0).attr("x", (c) => x(m.get(c)!)).text((c) => f.short(m.get(c)!));
    // every day drawn so far leaves a faint tick behind
    const seen = order.slice(0, k + 1);
    ghosts.selectAll("line").data((c) => seen.map((s) => ({ c, v: at.get(s)!.get(c)! }))).join("line").attr("x1", (e) => x(e.v)).attr("x2", (e) => x(e.v)).attr("y1", -9).attr("y2", 9)
      .style("stroke", (e) => ctx.ink(CITIES.indexOf(e.c))).style("opacity", 0.28).attr("stroke-width", 1.5);
    // the counter keeps score of the pair (a single lane has none)
    const beat = (s: string) => at.get(s)!.get(A)! > at.get(s)!.get(Z)!;
    if (two) { tally.text(`${A} beat ${Z} ${seen.filter(beat).length} of ${k + 1} times`); tally2.text(`over all ${dates.length} ${month} days: ${dates.filter(beat).length} of ${dates.length}`); }
    if (two && beat(d)) ctx.sound.chime(); else ctx.sound.tick();
    shown = k;
  };
  draw(N - 1, false);
  bind(ctx, ball, (c) => { const v = at.get(order[shown])!.get(c)!; return { label: `${c}, ${day(order[shown])}`, value: f(v), note: `${month} median ${f(d3.median(rows.filter((r) => r.city === c), (r) => r.tmax)!)}` }; }, (c) => CITIES.indexOf(c));
  let timer: d3.Timer | null = null;
  const run = () => { timer?.stop(); let k = 0; draw(0, true); timer = d3.interval(() => { k++; if (k >= N) { timer?.stop(); timer = null; return; } draw(k, true); }, 650); };
  ctx.button(`Draw ${N} ${month} days`, () => run());
  ctx.play(N, (i) => { timer?.stop(); draw(i, true); }, order.slice(0, N).map((d) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })));
  ctx.onEnter(() => run());
  return () => timer?.stop();
};
export default render;
