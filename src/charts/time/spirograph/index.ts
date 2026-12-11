import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow, hint } from "../../../lib/kit";

type Cycle = { cycle: number | string; start: string; months: number[] };
// the start at any grain: "1964", "1964-10", "1964-10-01" or an ISO date-time; its grain is the step between values unless hints.step says
const UNIT: Record<string, [d3.CountableTimeInterval, string, string]> = { year: [d3.utcYear, "%Y", "%Y"], month: [d3.utcMonth, "%b %Y", "%Y"], day: [d3.utcDay, "%-d %b %Y", "%-d %b"], hour: [d3.utcHour, "%-d %b %H:%M", "%-d %b"], minute: [d3.utcMinute, "%H:%M", "%H:%M"] };
const parse = (v: string | number) => { const s = String(v).trim().replace(" ", "T");
  return new Date(/^\d{4}$/.test(s) ? `${s}-01-01T00:00:00Z` : /^\d{4}-\d\d$/.test(s) ? `${s}-01T00:00:00Z` : /^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00:00Z` : /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`); };
const grainOf = (v: string | number) => { const s = String(v).trim(); return /^\d{4}$/.test(s) ? "year" : /^\d{4}-\d\d$/.test(s) ? "month" : /^\d{4}-\d\d-\d\d$/.test(s) ? "day" : "hour"; };

