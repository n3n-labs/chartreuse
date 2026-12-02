import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor } from "../../../lib/kit";

type Row = { building: string; city: string; country: string; heightM: number; floors: number; built: number };

const wrap = (s: string, n: number) => s.split(" ").reduce<string[]>((l, w) => { const k = l.length - 1; if (k >= 0 && (l[k] + " " + w).length <= n) l[k] += " " + w; else l.push(w); return l; }, []);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[];
  const W = 600, H = 480, floor = 362, top = 70, tw = 32;
  const f = num(ctx, "heightM"), fl = num(ctx, "floors");
  // one block is a nice round amount, so the tallest tower is about 17 blocks (50 m for the example's skyscrapers)
  const hiV = d3.max(D, (d) => d.heightM) || 1, raw = hiV / 17, p10 = 10 ** Math.floor(Math.log10(raw));
  const BLOCK = [1, 2, 2.5, 5, 10].map((m) => m * p10).find((v) => v >= raw * 0.98)!;
  const y = d3.scaleLinear().domain(domainFor(ctx, D.map((d) => d.heightM), "heightM")).range([floor, top - 20]);
  const grid = y.ticks(4).filter((m) => m > 0), gl = (m: number) => (f.word.length <= 3 ? f(m) : f.short(m)); // short units ("m", "kg") fit beside the tick
  const left = Math.max(34, d3.max(grid, (m) => gl(m).length * 5.8 + 12) || 0), step = (W - left) / D.length;
  const k = floor - y(1); // px per metre
  const countries = d3.groupSort(D, (v) => -v.length, (d) => d.country);
  const col = (d: Row) => ctx.ink(countries.indexOf(d.country));
  const g = ctx.svg(W, H);

  // grid in metres
  grid.forEach((m) => { g.append("line").attr("x1", left - 6).attr("x2", W).attr("y1", y(m)).attr("y2", y(m)).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", left - 10).attr("y", y(m) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(gl(m)); });
  g.append("line").attr("x1", left - 6).attr("x2", W).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);

  // legend: countries, most towers first
  const key = g.append("g").attr("transform", "translate(0,18)");
  let kx = 0; countries.forEach((c, i) => { const n = D.filter((d) => d.country === c).length, t = `${c === "United Arab Emirates" ? "UAE" : c === "United States" ? "US" : c}${n > 1 ? ` (${n})` : ""}`, e = key.append("g").attr("transform", `translate(${kx},0)`);
    e.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", ctx.ink(i)); e.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text(t); kx += t.length * 6.3 + 30; });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", 38).style("font-size", "11px").style("fill", "var(--muted)").text(`each block is ${f(BLOCK)}`);

  // towers: whole blocks plus one part block on top
  const tower = g.selectAll("g.t").data(D).join("g").attr("class", "t").attr("transform", (_d, i) => `translate(${left + i * step + (step - tw) / 2},0)`);
  type Blk = { d: Row; j: number; h: number; y: number };
  const blocks = (d: Row): Blk[] => { const n = Math.floor(d.heightM / BLOCK), rest = d.heightM - n * BLOCK, out: Blk[] = d3.range(n).map((j) => ({ d, j, h: BLOCK * k, y: floor - (j + 1) * BLOCK * k }));
    if (rest > BLOCK / 100) out.push({ d, j: n, h: rest * k, y: floor - n * BLOCK * k - rest * k }); return out; };
  const blk = tower.selectAll("g.b").data(blocks).join("g").attr("class", "b").attr("transform", (b) => `translate(0,${b.y})`);
  blk.append("rect").attr("x", (b) => (b.j === Math.floor(b.d.heightM / BLOCK) ? 5 : 0)).attr("width", (b) => (b.j === Math.floor(b.d.heightM / BLOCK) ? tw - 10 : tw)).attr("height", (b) => Math.max(0, b.h - 1.2)).attr("rx", 2.5).style("fill", (b) => col(b.d));
  blk.filter((b) => b.h > 9).selectAll("rect.w").data([0, 1, 2]).join("rect").attr("class", "w").attr("x", (i) => 5 + i * 8.5).attr("y", 4).attr("width", 5).attr("height", 5).attr("rx", 1).style("fill", "var(--surface)").style("opacity", 0.35);
  tower.append("text").attr("class", "v").attr("x", tw / 2).attr("y", (d) => y(d.heightM) - 7).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).text((d) => f.short(d.heightM));
  const name = tower.append("text").attr("class", "lab").attr("x", tw / 2).attr("y", floor + 16).attr("text-anchor", "middle").style("font-size", "9.5px").style("font-weight", 600);
  name.each(function (d) { const t = d3.select(this), lines = wrap(d.building, 11); lines.forEach((l, i) => t.append("tspan").attr("x", tw / 2).attr("dy", i ? 11 : 0).text(l));
    t.append("tspan").attr("x", tw / 2).attr("dy", 13).style("font-weight", 400).style("fill", "var(--muted)").text(d.city); });
  const info = (d: Row) => ({ label: `${d.building}, ${d.city}`, value: f(d.heightM), note: `${d.country} · ${fl(d.floors)} · completed ${d.built}` });
  bind(ctx, tower, info, (d) => D.indexOf(d));
  tower.on("pointerenter.lift", function () { d3.select(this).selectAll("g.b").transition().duration(160).attr("transform", (b: any) => `translate(0,${b.y - 3})`); })
    .on("pointerleave.lift", function () { d3.select(this).selectAll("g.b").transition().duration(220).attr("transform", (b: any) => `translate(0,${b.y})`); });
  ctx.play(D.length, (i) => { tower.style("opacity", (_d, j) => (j === i ? 1 : 0.25)); ctx.detail(info(D[i])); ctx.sound.pop(i); }, D.map((d) => d.building));

  // the build: blocks drop layer by layer and wobble into place
  ctx.onEnter(() => {
    const layer = 110, wob = (t: number) => Math.exp(-5 * t) * Math.sin(t * 18);
    blk.attr("transform", "translate(0,-40)").style("opacity", 0)
      .transition().delay((b) => b.j * layer + D.indexOf(b.d) * 22).duration(0).style("opacity", 1)
      .transition().duration(dur(ctx, 380)).ease(d3.easeQuadIn).attr("transform", (b) => `translate(0,${b.y})`)
      .transition().duration(dur(ctx, 700)).attrTween("transform", (b) => (t: number) => `translate(0,${b.y}) rotate(${(b.j % 2 ? 1 : -1) * 7 * wob(t)},${tw / 2},${b.h})`)
      .on("start", (b) => { if (D.indexOf(b.d) === 0) ctx.sound.plink(0.2 + b.j / 20); });
  });
};
export default render;
