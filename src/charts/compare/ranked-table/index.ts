import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, num, hint, fillRow } from "../../../lib/kit";

type Row = { place: string; mag: number; depth: number; date: string; tsunami: number; url: string };

// "2025 Kamchatka Peninsula, Russia Earthquake" → "Kamchatka Peninsula, Russia"
const tidy = (s: string) => s.replace(/^\d{4}\s+/, "").replace(/\s+Earthquake$/i, "").replace("Burma (Myanmar)", "Myanmar");
const fmtDate = d3.utcFormat("%e %b");

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).slice().sort((a, b) => b.mag - a.mag || a.date.localeCompare(b.date));
  // phones (docs/mobile.md): two lines a row on a 340-wide drawing, the place and value on the first, date, depth and the bar
  // on the second; rows fill the height
  const narrow = ctx.width < 520, top = 36, W = narrow ? 340 : 600, RH = narrow ? fillRow(ctx, W, d.length, top + 8, 40, 64) : 25, H = top + d.length * RH + 8, g = ctx.svg(W, H);
  const L2 = narrow ? 16 : 0; // the second line's offset
  const C = narrow ? { rank: 14, place: 32, date: 32, depth: 92, bar: 168, barW: 168, val: 336 } : { rank: 16, place: 38, date: 262, depth: 330, bar: 384, barW: 168, val: 596 };
  const top1 = d[0], f = num(ctx, "mag"), fd = num(ctx, "depth");
  // energy bars only make sense for earthquake magnitudes; any other unit gets plain bars of its value
  const isMag = f.unit === "magnitude";
  const energy = (m: number) => Math.pow(10, 1.5 * (m - top1.mag)); // share of the largest quake's energy
  let mode: "energy" | "mag" = isMag ? "energy" : "mag";
  // plain bars start at the hint (magnitude 6.5 in the example) when it is below every value, else at zero
  const low = d3.min(d, (r) => r.mag) ?? 0, hb = hint(ctx, "barsFrom"), from = hb != null && hb < low && hb >= 0 ? hb : Math.min(0, low);
  const len = (r: Row) => (mode === "energy" ? energy(r.mag) : top1.mag - from ? (r.mag - from) / (top1.mag - from) : 1) * C.barW;
  // header
  const hd = g.append("g").style("font-size", "10px");
  (narrow ? [["#", C.rank, "middle"], ["Where", C.place, "start"]] : [["#", C.rank, "middle"], ["Where", C.place, "start"], ["Date", C.date, "start"], ["Depth", C.depth, "start"]]).forEach(([t, x, a]) =>
    hd.append("text").attr("class", "lab").attr("x", x as number).attr("y", 16).attr("text-anchor", a as string).style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em").text(String(t).toUpperCase()));
  const barHead = hd.append("text").attr("class", "lab").attr("x", narrow ? 90 : C.bar).attr("y", 16).style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em");
  hd.append("text").attr("class", "lab").attr("x", C.val).attr("y", 16).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em").text((isMag ? hint<string>(ctx, "valueHead") : undefined) ?? clip((f.word || "value").toUpperCase(), 10));
  g.append("line").attr("x1", 0).attr("x2", W).attr("y1", top - 8).attr("y2", top - 8).style("stroke", "var(--line)");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", -4).attr("height", narrow ? RH - 2 : RH).attr("rx", 6).style("fill", (_r, i) => (i % 2 ? "transparent" : "var(--hl)")).style("opacity", 0.55);
  // rank badges: medal colour for the top one, quiet for the rest
  const rank = (r: Row) => d.filter((q) => q.mag > r.mag).length + 1; // ties share a rank
  row.append("circle").attr("cx", C.rank).attr("cy", RH / 2 - 4).attr("r", 10).style("fill", (r) => (rank(r) === 1 ? ctx.ink(4) : rank(r) <= 3 ? ctx.ink(4) : "var(--raise)"))
    .style("opacity", (r) => (rank(r) === 1 ? 1 : rank(r) <= 3 ? 0.55 : 1)).style("stroke", "var(--line)");
  row.append("text").attr("class", "v").attr("x", C.rank).attr("y", RH / 2).attr("text-anchor", "middle").style("font-size", "10px").style("font-weight", 700).text((r) => rank(r));
  row.append("text").attr("class", "lab").attr("x", C.place).attr("y", RH / 2).style("font-size", "12px").style("fill", "var(--fg)").text((r) => clip(tidy(r.place), narrow ? 34 : 33));
  row.append("text").attr("class", "v").attr("x", C.date).attr("y", RH / 2 + L2).style("font-size", narrow ? "11px" : "10.5px").style("fill", "var(--muted)").text((r) => fmtDate(new Date(r.date)));
  row.append("text").attr("class", "v").attr("x", C.depth).attr("y", RH / 2 + L2).style("font-size", narrow ? "11px" : "10.5px").style("fill", "var(--muted)").text((r) => fd(Math.round(r.depth)));
  row.append("rect").attr("x", C.bar).attr("y", RH / 2 - 9 + L2).attr("width", C.barW).attr("height", 7).attr("rx", 3.5).style("fill", "var(--grid)");
  const bar = row.append("rect").attr("x", C.bar).attr("y", RH / 2 - 9 + L2).attr("height", 7).attr("rx", 3.5).style("fill", (r) => (r === top1 ? ctx.ink(1) : ctx.ink(0)));
  row.append("text").attr("class", "v").attr("x", C.val).attr("y", RH / 2).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).text((r) => f.short(r.mag));
  const draw = (T = 0) => {
    barHead.text(mode === "energy" ? "ENERGY, SHARE OF #1" : `${clip((f.word || "value").toUpperCase(), 12)}${from ? " FROM " + f.short(from) : ""}`);
    (T ? bar.transition().duration(T).ease(d3.easeCubicInOut) : bar).attr("width", (r) => Math.max(2, len(r)));
  };
  draw();
  const info = (r: Row) => ({ label: tidy(r.place), value: `${isMag ? "Magnitude " + f.short(r.mag) : f(r.mag)} · ${r.date}`,
    note: r === top1 ? `the largest, at ${fd(Math.round(r.depth))} deep` : isMag ? `about 1/${Math.round(1 / energy(r.mag))} of the energy of #1` : top1.mag ? `${(r.mag / top1.mag).toFixed(2)}× #1` : undefined });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  if (isMag) {
    const bE = ctx.button("Bars: energy", () => { mode = "energy"; bE.setAttribute("aria-pressed", "true"); bM.setAttribute("aria-pressed", "false"); draw(dur(ctx, 700)); }, true);
    const bM = ctx.button("Bars: magnitude", () => { mode = "mag"; bM.setAttribute("aria-pressed", "true"); bE.setAttribute("aria-pressed", "false"); draw(dur(ctx, 700)); }, false);
  }
  ctx.play(d.length, (i) => { row.style("opacity", (_r, j) => (j === i ? 1 : 0.3)); ctx.detail(info(d[i])); }, d.map((r) => clip(tidy(r.place), 24)));
  const rest = isMag ? d3.sum(d.slice(1), (r) => energy(r.mag)) : 0;
  if (isMag) ctx.detail({ label: `All ${d.length - 1} others together`, value: `${rest.toFixed(2)}× #1's energy`, note: "each step of 1 in magnitude is about 32 times the energy" });
  else ctx.detail(info(top1));
  ctx.onEnter(() => {
    // rows deal in from the right like cards, then the bars fill
    row.attr("transform", (_r, i) => `translate(30,${top + i * RH})`).style("opacity", 0).transition().duration(dur(ctx, 450)).delay((_r, i) => i * 45).ease(d3.easeCubicOut)
      .attr("transform", (_r, i) => `translate(0,${top + i * RH})`).style("opacity", 1);
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => 300 + i * 45).ease(d3.easeCubicOut).attr("width", (r) => Math.max(2, len(r)));
    ctx.sound.whoosh();
  });
};
export default render;