const render: ChartRender = (ctx) => {
  const f = num(ctx, "months");
  const cs = ctx.data as Cycle[], max = d3.max(cs, (c) => d3.max(c.months)!)! || 1, longest = d3.max(cs, (c) => c.months.length)!;
  // steps per full turn of the pen (hints.turn: 132 months, an eleven-year cycle, in the example), else the longest cycle; a hint far from the data is ignored
  const hTurn = hint<number>(ctx, "turn"), ownTurn = !!hTurn && longest >= hTurn * 0.8 && longest <= hTurn * 1.2, TURN = ownTurn ? hTurn! : longest;
  const unit = hint<string>(ctx, "step") ?? grainOf(cs[0]?.start ?? ""), [iv, fLong, fShort] = UNIT[unit] ?? UNIT.month;
  // steps per loop (hints.loop: a year of months in the example, used with its own turn), else a natural cycle of the step: 12 months, 24 hours, 7 days, or about 11 loops a turn
  const hLoop = hint<number>(ctx, "loop"), fits = (k?: number) => !!k && TURN / k >= 3 && TURN / k <= 40, nat = ({ month: 12, hour: 24, day: 7 } as Record<string, number>)[unit];
  const LOOP = ownTurn && fits(hLoop) ? hLoop! : fits(nat) ? nat : Math.max(2, Math.round(TURN / 11));
  const cw = hint<string>(ctx, "cycleWord"), lw = hint<string>(ctx, "loopWord") ?? "loop", cname = (c: Cycle) => (cw ? `${cw} ${c.cycle}` : String(c.cycle));
  const narrow = ctx.width < 520; // phones (docs/mobile.md): two columns of 170, rows fill the height
  const COLS = narrow ? 2 : 3, W = narrow ? 340 : 600, PW = W / COLS, PH = narrow ? fillRow(ctx, W, Math.ceil(cs.length / COLS), 8, 196, 240) : 196, H = Math.ceil(cs.length / COLS) * PH + 8, g = ctx.svg(W, H);
  const Rb = 26, loop = d3.scaleLinear().domain([0, max]).range([3, 60]);
  const ym = (c: Cycle, k: number, f = fLong) => d3.utcFormat(f)(iv.offset(parse(c.start), k));
  // the pen: circles once per turn, loops once per LOOP steps, loop size = the value
  const pen = (c: Cycle, k: number) => { const i = Math.floor(k), f = k - i, v = (c.months[i] ?? 0) * (1 - f) + (c.months[Math.min(i + 1, c.months.length - 1)] ?? 0) * f;
    // each year the pen swings out and back along a loop: radial (1 - cos) and sideways (sin) at the same rate draw one petal
    const a = (k / TURN) * Math.PI * 2 - Math.PI / 2, b = (k / LOOP) * Math.PI * 2, L = loop(v), out = Rb + L * (0.5 - 0.5 * Math.cos(b)), side = L * 0.42 * Math.sin(b);
    return [Math.cos(a) * out - Math.sin(a) * side, Math.sin(a) * out + Math.cos(a) * side] as [number, number]; };
  const curve = (c: Cycle) => d3.range(0, c.months.length - 1 + 1e-9, 0.25).map((k) => pen(c, k));
  const home = (i: number) => [PW * (i % COLS) + PW / 2, PH * Math.floor(i / COLS) + PH / 2 + 4] as [number, number];
  const flower = g.selectAll("g.f").data(cs).join("g").attr("class", "f").attr("transform", (_c, i) => `translate(${home(i)}) scale(1)`);
  flower.append("circle").attr("r", Rb).style("fill", "none").style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
  const path = flower.append("path").attr("d", (c) => d3.line().curve(d3.curveCatmullRom)(curve(c))).style("fill", "none").style("stroke", (_c, i) => (i < 6 ? ctx.ink(i) : ctx.rest)).attr("stroke-width", 1.3).attr("vector-effect", "non-scaling-stroke").attr("stroke-linejoin", "round").style("opacity", 0.9);
  const lab = flower.append("g").attr("transform", `translate(0,${-PH / 2 + 12})`);
  lab.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700).style("fill", (_c, i) => (i < 6 ? ctx.ink(i) : ctx.rest)).text(cname);
  // dates and peak under each flower, on two lines when they would run into the next column
  const when = (c: Cycle) => `${ym(c, 0, fShort)}–${c.months.length >= TURN - LOOP ? ym(c, c.months.length - 1, fShort) : "now"}`, pk = (c: Cycle) => `peak ${f.short(d3.max(c.months)!)}`, two = (c: Cycle) => (when(c).length + pk(c).length + 3) * 7.2 > PW - 8;
  const foot = flower.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", (c) => PH / 2 - (two(c) ? 20 : 8)).style("font-size", "10px").style("fill", "var(--muted)");
  foot.append("tspan").text((c) => (two(c) ? when(c) : `${when(c)} · ${pk(c)}`));
  foot.filter(two).append("tspan").attr("x", 0).attr("dy", 12).text(pk);
  // hit points: one per month, so every value is readable
  const hits = flower.append("g").selectAll("circle").data((c) => c.months.map((v, k) => ({ c, v, k }))).join("circle")
    .attr("cx", (p) => pen(p.c, p.k)[0]).attr("cy", (p) => pen(p.c, p.k)[1]).attr("r", 3.5).style("fill", "transparent");
  bind(ctx, hits, (p) => ({ label: `${cname(p.c)}, ${ym(p.c, p.k)}`, value: f(p.v), note: `${lw} ${Math.floor(p.k / LOOP) + 1} of the cycle` }), (p) => Math.round((p.v / max) * 7));
  // overlay: every flower on one centre
  let together = false;
  ctx.button("Overlay", (b) => { together = !together; b.setAttribute("aria-pressed", String(together)); ctx.sound.whoosh();
    flower.transition().duration(dur(ctx, 800)).ease(d3.easeCubicInOut).attr("transform", (_c, i) => (together ? `translate(${W / 2},${H / 2}) scale(1.75)` : `translate(${home(i)}) scale(1)`));
    flower.selectAll("text").transition().duration(dur(ctx, 300)).style("opacity", together ? 0 : 1); }, false);
  ctx.onEnter(() => path.each(function () { const p = d3.select(this), len = (this as SVGPathElement).getTotalLength();
    p.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(dur(ctx, 3200)).ease(d3.easeLinear).attr("stroke-dashoffset", 0).on("end", () => p.attr("stroke-dasharray", null)); }));
};
export default render;
