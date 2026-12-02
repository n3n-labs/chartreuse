import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { place: string; code: string; year: number; people: number };

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => a.people - b.people);
  // phones (docs/mobile.md): a 340-wide drawing; on the overview line only the stop in view is named (tap a stop or a row to move)
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, top = 74, rowH = narrow ? fillRow(ctx, 340, d.length, top + 52, 34, 50) : 34, H = top + 28 + d.length * rowH + 24, L = narrow ? 92 : 104, R = narrow ? 58 : 78, g = ctx.svg(W, H);
  const fp = num(ctx, "people"), nf = d3.format(",");
  const short = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)} bn` : v >= 1e6 ? `${(v / 1e6).toFixed(1)} m` : v >= 100 ? nf(Math.round(v)) : d3.format(".3~g")(v));
  // the overview: every stop on one log line, over the data's own range
  const pos0 = d.map((r) => r.people).filter((v) => v > 0), lo = d3.min(pos0) ?? 1, hi = d3.max(pos0) ?? 10;
  const lg = d3.scaleLog().domain([lo / 2, hi * 1.5]).range([24, W - 24]);
  g.append("line").attr("x1", lg.range()[0]).attr("x2", lg.range()[1]).attr("y1", 34).attr("y2", 34).style("stroke", "var(--line)").attr("stroke-width", 2);
  const decs = d3.range(Math.ceil(Math.log10(lo / 2)), Math.floor(Math.log10(hi * 1.5)) + 1).map((e) => 10 ** e), dec = decs.filter((_v, i) => i % Math.ceil(decs.length / 8) === 0);
  g.selectAll("text.dec").data(dec).join("text").attr("x", (v) => lg(v)).attr("y", 58).attr("text-anchor", "middle").style("font-size", "9px").style("font-family", "var(--f-mono)").text((v) => (v >= 1e9 ? `${v / 1e9} bn` : v >= 1e6 ? `${v / 1e6} m` : v >= 1e3 ? `${v / 1e3}k` : `${v}`));
  g.selectAll("line.dec").data(dec).join("line").attr("x1", (v) => lg(v)).attr("x2", (v) => lg(v)).attr("y1", 30).attr("y2", 38).style("stroke", "var(--muted)");
  const stops = g.append("g").selectAll("g").data(d).join("g").attr("transform", (r) => `translate(${lg(r.people)},34)`);
  stops.append("circle").attr("r", 5).style("fill", "var(--surface)").style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  stops.append("text").attr("class", "lab").attr("y", -10).attr("text-anchor", "middle").style("font-size", "10px").text((r) => (r.place.length > 10 ? r.code : r.place));
  const lens = g.append("rect").attr("y", 24).attr("height", 20).attr("rx", 10).style("fill", ctx.ink(0)).style("opacity", 0.18);
  g.append("text").attr("x", narrow ? 0 : 24).attr("y", 12).style("font-size", "10px").text(narrow ? "every stop, on a log line (ticks 10× apart)" : "every stop, on a log line (each tick 10× the last)");
  // the zoomed view: a plain linear scale from zero to just past the current stop
  const x = d3.scaleLinear().range([L, W - R]);
  const zoomLab = g.append("text").attr("class", "lab").attr("x", narrow ? 0 : L).attr("y", top + 12).style("font-size", "11px").style("font-weight", 700);
  const grid = g.append("g");
  const row = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(0,${top + 28 + i * rowH})`);
  row.append("rect").attr("x", 0).attr("y", 0).attr("width", W).attr("height", rowH - 4).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", L - 8).attr("y", rowH / 2 + 2).attr("text-anchor", "end").style("font-size", "11.5px").text((r) => r.place);
  const bar = row.append("rect").attr("x", L).attr("y", 6).attr("height", rowH - 16).attr("rx", 4);
  const val = row.append("text").attr("class", "v").attr("y", rowH / 2 + 2).style("font-size", "10.5px");
  const clipId = `sj-${Math.round(Math.random() * 1e9)}`;
  g.append("clipPath").attr("id", clipId).append("rect").attr("x", L).attr("y", -2000).attr("width", W - R - L + 2).attr("height", 4000);
  bar.attr("clip-path", `url(#${clipId})`);
  let pos = d.length - 1;
  const draw = (p: number) => {
    pos = p; const a = Math.floor(p), f = p - a, b = Math.min(a + 1, d.length - 1);
    const v = Math.exp(Math.log(d[a].people) * (1 - f) + Math.log(d[b].people) * f); // glide in log space
    const max = v * 1.08; x.domain([0, max]);
    lens.attr("x", lg(v / 3)).attr("width", lg(v * 1.08) - lg(v / 3));
    zoomLab.text(`Zoomed to 0 – ${short(max)}${fp.word ? ` ${fp.word}` : ""}${narrow ? ", linear" : " (a plain, linear scale)"}`);
    grid.selectAll("line").data(x.ticks(4)).join("line").attr("x1", (t) => x(t)).attr("x2", (t) => x(t)).attr("y1", top + 22).attr("y2", H - 20).style("stroke", "var(--grid)");
    grid.selectAll("text").data(x.ticks(4)).join("text").attr("x", (t) => x(t)).attr("y", H - 6).attr("text-anchor", "middle").style("font-size", "9px").style("font-family", "var(--f-mono)").text((t) => (t >= 1e9 ? `${+(t / 1e9).toFixed(2)} bn` : t >= 1e6 ? `${+(t / 1e6).toFixed(1)} m` : t >= 1 ? nf(t) : d3.format("~g")(t)));
    const near = Math.round(p);
    bar.attr("width", (r) => Math.max(0.8, Math.min(x(r.people), W - R + 30) - L)).style("fill", (_r, i) => (i === near ? ctx.ink(0) : i < near ? ctx.rest : `color-mix(in oklab, ${ctx.ink(0)} 35%, var(--surface))`));
    val.attr("x", (r) => (r.people > max ? W - R + 6 : Math.max(x(r.people), L) + 6)).text((r) => (r.people > max ? `→ ${nf(Math.round(r.people / max))}×` : short(r.people)))
      .style("fill", (r) => (r.people > max ? "var(--muted)" : null));
    stops.select("circle").style("fill", (_r, i) => (i === near ? ctx.ink(0) : "var(--surface)"));
    if (narrow) stops.select("text").style("opacity", (_r, i) => (i === near ? 1 : 0));
  };
  draw(pos);
  // the slider: drag to zoom between stops
  const slider = d3.select(ctx.controls).append("label").style("display", "flex").style("gap", "10px").style("align-items", "center").style("width", "100%").style("font-size", "13px").style("color", "var(--fg-2)");
  slider.append("span").text("Zoom");
  const input = slider.append("input").attr("type", "range").attr("min", 0).attr("max", d.length - 1).attr("step", 0.01).attr("value", pos).style("flex", "1").attr("aria-label", "Zoom between the stops");
  let lastStop = Math.round(pos);
  input.on("input", function () { const p = +(this as HTMLInputElement).value; draw(p); const s = Math.round(p); if (s !== lastStop) { lastStop = s; ctx.sound.tick(); ctx.detail(info(d[s])); } });
  const info = (r: Row) => ({ label: r.place, value: fp(r.people), note: `${r.year} · ${r.people / d[0].people < 10 ? (r.people / d[0].people).toFixed(1) : nf(Math.round(r.people / d[0].people))}× ${d[0].place}` });
  bind(ctx, row, info, (r) => d.indexOf(r));
  bind(ctx, stops, info, (r) => d.indexOf(r));
  const glide = (to: number, ms: number) => { const from = pos; input.property("value", to); if (!ms) return draw(to); g.interrupt().transition().duration(ms).ease(d3.easeCubicInOut).tween("z", () => (t) => draw(from + (to - from) * t)); };
  row.on("click.go", (_e, r) => glide(d.indexOf(r), dur(ctx, 900)));
  stops.on("click.go", (_e, r) => glide(d.indexOf(r), dur(ctx, 900)));
  ctx.play(d.length, (i) => { glide(i, dur(ctx, 600)); ctx.detail(info(d[i])); }, d.map((r) => r.place));
  // on arrival: start zoomed on the smallest place, then pull back to the world
  ctx.onEnter(() => { if (ctx.reduced) return; draw(0); input.property("value", 0); glide(d.length - 1, 3200); });
  return () => g.interrupt();
};
export default render;
