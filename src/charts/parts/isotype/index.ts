import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Cat = { category: string; women: number; men: number };
type Data = { through?: number; categories: Cat[] };

// A person, Neurath-style: a round head over a squared body, 14 wide and 22 tall, origin at the feet's centre.
// The head's arc turns the other way from its start at the top, so it sits on the shoulders (it used to float a head above).
const PERSON = "M0,-22a4,4 0 1,0 0.01,0Z M-6,-13h12a1.5,1.5 0 0 1 1.5,1.5v7h-2.5v4.5h-10v-4.5h-2.5v-7a1.5,1.5 0 0 1 1.5,-1.5Z";

const render: ChartRender = (ctx) => {
  const { through, categories } = ctx.data as Data;
  // the two parts' names (women / men in the example) from meta.hints.sides, as they read mid-sentence; the key capitalises them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, sv = typeof hs.sides === "string" ? hs.sides.split(/\s*;\s*/) : Array.isArray(hs.sides) ? hs.sides : [];
  const S = [String(sv[0] ?? "A"), String(sv[1] ?? "B")], cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const in100 = (c: Cat) => d3.format(".3~g")((c.women / (c.women + c.men || 1)) * 100);
  const d = categories.slice().sort((a, b) => b.women / (b.women + b.men) - a.women / (a.women + a.men));
  const f = num(ctx, "women"), maxN = d3.max(d, (c) => c.women + c.men) || 1;
  // each pictogram stands for a nice round amount, so the longest row holds at most 24 figures (10 prizes in the example)
  const PER = [1, 2, 5].flatMap((m) => d3.range(-6, 13).map((e) => m * 10 ** e)).sort((a, b) => a - b).find((p) => maxN / p <= 24) ?? maxN / 24;
  // phones (docs/mobile.md): a 340-wide drawing, each name and its count above its row of figures, figures narrower to fit
  const most = d3.max(d, (c) => Math.ceil((c.women + c.men) / PER - 0.04)) || 1;
  // the label column fits its longest name (12 px, bold) and count line (11 px mono), so neither runs into the figures
  const countText = (c: Cat) => `${f.short(c.women)} of ${f.short(c.women + c.men)} · ${in100(c)} in 100`;
  const need = (d3.max(d, (c) => Math.max(c.category.length * 7.2, countText(c).length * 6.7)) ?? 140) + 14;
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, L = narrow ? 0 : Math.round(Math.max(150, Math.min(need, W - 12 - most * 17.4))), top = 40;
  const step = narrow ? Math.min(17.4, (W - 16) / most) : 17.4, sc = narrow ? Math.min(1, step / 15) : 1;
  const rh = narrow ? fillRow(ctx, W, d.length, top + 18, 64, 90) : 48, fy = narrow ? rh - 8 : 34, H = top + d.length * rh + 18, g = ctx.svg(W, H);
  const uid = Math.random().toString(36).slice(2, 7);
  type Icon = { c: Cat; row: number; j: number; woman: boolean; frac: number };
  // the first part (women) first, then the second; a cut-off pictogram stands for the remainder (Neurath's own trick)
  const icons: Icon[] = d.flatMap((c, row) => {
    const out: Icon[] = []; let j = 0;
    const add = (n: number, woman: boolean) => { let left = n / PER; while (left > 0.04) { out.push({ c, row, j: j++, woman, frac: Math.min(1, left) }); left -= 1; } };
    add(c.women, true); add(c.men, false); return out;
  });
  // key
  const key = g.append("g").attr("transform", `translate(${L},14)`);
  // each key entry as wide as its name (90 for the example's), then the figure's worth
  const kx = [0, Math.max(90, S[0].length * 8 + 30)], each = Math.max(narrow ? 170 : 200, kx[1] + S[1].length * 8 + 34);
  [[cap(S[0]), ctx.ink(0)], [cap(S[1]), ctx.rest]].forEach(([t, col], i) => { const k = key.append("g").attr("transform", `translate(${kx[i]},0)`);
    k.append("path").attr("d", PERSON).attr("transform", "translate(6,6) scale(0.62)").style("fill", col); k.append("text").attr("class", "lab").attr("x", 16).attr("y", 4).text(t); });
  // the figure's worth after the key, pulled left to fit, or on a line of its own under it when the names are long
  const per = `Each figure = ${f(PER)}`, px = Math.min(each, W - L - 4 - per.length * 6.8), own = px < kx[1] + S[1].length * 8 + 24;
  key.append("text").attr("class", "lab").attr("x", own ? 0 : px).attr("y", own ? 22 : 4).style("fill", "var(--muted)").text(per);

  const row = g.selectAll("g.row").data(d).join("g").attr("class", "row").attr("transform", (_c, i) => `translate(0,${top + i * rh})`);
  row.append("text").attr("class", "lab").attr("y", 18).style("font-weight", 600).text((c) => c.category);
  row.append("text").attr("class", "v").attr("y", narrow ? 32 : 34).style("font-size", "11px").style("fill", "var(--muted)")
    .text(countText);
  // clip paths for the partial figures
  const defs = g.append("defs");
  icons.filter((ic) => ic.frac < 1).forEach((ic) => defs.append("clipPath").attr("id", `iso-${uid}-${ic.row}-${ic.j}`).append("rect").attr("x", -8).attr("y", -30).attr("width", 16 * ic.frac).attr("height", 34));
  const fig = g.append("g").selectAll("path").data(icons).join("path").attr("d", PERSON)
    .attr("transform", (ic) => `translate(${L + 8 + ic.j * step},${top + ic.row * rh + fy})${sc < 1 ? ` scale(${sc})` : ""}`)
    .attr("clip-path", (ic) => (ic.frac < 1 ? `url(#iso-${uid}-${ic.row}-${ic.j})` : null)).style("fill", (ic) => (ic.woman ? ctx.ink(0) : ctx.rest));
  const info = (c: Cat) => ({ label: c.category, value: `${f.short(c.women)} of ${f(c.women + c.men)} to ${S[0]}`, note: `${in100(c)} in 100${through != null ? ` · up to ${through}` : ""}` });
  bind(ctx, fig, (ic) => ({ ...info(ic.c), label: `${ic.c.category}: ${ic.woman ? S[0] : S[1]}` }), (ic) => (ic.woman ? 0 : 3));
  bind(ctx, row, info, (c) => d.indexOf(c));
  const focus = (i: number | null) => { fig.style("opacity", (ic) => (i == null || ic.row === i ? 1 : 0.25)); row.style("opacity", (_c, j) => (i == null || j === i ? 1 : 0.4)); };
  row.on("pointerenter.f", (_e, c) => focus(d.indexOf(c))).on("pointerleave.f", () => focus(null));

  ctx.onEnter(() => {
    // figures stamp in along each row, the first part first, like type set by hand
    fig.style("opacity", 0).transition().duration(dur(ctx, 160)).delay((ic) => ic.row * 140 + ic.j * 26).style("opacity", 1)
      .on("start", (ic) => { if (ic.woman && ic.j === 0) ctx.sound.pop(ic.row); });
  });
};
export default render;
