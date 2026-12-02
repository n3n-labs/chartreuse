import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { year: number; users: number };

// A cover card in one glance: eyebrow, a headline with one underlined word, the stat badge, and the line behind it on
// graph paper. Every word that carries a number is computed from the data.
const FOLD = ["", "", "twofold", "threefold", "fourfold", "fivefold", "sixfold", "sevenfold", "eightfold", "ninefold", "tenfold"];

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.year - b.year), first = d[0], last = d[d.length - 1];
  // narrow screens get a narrower card with a two-line headline, so it reads at 375 px without scrolling sideways
  const narrow = ctx.width < 520, W = narrow ? 400 : 600, H = narrow ? fillH(ctx, 400, 440, 900) : 390, L = 28, R = 28, T = narrow ? 150 : 112, B = 34;
  const g = ctx.svg(W, H).style("position", "relative").style("min-width", narrow ? "0" : "");
  // graph paper behind the plot only (CSS, under no text that has to pass a contrast check), fading in from the top
  const paper = document.createElement("div");
  Object.assign(paper.style, { position: "absolute", left: "0", right: "0", top: `${(T - 14) / H * 100}%`, bottom: "0", pointerEvents: "none", borderRadius: "10px",
    backgroundImage: "linear-gradient(var(--pattern-grid, var(--grid)) 1px, transparent 1px), linear-gradient(90deg, var(--pattern-grid, var(--grid)) 1px, transparent 1px)",
    backgroundSize: "14px 14px", maskImage: "linear-gradient(to bottom, transparent, #000 24%)", webkitMaskImage: "linear-gradient(to bottom, transparent, #000 24%)" });
  ctx.el.prepend(paper);

  // eyebrow and headline: "almost sixfold" comes from the first and last years
  const f = num(ctx, "users"), up = last.users >= first.users;
  const k = last.users / first.users, n = Math.min(10, Math.round(k)), word = k >= 1.5 ? FOLD[n] || `${n}-fold` : `${k.toFixed(1)}×`;
  if (ctx.meta.eyebrow) ctx.note.eyebrow(ctx.meta.eyebrow, { in: g, x: W / 2, y: 34, anchor: "middle" });
  const head = g.append("text").attr("class", "big").attr("x", W / 2).attr("y", 76).attr("text-anchor", "middle").style("font-size", "32px").style("letter-spacing", "-0.02em");
  const words = [hint<string>(ctx, "lead") ?? (up ? "Up" : "Down to"), `${k >= 1.5 && k < n - 0.05 ? "almost " : ""}${word}`];
  (narrow ? words : [words.join(" ")]).forEach((s, i) => head.append("tspan").attr("x", W / 2).attr("dy", i ? 38 : 0).text(s));
  ctx.note.underline(head, { word, ink: 0, delay: dur(ctx, 300) });

  // the line, with a dot every five years, on a soft area
  const x = d3.scaleLinear().domain([first.year, last.year]).range([L, W - R]);
  const y = d3.scaleLinear().domain([0, (d3.max(d, (r) => r.users) ?? 1) * 1.08]).range([H - B, T]);
  const area = g.append("path").datum(d).attr("d", d3.area<Row>().x((r) => x(r.year)).y0(H - B).y1((r) => y(r.users)).curve(d3.curveMonotoneX)).style("fill", "var(--fg)").style("opacity", 0.05);
  const line = g.append("path").datum(d).attr("d", d3.line<Row>().x((r) => x(r.year)).y((r) => y(r.users)).curve(d3.curveMonotoneX)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.2).attr("stroke-linecap", "round");
  const marks = d.filter((r) => (r.year - first.year) % 5 === 0 || r === last);
  const dots = g.append("g").selectAll("circle").data(marks).join("circle").attr("cx", (r) => x(r.year)).attr("cy", (r) => y(r.users)).attr("r", 4.5).style("fill", "var(--fg)").style("stroke", "var(--surface)").attr("stroke-width", 2);
  [first, last].forEach((r, i) => g.append("text").attr("class", "v").attr("x", x(r.year)).attr("y", H - 12).attr("text-anchor", i ? "end" : "start").style("font-size", "11px").style("fill", "var(--muted)").text(r.year));
  g.append("text").attr("class", "lab").attr("x", x(first.year) + 4).attr("y", y(first.users) + 22).style("font-size", "11px").text(`${f.short(first.users)} in ${first.year}`);
  const cur = g.append("circle").attr("r", 6).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2).style("opacity", 0);

  // the badge sits in the empty space above the early, low part of the line (never over the data)
  const sub = (r: Row) => `${hint<string>(ctx, "badge") ?? f.word} in ${r.year}`.trim();
  const badge = ctx.note.badge(f.short(last.users), sub(last), narrow ? { arrow: up ? "up" : "down", x: L + (W - L - R) * 0.3, y: T + 6, size: 22, delay: dur(ctx, 1500) } // phones: a smaller number, so it never runs into its words
    : { arrow: up ? "up" : "down", x: L + (W - L - R) * 0.3, y: T + 6, size: 30, delay: dur(ctx, 1500) });
  const show = (r: Row) => { badge.set(f.short(r.users), sub(r), up ? "up" : "down"); cur.attr("cx", x(r.year)).attr("cy", y(r.users)).style("opacity", r === last ? 0 : 1); };

  // read any year: a column per year
  const step = x(first.year + 1) - x(first.year);
  const hit = g.append("g").selectAll("rect").data(d).join("rect").attr("x", (r) => x(r.year) - step / 2).attr("width", step).attr("y", T).attr("height", H - B - T).style("fill", "transparent");
  bind(ctx, hit, (r) => ({ label: String(r.year), value: f(r.users), note: `${(r.users / first.users).toFixed(1)}× ${first.year}` }), (r) => d.indexOf(r) % 8);
  hit.on("pointerenter.s", (_e, r) => show(r)).on("pointerleave.s", () => show(last));
  ctx.play(d.length, (i) => { show(d[i]); ctx.detail({ label: String(d[i].year), value: f(d[i].users) }); }, d.map((r) => String(r.year)));
  ctx.detail({ label: String(last.year), value: f(last.users), note: `${k.toFixed(1)}× as many as in ${first.year}` });

  ctx.onEnter(() => {
    const len = (line.node() as SVGPathElement).getTotalLength(), t = dur(ctx, 1400);
    line.attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().duration(t).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => line.attr("stroke-dasharray", null));
    area.style("opacity", 0).transition().delay(t * 0.6).duration(dur(ctx, 600)).style("opacity", 0.05);
    dots.attr("r", 0).transition().delay((r) => t * ((r.year - first.year) / (last.year - first.year))).duration(dur(ctx, 260)).ease(d3.easeBackOut).attr("r", 4.5);
  });
};
export default render;
