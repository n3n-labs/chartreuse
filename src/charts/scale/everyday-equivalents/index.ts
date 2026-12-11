import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num as numFmt, fillRow, hint } from "../../../lib/kit";

type Row = { thing: string; unit: string; tonnesEach: number; perTonne: number };

// Small pictograms, drawn by code, each in a 20 × 20 box centred on 0,0.
const ICON: Record<string, string> = {
  charges: "M-5,-9h10a2,2 0 0 1 2,2v14a2,2 0 0 1 -2,2h-10a2,2 0 0 1 -2,-2v-14a2,2 0 0 1 2,-2zM-2,6h4",
  miles: "M-9,2v-3l3,-5h10l3,5h2v3zM-5,5a2,2 0 1 0 0.1,0zM6,5a2,2 0 1 0 0.1,0z",
  pounds: "M-8,4l2,-8l6,-3l7,2l2,7l-5,4h-8z",
  gallons: "M-6,-8h8l4,4v13h-12zM-3,-8v-2h5v2",
  trees: "M0,-10a7,7 0 1 1 -0.1,0zM-1.5,3h3v7h-3z",
  barrels: "M-6,-9h12v18h-12zM-6,-3h12M-6,3h12",
  "home-years": "M-8,-1l8,-8l8,8v9h-16zM-2,8v-5h4v5",
  token: "M0,-8a8,8 0 1 1 -0.1,0zM0,-3a3,3 0 1 1 -0.1,0z", // any other unit: a plain counter
};

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], pick = hint<Record<string, string>>(ctx, "icons") ?? {}; // hints.icons: a unit → one of the pictograms above
  const icon = (r: Row) => ICON[pick[r.unit] ?? r.unit] ?? ICON.token;
  // phones (docs/mobile.md): a 340-wide drawing, each row in two lines (number and icons, then what it is), the scale note under the heading
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, rowH = narrow ? fillRow(ctx, 340, d.length, 102, 62, 90) : 50, top = narrow ? 94 : 86, H = top + d.length * rowH + 8, g = ctx.svg(W, H);
  // three amounts of the field's unit: a thousandth, one, a thousand (a kilogram, a tonne, 1,000 tonnes in the example)
  const fT = numFmt(ctx, "tonnesEach"), tonnes = /^(metric )?tonnes?\b/i.test(fT.unit), stuff = fT.unit.replace(/^(metric )?tonnes?\s*/i, "");
  const AMOUNTS = tonnes ? [{ t: 0.001, name: "1 kilogram" }, { t: 1, name: "1 tonne" }, { t: 1000, name: "1,000 tonnes" }] : [0.001, 1, 1000].map((t) => ({ t, name: fT(t) }));
  let amt = 1;
  const fmtN = (v: number) => (v >= 100 ? d3.format(",.0f")(v) : v >= 10 ? d3.format(",.1f")(v) : v >= 0.1 ? d3.format(".2f")(v) : d3.format(".3f")(v));
  const head = g.append("text").attr("class", "big").attr("x", 0).attr("y", 34).style("font-size", "30px");
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 56).style("font-size", "12.5px").text(tonnes && stuff ? `of ${stuff} is the same as…` : "is the same as…");
  const R = g.append("g").selectAll("g").data(d).join("g").attr("transform", (_r, i) => `translate(0,${top + i * rowH})`);
  R.append("rect").attr("x", 0).attr("y", -4).attr("width", W).attr("height", rowH - 6).attr("rx", 10).style("fill", (_r, i) => (i % 2 ? "transparent" : "var(--hl)"));
  R.append("path").attr("d", icon).attr("transform", narrow ? `translate(18,20) scale(1.1)` : `translate(22,${rowH / 2 - 3}) scale(1.1)`).style("fill", "none").style("stroke", ctx.ink(0)).attr("stroke-width", 1.6).attr("stroke-linejoin", "round");
  const num = R.append("text").attr("class", "v").attr("x", narrow ? 40 : 160).attr("y", narrow ? 27 : rowH / 2 + 3).attr("text-anchor", narrow ? "start" : "end").style("font-size", "20px").style("font-weight", 600);
  R.append("text").attr("class", "lab").attr("x", narrow ? 40 : 172).attr("y", narrow ? 46 : rowH / 2 + 2).style("font-size", "12px").text((r) => r.thing.charAt(0).toLowerCase() + r.thing.slice(1));
  // a pictogram strip when the count is small enough to see; otherwise a log-length bar so huge and tiny still compare
  const strip = R.append("g").attr("transform", narrow ? `translate(${W - 160},20)` : `translate(436,${rowH / 2 - 3})`);
  // the log bar spans every count the three amounts can give, from this data
  const all = d.flatMap((r) => AMOUNTS.map((a) => r.perTonne * a.t)).filter((v) => v > 0);
  const lx = d3.scaleLog().domain([(d3.min(all) ?? 1e-4) / 2, (d3.max(all) ?? 1e8) * 2]).range([0, 150]).clamp(true);
  const draw = (animate: boolean) => {
    const name = AMOUNTS.find((a) => a.t === amt)!.name; head.text(name);
    num.each(function (r) { const el = d3.select(this), v = r.perTonne * amt;
      if (!animate || ctx.reduced) el.text(fmtN(v)); else el.transition().duration(dur(ctx, 900)).tween("n", () => { const f = d3.interpolateNumber(0, v); return (t) => el.text(fmtN(f(t))); }); });
    strip.each(function (r) { const s = d3.select(this), v = r.perTonne * amt; s.selectAll("*").remove();
      if (v <= 12) { const n = Math.ceil(v); d3.range(n).forEach((k) => { const part = Math.min(1, v - k), id = `ee-${String(r.unit).replace(/\W+/g, "_")}-${k}-${Math.round(Math.random() * 1e9)}`;
          s.append("clipPath").attr("id", id).append("rect").attr("x", k * 13 - 6).attr("y", -10).attr("width", 12 * part).attr("height", 20);
          s.append("path").attr("d", icon(r)).attr("transform", `translate(${k * 13},0) scale(0.55)`).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 2);
          s.append("path").attr("d", icon(r)).attr("transform", `translate(${k * 13},0) scale(0.55)`).attr("clip-path", `url(#${id})`).style("fill", ctx.ink(0)).style("stroke", ctx.ink(0)).attr("stroke-width", 2); }); }
      else { s.append("rect").attr("x", -6).attr("y", -4).attr("width", 156).attr("height", 8).attr("rx", 4).style("fill", "var(--grid)");
        const b = s.append("rect").attr("x", -6).attr("y", -4).attr("height", 8).attr("rx", 4).style("fill", ctx.ink(0)).attr("width", animate && !ctx.reduced ? 0 : lx(v));
        if (animate && !ctx.reduced) b.transition().duration(dur(ctx, 900)).attr("width", lx(v)); } });
  };
  draw(false);
  g.append("text").attr("x", narrow ? 0 : W).attr("y", narrow ? 76 : 56).attr("text-anchor", narrow ? "start" : "end").style("font-size", "10px").text("icons: one each when 12 or fewer · bars: log scale");
  // amount toggles
  const btns = AMOUNTS.map((a) => ctx.button(a.name, () => { amt = a.t; btns.forEach((b, j) => b.setAttribute("aria-pressed", String(AMOUNTS[j].t === amt))); draw(true); ctx.sound.chime(); }, a.t === amt));
  const info = (r: Row) => ({ label: r.thing, value: `${fmtN(r.perTonne * amt)} ${r.unit} per ${AMOUNTS.find((a) => a.t === amt)!.name}`, note: `each ${String(r.unit).replace(/s$/, "")} ≈ ${fT(r.tonnesEach)}` });
  bind(ctx, R, info, (r) => d.indexOf(r));
  ctx.onEnter(() => { draw(true); R.style("opacity", 0).transition().delay((_r, i) => i * 90).duration(dur(ctx, 400)).style("opacity", 1); });
};
export default render;
