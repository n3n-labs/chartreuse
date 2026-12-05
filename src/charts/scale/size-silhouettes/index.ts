import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, fillH, hint } from "../../../lib/kit";
import { fieldOf } from "../../../lib/fmt";

// building = each object's label, metres = its height; rank, floors, city, country and year are optional extras for the labels
// and the tooltip. The outline is hints.shape: "tower" (setbacks, a spire, floor lines), "box" or "column"
type Row = { rank?: number; building: string; metres: number; floors?: number; city?: string; country?: string; year?: number };
const has = (v: unknown) => v != null && v !== "";

// Split a name into lines of at most n characters.
const wrap = (s: string, n: number) => s.split(" ").reduce<string[]>((ls, w) => { const l = ls[ls.length - 1]; if (l !== undefined && (l + " " + w).length <= n) ls[ls.length - 1] = l + " " + w; else ls.push(w); return ls; }, []);

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): the five tallest on a 340-wide drawing, each named under its tower (city and year in the tooltip)
  const narrow = ctx.width < 520, all = ctx.data as Row[], d = narrow ? all.slice().sort((a, b) => b.metres - a.metres).slice(0, 5) : all;
  const W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 470, 640) : 470, L = narrow ? 34 : 38, base = H - (narrow ? 58 : 92), g = ctx.svg(W, H);
  const fm = num(ctx, "metres"), ff = num(ctx, "floors"), tallest = d3.greatest(d, (r) => r.metres)!, at = (r: Row) => all.indexOf(r);
  const H_ = (k: string) => hint<string>(ctx, k), kind = (["tower", "box", "column"].includes(H_("shape") ?? "") ? H_("shape") : "box") as "tower" | "box" | "column";
  const y = d3.scaleLinear().domain(domainFor(ctx, d.map((r) => r.metres), "metres")).range([base, 14]);
  const x = d3.scaleBand<number>().domain(d.map(at)).range([L, W - 4]).paddingInner(0.18);
  // gridlines at nice steps of the data; the unit printed once at the top when its numbers would be too wide to carry it
  const wide = narrow || d3.max(y.ticks(narrow ? 5 : 9), (v) => fm(v).length)! > 6, yt = y.ticks(narrow ? 5 : 9).filter((v) => v > 0 && !(wide && fm.word && y(v) < 22)); // the unit word sits above the top tick
  yt.forEach((v) => { g.append("line").attr("x1", L - 4).attr("x2", W).attr("y1", y(v)).attr("y2", y(v)).style("stroke", "var(--grid)");
    g.append("text").attr("x", L - 8).attr("y", y(v) + 3).attr("text-anchor", "end").style("font-size", "9.5px").style("font-family", "var(--f-mono)").text(wide ? fm.short(v) : fm(v)); });
  if (wide && fm.word) g.append("text").attr("x", 2).attr("y", 8).style("font-size", "9.5px").text(fm.word);
  g.append("rect").attr("x", 0).attr("y", base).attr("width", W).attr("height", 3).style("fill", "var(--line)");
  // a silhouette per object, drawn by code; only the overall height is data. tower: setbacks and a spire; box: a block;
  // column: a narrow shaft with a rounded top
  const shape = (r: Row) => { const w = x.bandwidth(), h = base - y(r.metres), k = r.rank ?? at(r) + 1, cx = w / 2;
    if (kind === "box") return `M${w * 0.04},0V${-h}H${w * 0.96}V0Z`;
    if (kind === "column") { const c = Math.min(w * 0.22, h / 2); return `M${cx - c},0V${-h + c}A${c},${c} 0 0 1 ${cx + c},${-h + c}V0Z`; }
    const half = [w / 2, w * 0.37, w * 0.25], ty = [-h * (0.5 + (k % 3) * 0.06), -h * (0.74 + (k % 2) * 0.04), -h * 0.88], sp = Math.max(2, w * 0.08);
    return `M${cx - half[0]},0V${ty[0]}H${cx - half[1]}V${ty[1]}H${cx - half[2]}V${ty[2]}H${cx - sp}L${cx},${-h}L${cx + sp},${ty[2]}H${cx + half[2]}V${ty[1]}H${cx + half[1]}V${ty[0]}H${cx + half[0]}V0Z`; };
  const B = g.selectAll("g.b").data(d).join("g").attr("class", "b").attr("transform", (r) => `translate(${x(at(r))},${base})`);
  B.append("rect").attr("x", 0).attr("y", (r) => y(r.metres) - base - 8).attr("width", x.bandwidth()).attr("height", (r) => base - y(r.metres) + 90).style("fill", "transparent");
  const body = B.append("path").attr("d", shape).style("fill", (r) => (r === tallest ? ctx.ink(0) : `color-mix(in oklab, ${ctx.ink(0)} 55%, var(--surface))`));
  // floor lines (when the rows have floors): one every five floors, spaced by the real floor count
  B.filter((r) => has(r.floors) && +r.floors! > 0).append("path").attr("d", (r) => { const n = +r.floors!, h = (base - y(r.metres)) * (kind === "tower" ? 0.86 : 0.97), w = x.bandwidth(), st = Math.max(5, Math.ceil(n / 200) * 5); let p = "";
    for (let f = st; f < n; f += st) { const fy = -(f / n) * h; const fw = kind === "box" ? w * 0.42 : kind === "column" ? Math.min(w * 0.22, h / 2) - 1 : fy > -h * 0.5 ? w * 0.42 : fy > -h * 0.74 ? w * 0.3 : w * 0.18; p += `M${w / 2 - fw},${fy}H${w / 2 + fw}`; } return p; })
    .style("stroke", "var(--surface)").attr("stroke-width", 0.6).style("opacity", 0.5).style("pointer-events", "none");
  B.append("text").attr("class", "v").attr("x", x.bandwidth() / 2).attr("y", (r) => y(r.metres) - base - 6).attr("text-anchor", "middle").style("font-size", "10.5px").style("font-weight", 600).text((r) => fm.short(r.metres >= 100 ? Math.round(r.metres) : r.metres));
  const lab = B.append("text").attr("class", "lab").attr("y", 16).attr("text-anchor", "middle").style("font-size", "10px").style("font-weight", 600);
  lab.each(function (r) { const t = d3.select(this); wrap(r.building, narrow ? 8 : 12).slice(0, 3).forEach((l, i) => t.append("tspan").attr("x", x.bandwidth() / 2).attr("dy", i ? 12 : 0).text(l)); });
  if (!narrow) B.append("text").attr("x", x.bandwidth() / 2).attr("y", 16 + 3 * 12 + 4).attr("text-anchor", "middle").style("font-size", "9.5px").text((r) => (has(r.city) ? String(r.city) : ""));
  if (!narrow) B.append("text").attr("x", x.bandwidth() / 2).attr("y", 16 + 4 * 12 + 4).attr("text-anchor", "middle").style("font-size", "9px").style("font-family", "var(--f-mono)").text((r) => (has(r.year) ? String(r.year) : ""));

  // tooltip words from hints (sizeWord "tall", yearWord "completed", top "the tallest", measure "height"); only fields the row has
  const yw = H_("yearWord") ?? (fieldOf(ctx.meta, "year") as { description?: string } | undefined)?.description ?? "", top = H_("top") ?? "the largest", measure = H_("measure") ?? "size";
  const info = (r: Row) => ({ label: has(r.city) ? `${r.building}, ${r.city}` : String(r.building),
    value: [`${fm(r.metres)}${H_("sizeWord") ? ` ${H_("sizeWord")}` : ""}`, has(r.floors) ? ff(+r.floors!) : ""].filter(Boolean).join(", "),
    note: [has(r.country) ? String(r.country) : "", has(r.year) ? `${yw} ${r.year}`.trim() : "", r === tallest ? top : `${(r.metres / tallest.metres).toFixed(2)} × ${tallest.building}'s ${measure}`].filter(Boolean).join(" · ") });
  bind(ctx, B, info, at);
  B.on("pointerenter.hl", (_e, r) => B.style("opacity", (o) => (o === r ? 1 : 0.4))).on("pointerleave.hl", () => B.style("opacity", 1));
  // towers rise out of the ground, tallest first
  ctx.onEnter(() => {
    if (ctx.reduced) return;
    body.attr("transform", "scale(1,0.001)").transition().delay((_r, i) => i * 110).duration(dur(ctx, 900)).ease(d3.easeCubicOut).attr("transform", "scale(1,1)").on("start", (_r, i) => ctx.sound.pop(i));
  });
};
export default render;
