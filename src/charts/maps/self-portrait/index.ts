import * as d3 from "d3";
import rough from "roughjs";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Q = { time: string; mag: number; depth: number; place: string; lat: number; lon: number };
const HOUR = 36e5, DAY = 864e5;
// column spans, smallest first: the first that fits the data in at most `max` columns is used; month and year are calendar ones, the rest rolling blocks
const SPANS = [
  { unit: "hour", ms: HOUR, max: 12, sub: "minute", subMs: 6e4, fmt: "%H:%M" },
  { unit: "day", ms: DAY, max: 10, sub: "hour", subMs: HOUR, fmt: "%a %-d" },
  { unit: "week", ms: 7 * DAY, max: 10, sub: "day", subMs: DAY, fmt: "%-d %b" },
  { unit: "month", ms: 0, max: 12, sub: "day", subMs: DAY, fmt: "%b", cal: d3.utcMonth },
  { unit: "year", ms: 0, max: Infinity, sub: "week", subMs: 7 * DAY, fmt: "%Y", cal: d3.utcYear },
];

const render: ChartRender = (ctx) => {
  const { generated, quakes } = ctx.data as { generated?: string; quakes: Q[] };
  // columns from the data's own span, ending at `generated` (or the last event): hours, days, weeks, months or years
  const ts = quakes.map((q) => +new Date(q.time)).filter(Number.isFinite), tMax = d3.max(ts) ?? 0, end = generated ? +new Date(generated) : tMax, tMin = d3.min(ts.filter((t) => t <= end)) ?? end - DAY;
  const SP = SPANS.find((s) => (s.cal ? s.cal.count(s.cal.floor(new Date(tMin)), new Date(end)) + 1 : Math.max(1, Math.ceil((end - tMin + 1) / s.ms))) <= s.max)!;
  const N = SP.cal ? SP.cal.count(SP.cal.floor(new Date(tMin)), new Date(end)) + 1 : Math.max(1, Math.ceil((end - tMin + 1) / SP.ms));
  const colStart = (k: number) => (SP.cal ? +SP.cal.offset(SP.cal.floor(new Date(tMin)), k) : end - (N - k) * SP.ms), start = colStart(0);
  const colOf = (t: number) => (SP.cal ? SP.cal.count(SP.cal.floor(new Date(tMin)), new Date(t)) : Math.min(N - 1, Math.floor((t - start) / SP.ms)));
  const span = N === 1 ? `A ${SP.unit}` : SP.unit === "day" && N === 7 ? "A week" : `${N} ${SP.unit}s`;
  const qs = quakes.map((q) => ({ ...q, t: +new Date(q.time) })).filter((q) => q.t > start - (SP.cal ? 1 : 0) && q.t <= end)
    .map((q) => { const day = colOf(q.t), a = colStart(day); return { ...q, day, into: (q.t - a) / (colStart(day + 1) - a) }; });
  // units from the fields: magnitudes keep their M-labels and the meta's fill line; any other amount is scaled to its own range
  const f = num(ctx, "mag"), fd = num(ctx, "depth"), isMag = f.unit === "magnitude", noun = hint<string>(ctx, "noun") ?? "events"; // "quakes" for the example
  const mags = qs.map((q) => q.mag).sort(d3.ascending), [m0, m1] = [mags[0] ?? 0, mags[mags.length - 1] ?? 1];
  const mag = (m: number) => (isMag ? `M${m}` : f.short(m)), TH = (isMag ? hint(ctx, "filled") : undefined) ?? d3.quantile(mags, 0.9) ?? m1;
  // depth bands: the meta's (70 and 300 km) while depth is still in km, else the data's own thirds
  const ds = qs.map((q) => q.depth).sort(d3.ascending), hb = fd.unit === "km" ? hint<number[]>(ctx, "depthBands") : undefined;
  const [c0, c1] = hb ?? [d3.quantile(ds, 1 / 3) ?? 0, d3.quantile(ds, 2 / 3) ?? 0].map((v) => +d3.format(".2~r")(v));
  const DEPTH = [{ name: `shallow, under ${fd(c0)}`, max: c0 }, { name: `middle, ${fd.short(c0)} to ${fd(c1)}`, max: c1 }, { name: `deep, over ${fd(c1)}`, max: Infinity }];
  const band = (q: Q) => DEPTH.findIndex((b) => q.depth < b.max);
  const W = 600, H = 400, g = ctx.svg(W, H), svgEl = g.node()!, rc = rough.svg(svgEl);
  const card = g.append("g");
  const front = card.append("g"), back = card.append("g").style("display", "none");
  // the postcard
  const paper = (into: d3.Selection<SVGGElement, unknown, null, undefined>, seed: number) => {
    into.append("rect").attr("x", 6).attr("y", 6).attr("width", W - 12).attr("height", H - 12).attr("rx", 10).style("fill", "var(--raise)");
    const edge = rc.rectangle(8, 8, W - 16, H - 16, { roughness: 1.4, stroke: "currentColor", strokeWidth: 1.2, seed });
    into.append(() => edge as any).style("color", "var(--muted)");
  };
  paper(front, 3); paper(back, 4);
  // one column per span (days for the example)
  const X0 = 34, X1 = 440, Y0 = 62, Y1 = 356, cw = (X1 - X0) / N;
  const fmtDay = d3.utcFormat(SP.cal && SP.unit === "month" && new Date(start).getUTCFullYear() !== new Date(end).getUTCFullYear() ? "%b %y" : SP.fmt);
  const lw = d3.max(d3.range(N), (k) => fmtDay(new Date(colStart(k))).length)! * 6.2, every = Math.ceil(lw / ((X1 - X0) / N - 2));
  for (let k = 0; k < N; k++) {
    if (k % every === 0) front.append("text").attr("class", "lab").attr("x", X0 + cw * (k + 0.5)).attr("y", Y0 - 14).attr("text-anchor", "middle").style("font-size", "11px").style("font-style", "italic").text(fmtDay(new Date(colStart(k))));
    if (k) front.append(() => rc.line(X0 + cw * k, Y0 - 4, X0 + cw * k, Y1 + 4, { roughness: 1.2, stroke: "currentColor", strokeWidth: 0.6, seed: 20 + k }) as any).style("color", "var(--grid)");
  }
  front.append("text").attr("class", "big").attr("x", X0).attr("y", 30).style("font-size", "20px").style("font-style", "italic").text(`${span} of ${hint<string>(ctx, "activity") ?? noun}`);
  // one hand-drawn ring per quake
  const size = (m: number) => 4 + ((m - m0) / (m1 - m0 || 1)) * 20.8;
  const marks = front.append("g").selectAll("g").data(qs).join("g").attr("class", "q");
  marks.each(function (q, i) {
    const cx = X0 + cw * q.day + cw * (0.14 + 0.72 * ((q.t / SP.subMs) % 1)), cy = Y0 + (Y1 - Y0) * q.into, b = band(q);
    const node = rc.circle(cx, cy, size(q.mag), { roughness: 1.1, stroke: "currentColor", strokeWidth: q.mag >= TH ? 1.4 : 1, fill: q.mag >= TH ? "currentColor" : undefined, fillStyle: "hachure", hachureGap: 2.6, fillWeight: 0.7, seed: i + 7 });
    const s = d3.select(this).style("color", ctx.ink(b)); s.append(() => node as any);
    s.append("circle").attr("cx", cx).attr("cy", cy).attr("r", Math.max(5, size(q.mag) / 2)).style("fill", "transparent");
  });
  bind(ctx, marks, (q) => ({ label: `${isMag ? `M${q.mag.toFixed(1)}` : f.short(q.mag)}, ${q.place}`, value: `${fd(q.depth)} deep`, note: d3.utcFormat("%-d %b, %H:%M UTC")(new Date(q.t)) }), (q) => Math.round(((q.mag - m0) / (m1 - m0 || 1)) * 7));
  // the right-hand strip: a stamp and a note, as on a postcard
  const big = qs.reduce((m, q) => (q.mag > m.mag ? q : m), qs[0]);
  const st = front.append("g").attr("transform", "translate(462,26)");
  st.append(() => rc.rectangle(0, 0, 112, 92, { roughness: 1.6, stroke: "currentColor", strokeWidth: 1, seed: 40 }) as any).style("color", ctx.ink(0));
  st.append("text").attr("class", "big").attr("x", 56).attr("y", 52).attr("text-anchor", "middle").style("font-size", "34px").style("fill", ctx.ink(0)).text(qs.length);
  st.append("text").attr("class", "lab").attr("x", 56).attr("y", 76).attr("text-anchor", "middle").style("font-size", "11px").text(isMag ? `${noun}, M${Math.round(m0 * 2) / 2}+` : noun);
  const busy = d3.greatest(d3.range(N), (k) => qs.filter((q) => q.day === k).length)!, where = big.place.split(" of ").pop()!.split(", ");
  const bl = `busiest ${SP.unit}: ${fmtDay(new Date(colStart(busy)))},`; // a long one takes two lines
  const lines = [`Dear reader,`, ...(bl.length > 20 ? [`busiest ${SP.unit}:`, `${fmtDay(new Date(colStart(busy)))},`] : [bl]), `${qs.filter((q) => q.day === busy).length} ${noun}.`, `Biggest: ${isMag ? mag(big.mag) : f(big.mag)}`, `near ${where[0]}`, `${where.slice(1).join(", ")}.`, `Turn me over`, `for the key.`].filter((t) => t !== ".");
  lines.forEach((t, i) => front.append("text").attr("class", "lab").attr("x", 462).attr("y", 152 + i * 22).style("font-size", "12px").style("font-style", "italic").text(t));
  for (let i = 0; i < lines.length; i++) front.append(() => rc.line(460, 157 + i * 22, 578, 157 + i * 22, { roughness: 0.8, stroke: "currentColor", strokeWidth: 0.5, seed: 60 + i }) as any).style("color", "var(--line)");
  // the back: the key
  back.append("text").attr("class", "big").attr("x", 34).attr("y", 40).style("font-size", "20px").style("font-style", "italic").text("How to read the front");
  const key = back.append("g").attr("transform", "translate(40,70)");
  d3.ticks(m0, m1, 4).forEach((m, i) => { const x = 20 + i * 64; key.append(() => rc.circle(x, 30, size(m), { roughness: 1.1, stroke: "currentColor", fill: m >= TH ? "currentColor" : undefined, fillStyle: "hachure", hachureGap: 2.6, seed: 80 + i }) as any).style("color", "var(--fg)");
    key.append("text").attr("class", "v").attr("x", x).attr("y", 72).attr("text-anchor", "middle").style("font-size", "11px").text(mag(m)); });
  key.append("text").attr("class", "lab").attr("x", 0).attr("y", 100).style("font-size", "12px").text(`Ring size is ${isMag ? "magnitude" : f.word || "the value"}; from ${mag(TH)} the ring is filled in.`);
  DEPTH.forEach((b, i) => { const y = 140 + i * 30; key.append(() => rc.circle(20, y, 16, { roughness: 1.1, stroke: "currentColor", strokeWidth: 1.4, seed: 90 + i }) as any).style("color", ctx.ink(i));
    key.append("text").attr("class", "lab").attr("x", 40).attr("y", y + 4).style("font-size", "12px").text(`${b.name}: ${qs.filter((q) => band(q) === i).length} ${noun}`); });
  key.append("text").attr("class", "lab").attr("x", 0).attr("y", 250).style("font-size", "12px").text(`Each column is ${SP.unit === "hour" ? "an" : "a"} ${SP.unit}; a ring sits lower the later in the ${SP.unit} it ${hint<string>(ctx, "verb") ?? "happened"},`);
  key.append("text").attr("class", "lab").attr("x", 0).attr("y", 268).style("font-size", "12px").text(`and further right the later in its ${SP.sub}.`);
  back.append("text").attr("class", "lab").attr("x", W - 30).attr("y", H - 24).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(ctx.meta.source?.publisher ? `Data: ${ctx.meta.source.publisher}` : "");
  // flip
  let showingBack = false;
  const swap = () => { showingBack = !showingBack; front.style("display", showingBack ? "none" : ""); back.style("display", showingBack ? "" : "none"); };
  const flip = () => { ctx.sound.whoosh(); if (ctx.reduced) return swap();
    card.transition().duration(260).ease(d3.easeCubicIn).attr("transform", `translate(${W / 2},0) scale(0.01,1) translate(${-W / 2},0)`)
      .on("end", () => { swap(); card.transition().duration(260).ease(d3.easeCubicOut).attr("transform", `translate(0,0)`); }); };
  ctx.button("Turn over", flip);
  ctx.onEnter(() => marks.style("opacity", 0).transition().duration(dur(ctx, 300)).delay((q) => q.day * 220 + q.into * 200).style("opacity", 1));
};
export default render;
