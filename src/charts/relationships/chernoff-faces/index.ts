import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { country: string; happiness: number; happinessYear: number; lifeExpectancy: number; lifeYear: number; gdpPerCapita: number; gdpYear: number };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], narrow = ctx.width < 520; // phones (docs/mobile.md): 3 faces a row in a 340-wide drawing, the key stacked
  const W = narrow ? 340 : 600, cols = narrow ? 3 : 4, cw = W / cols, chH = narrow ? fillRow(ctx, 340, Math.ceil(D.length / 3), 96, 146, 200) : 150, top = narrow ? 90 : 64, H = top + Math.ceil(D.length / cols) * chH;
  const fh = num(ctx, "happiness"), fl = num(ctx, "lifeExpectancy"), fg = num(ctx, "gdpPerCapita");
  const ext = (k: "happiness" | "lifeExpectancy" | "gdpPerCapita"): [number, number] => { const [a, b] = d3.extent(D, (d) => d[k]) as [number, number]; return a === b ? [a - (Math.abs(a) || 1) * 0.1, b + (Math.abs(b) || 1) * 0.1] : [a, b]; };
  const gx = ext("gdpPerCapita");
  const FW = (gx[0] > 0 ? d3.scaleLog() : d3.scaleLinear()).domain(gx).range([30, 50]).clamp(true);   // face width: GDP per person in the example
  const SM = d3.scaleLinear().domain(ext("happiness")).range([-13, 13]).clamp(true);                   // smile: happiness
  const EY = d3.scaleLinear().domain(ext("lifeExpectancy")).range([2.6, 8]).clamp(true);               // eyes: life expectancy
  const g = ctx.svg(W, H);
  // a field's name for the key: the first clause of its description
  const name = (f: typeof fh, k: string) => ((f.field as { description?: string } | undefined)?.description || k).split(/[,(]/)[0].trim();
  // a compact number for the small line under each face
  const tiny = (f: typeof fh, v: number) => { const s = f.short(v); return s.length <= 7 || f.format === "currency" ? s : d3.format(".3~s")(v).replace("G", "B"); };

  const key = g.append("g").attr("transform", "translate(0,16)");
  [["Smile", name(fh, "happiness")], ["Eyes", name(fl, "lifeExpectancy")], ["Face width", name(fg, "gdpPerCapita")]].forEach(([a, b], i) => { const t = key.append("text").attr("class", "lab").attr("x", narrow ? 0 : i * 190).attr("y", narrow ? i * 16 : 0).style("font-size", "11px");
    t.append("tspan").style("font-weight", 700).text(`${a}: `); t.append("tspan").style("fill", "var(--muted)").text(b); });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", narrow ? 66 : 34).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? "Tap a face for its numbers." : "A face reads at a glance but not exactly: hover a face for its numbers.");

  const mouth = (d: Row, k = 1) => { const w = FW(d.gdpPerCapita) * 0.5, c = SM(d.happiness) * k; return `M${-w},10 Q0,${10 + c * 1.6} ${w},10`; };
  let order = D.slice().sort((a, b) => b.happiness - a.happiness);
  const at = (d: Row) => { const i = order.indexOf(d); return `translate(${(i % cols) * cw + cw / 2},${top + Math.floor(i / cols) * chH + 58})`; };
  const face = g.selectAll("g.f").data(D).join("g").attr("class", "f").attr("transform", at);
  face.append("ellipse").attr("rx", (d) => FW(d.gdpPerCapita)).attr("ry", 46).style("fill", ctx.ink(0)).style("fill-opacity", 0.16).style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  // brows tilt with the smile, for expression only
  [-1, 1].forEach((k) => face.append("path").attr("d", (d) => { const t = SM(d.happiness) / 13, x = k * FW(d.gdpPerCapita) * 0.38; return `M${x - 7},${-20 + k * t * 2} L${x + 7},${-20 - k * t * 2}`; }).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round"));
  [-1, 1].forEach((k) => { face.append("circle").attr("cx", (d) => k * FW(d.gdpPerCapita) * 0.38).attr("cy", -8).attr("r", (d) => EY(d.lifeExpectancy) + 1.5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.2);
    face.append("circle").attr("cx", (d) => k * FW(d.gdpPerCapita) * 0.38).attr("cy", -8).attr("r", (d) => EY(d.lifeExpectancy) * 0.55).style("fill", "var(--fg)"); });
  face.append("path").attr("d", "M0,-4 L-3,4 L3,4Z").style("fill", "var(--fg)").style("opacity", 0.5);
  const lips = face.append("path").attr("d", (d) => mouth(d)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  face.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 64).style("font-weight", 700).style("font-size", "12px").text((d) => d.country);
  face.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", narrow ? 80 : 78).style("font-size", "10px").style("fill", "var(--muted)").text((d) => (narrow ? `${tiny(fh, d.happiness)} · ${tiny(fl, d.lifeExpectancy)}` : `${tiny(fh, d.happiness)} · ${tiny(fl, d.lifeExpectancy)} · ${tiny(fg, d.gdpPerCapita)}`));
  if (narrow) face.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 95).style("font-size", "11px").style("fill", "var(--muted)").text((d) => tiny(fg, d.gdpPerCapita));
  const info = (d: Row) => ({ label: d.country, value: `${name(fh, "happiness")}: ${fh(d.happiness)}`, note: `${name(fl, "lifeExpectancy")}: ${fl(d.lifeExpectancy)} (${d.lifeYear}) · ${name(fg, "gdpPerCapita")}: ${fg(d.gdpPerCapita)} (${d.gdpYear})` });
  bind(ctx, face, info, (d) => order.indexOf(d));

  const sortBy = (k: keyof Row, label: string) => { order = D.slice().sort((a, b) => (b[k] as number) - (a[k] as number)); face.transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("transform", at); ctx.sound.whoosh();
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === label))); };
  const btns = [ctx.button("Happiest first", () => sortBy("happiness", "Happiest first"), true), ctx.button("Longest lives first", () => sortBy("lifeExpectancy", "Longest lives first"), false), ctx.button("Richest first", () => sortBy("gdpPerCapita", "Richest first"), false)];
  ctx.play(D.length, (i) => { const d = order[i]; face.style("opacity", (f) => (f === d ? 1 : 0.25)); ctx.detail(info(d)); ctx.sound.pop(i); }, order.map((d) => d.country));
  // faces appear straight-faced, then their expressions arrive
  ctx.onEnter(() => { lips.attr("d", (d) => mouth(d, 0)).transition().delay((_d, i) => 300 + order.indexOf(D[i]) * 70).duration(dur(ctx, 700)).ease(d3.easeBackOut).attr("d", (d) => mouth(d)); ctx.sound.chime(); });
};
export default render;
