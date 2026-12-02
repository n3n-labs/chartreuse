import * as d3 from "d3";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Row = { id: string; name: string; gdp: number; co2: number };
const LV = ["low", "middle", "high"];
// Income runs in ink 0, carbon in ink 1, each from the resting grey; a cell is an even blend of its two steps,
// so low-low is grey, the two corners take one ink each, and high-high is the full mix of both.
const step = (ctx: Ctx, ink: number, k: number) => `color-mix(in oklab, ${ctx.ink(ink)} ${k * 50}%, var(--rest))`;
const biv = (ctx: Ctx, i: number, j: number) => `color-mix(in oklab, ${step(ctx, 0, i)}, ${step(ctx, 1, j)})`;

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], by = new Map(d.map((r) => [r.id, r]));
  // the two measures' names come from the meta's hints (income, CO2), else the field names; values in each field's own unit
  const fg = num(ctx, "gdp"), fc = num(ctx, "co2"), [A, B] = hint<[string, string]>(ctx, "names") ?? ["gdp", "co2"];
  const W = 600, H = 300, g = ctx.svg(W, H + 20);
  const land = (feature(world as any, (world as any).objects.countries) as any).features.filter((f: any) => f.id !== "010");
  const proj = d3.geoEqualEarth().fitExtent([[2, 4], [W - 2, H]], { type: "FeatureCollection", features: land } as any), path = d3.geoPath(proj);
  // thirds of the countries on each measure
  const tG = d3.scaleQuantile().domain(d.map((r) => r.gdp)).range([0, 1, 2]), tC = d3.scaleQuantile().domain(d.map((r) => r.co2)).range([0, 1, 2]);
  const cell = (r: Row) => [tG(r.gdp), tC(r.co2)] as [number, number];
  const fill = (f: any) => { const r = by.get(f.id); if (!r) return "var(--hl)"; const [i, j] = cell(r); return biv(ctx, i, j); };
  const c = g.append("g").selectAll("path").data(land).join("path").attr("d", path as any).style("fill", fill).style("stroke", "var(--surface)").attr("stroke-width", 0.4);
  const info = (f: any) => { const r = by.get(f.id); if (!r) return { label: f.properties.name, value: "no data", note: "" }; const [i, j] = cell(r);
    return { label: r.name, value: `${fg(r.gdp)} · ${fc(r.co2)}`, note: `${LV[i]} ${A}, ${LV[j]} ${B} (thirds of ${d.length} countries)` }; };
  bind(ctx, c, info, (f: any) => { const r = by.get(f.id); return r ? cell(r)[0] + cell(r)[1] : 0; });
  // the 3×3 key in the empty South Pacific; each square filters the map
  const S = 16, key = g.append("g").attr("transform", `translate(${34},${H - 70})`);
  const sq = key.selectAll("rect").data(d3.cross([0, 1, 2], [0, 1, 2])).join("rect").attr("x", ([i]) => i * S).attr("y", ([, j]) => (2 - j) * S).attr("width", S - 1.5).attr("height", S - 1.5).attr("rx", 2)
    .style("fill", ([i, j]) => biv(ctx, i, j)).style("cursor", "pointer");
  key.append("text").attr("x", 0).attr("y", 3 * S + 11).style("font-size", "10px").text(`more ${A} →`);
  key.append("text").attr("transform", `translate(-6,${3 * S - 2}) rotate(-90)`).style("font-size", "10px").text(`more ${B} →`);
  const n = (i: number, j: number) => d.filter((r) => cell(r)[0] === i && cell(r)[1] === j).length;
  const light = (k: [number, number] | null) => c.style("opacity", (f: any) => { const r = by.get(f.id); return !k || (r && cell(r)[0] === k[0] && cell(r)[1] === k[1]) ? 1 : 0.15; });
  sq.on("pointerenter", (_e, [i, j]) => { light([i, j]); ctx.sound.pop(i + j); ctx.detail({ label: `${LV[i]} ${A}, ${LV[j]} ${B}`, value: `${n(i, j)} countries` }); }).on("pointerleave", () => light(null));
  const diag = n(0, 0) + n(1, 1) + n(2, 2);
  g.append("text").attr("class", "v").attr("x", W - 6).attr("y", H + 16).attr("text-anchor", "end").style("font-size", "10.5px").text(`${diag} of ${d.length} countries sit on the diagonal: same third for ${A} and ${B}`);
  const steps: [number, number][] = [[2, 2], [0, 0], [1, 1], [2, 0], [0, 2]], names = steps.map(([i, j]) => (i === 1 && j === 1 ? "middle, middle" : `${LV[i]} ${A}, ${LV[j]} ${B}`));
  ctx.play(steps.length, (s) => { light(steps[s]); const [i, j] = steps[s]; const m = d.filter((r) => cell(r)[0] === i && cell(r)[1] === j).sort((a, b) => b.gdp - a.gdp);
    ctx.detail({ label: names[s], value: `${m.length} countries`, note: m.slice(0, 4).map((r) => r.name).join(", ") }); }, names);
  ctx.onEnter(() => {
    // the income ink lands first, then the carbon ink mixes in
    c.style("fill", (f: any) => { const r = by.get(f.id); return r ? biv(ctx, cell(r)[0], 0) : "var(--hl)"; }).transition().delay(dur(ctx, 600)).duration(dur(ctx, 900)).style("fill", fill);
    d3.timeout(() => ctx.sound.chime(), dur(ctx, 600));
  });
};
export default render;
