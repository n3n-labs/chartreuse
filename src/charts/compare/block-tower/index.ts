import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, fillRow, hint } from "../../../lib/kit";
import { fieldOf } from "../../../lib/fmt";

// building = each tower's label, heightM = its value; city (a note under the label), country (the colour group), floors and
// built are optional: the key and the tooltip use only what the rows have
type Row = { building: string; city?: string; country?: string; heightM: number; floors?: number; built?: number };
type Ctx = Parameters<ChartRender>[0];
const has = (v: unknown) => v != null && v !== "";

// colour groups (country), most towers first; with seven or more, the sixth onward share the resting colour as "other"
function groups(ctx: Ctx, D: Row[]) {
  const names = D.some((d) => has(d.country)) ? d3.groupSort(D, (v) => -v.length, (d) => String(d.country ?? "")) : [];
  const short = hint<Record<string, string>>(ctx, "short") ?? {}, inks = names.length > 6 ? 5 : 6;
  const n = (c: string) => D.filter((d) => String(d.country ?? "") === c).length;
  const col = (d: Row) => { const i = names.indexOf(String(d.country ?? "")); return i >= 0 && i < inks ? ctx.ink(i) : ctx.rest; };
  const keys = names.slice(0, inks).map((c, i) => ({ t: `${short[c] ?? (c || "–")}${n(c) > 1 ? ` (${n(c)})` : ""}`, fill: ctx.ink(i) }));
  if (names.length > inks) keys.push({ t: `other (${d3.sum(names.slice(inks), n)})`, fill: ctx.rest });
  return { keys, col };
}
// the tooltip: label (and note), the value, then whichever of group, floors and year the row has
function tip(ctx: Ctx, d: Row) {
  const f = num(ctx, "heightM"), fl = num(ctx, "floors"), yw = hint<string>(ctx, "builtWord") ?? (fieldOf(ctx.meta, "built") as { description?: string } | undefined)?.description ?? "";
  const note = [has(d.country) ? String(d.country) : "", has(d.floors) ? fl(+d.floors!) : "", has(d.built) ? `${yw} ${d.built}`.trim() : ""].filter(Boolean).join(" · ");
  return { label: has(d.city) ? `${d.building}, ${d.city}` : String(d.building), value: f(d.heightM), ...(note ? { note } : {}) };
}

const wrap = (s: string, n: number) => s.split(" ").reduce<string[]>((l, w) => { const k = l.length - 1; if (k >= 0 && (l[k] + " " + w).length <= n) l[k] += " " + w; else l.push(w); return l; }, []);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[];
  if (ctx.width < 520) return phone(ctx, D);
  const { keys, col } = groups(ctx, D);
  let keyRows = keys.length ? 1 : 0; keys.reduce((x, { t }) => { const w = t.length * 6.3 + 30; if (x && x + w > 620) { keyRows++; return w; } return x + w; }, 0);
  const W = 600, H = 480, floor = 362, top = 70 + Math.max(0, keyRows - 1) * 17 - (keyRows ? 0 : 18), tw = 32;
  const f = num(ctx, "heightM");
  // one block is a nice round amount, so the tallest tower is about 17 blocks (50 m for the example's skyscrapers)
  const hiV = d3.max(D, (d) => d.heightM) || 1, raw = hiV / 17, p10 = 10 ** Math.floor(Math.log10(raw));
  const BLOCK = [1, 2, 2.5, 5, 10].map((m) => m * p10).find((v) => v >= raw * 0.98)!;
  const y = d3.scaleLinear().domain(domainFor(ctx, D.map((d) => d.heightM), "heightM")).range([floor, top - 20]);
  const grid = y.ticks(4).filter((m) => m > 0), gl = (m: number) => (f.word.length <= 3 ? f(m) : f.short(m)); // short units ("m", "kg") fit beside the tick
  const left = Math.max(34, d3.max(grid, (m) => gl(m).length * 5.8 + 12) || 0), step = (W - left) / D.length;
  const k = floor - y(1); // px per metre
  const g = ctx.svg(W, H);

  // grid in metres
  grid.forEach((m) => { g.append("line").attr("x1", left - 6).attr("x2", W).attr("y1", y(m)).attr("y2", y(m)).style("stroke", "var(--grid)");
    g.append("text").attr("class", "v").attr("x", left - 10).attr("y", y(m) + 3).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text(gl(m)); });
  g.append("line").attr("x1", left - 6).attr("x2", W).attr("y1", floor + 1).attr("y2", floor + 1).style("stroke", "var(--muted)").attr("stroke-width", 2);

  // legend: the groups, most towers first (wraps; one line for the example)
  let kx = 0, ky = 18; keys.forEach(({ t, fill }) => { const w = t.length * 6.3 + 30; if (kx && kx + w > W + 20) { kx = 0; ky += 17; }
    const e = g.append("g").attr("transform", `translate(${kx},${ky})`);
    e.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", fill); e.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text(t); kx += w; });
  if (!keys.length) ky = 0;
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", ky + 20).style("font-size", "11px").style("fill", "var(--muted)").text(`each block is ${f(BLOCK)}`);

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
    if (has(d.city)) t.append("tspan").attr("x", tw / 2).attr("dy", 13).style("font-weight", 400).style("fill", "var(--muted)").text(String(d.city)); });
  bind(ctx, tower, (d) => tip(ctx, d), (d) => D.indexOf(d));
  tower.on("pointerenter.lift", function () { d3.select(this).selectAll("g.b").transition().duration(160).attr("transform", (b: any) => `translate(0,${b.y - 3})`); })
    .on("pointerleave.lift", function () { d3.select(this).selectAll("g.b").transition().duration(220).attr("transform", (b: any) => `translate(0,${b.y})`); });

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

// phones (docs/mobile.md): each tower lies on its side as a row, the building and city above it and the height at its end,
// blocks in the same country inks; the key wraps; rows fill the height they are given
function phone(ctx: Ctx, D: Row[]) {
  const f = num(ctx, "heightM"), W = 340, L = 2, R = 52;
  const hiV = d3.max(D, (d) => d.heightM) || 1, raw = hiV / 17, p10 = 10 ** Math.floor(Math.log10(raw));
  const BLOCK = [1, 2, 2.5, 5, 10].map((m) => m * p10).find((v) => v >= raw * 0.98)!;
  const { keys: K, col } = groups(ctx, D), keys = K.map((k) => k.t);
  const g0 = { kx: 0, ky: K.length ? 14 : -4 };
  const pos = keys.map((t) => { const w = t.length * 7 + 26; if (g0.kx + w > W) { g0.kx = 0; g0.ky += 18; } const p = [g0.kx, g0.ky]; g0.kx += w; return p; });
  const top = g0.ky + 26, RH = fillRow(ctx, W, D.length, top + 8, 44, 80), H = top + D.length * RH + 6, g = ctx.svg(W, H);
  const k = (W - L - R) / hiV, th = Math.min(22, RH - 22);
  keys.forEach((t, i) => { const e = g.append("g").attr("transform", `translate(${pos[i][0]},${pos[i][1]})`);
    e.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", K[i].fill); e.append("text").attr("class", "lab").attr("x", 14).style("font-size", "11px").text(t); });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", g0.ky + 18).style("font-size", "11px").style("fill", "var(--muted)").text(`each block is ${f(BLOCK)}`);
  const row = g.selectAll("g.t").data(D).join("g").attr("class", "t").attr("transform", (_d, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("width", W).attr("height", RH).style("fill", "transparent");
  const nm = row.append("text").attr("class", "lab").attr("x", L).attr("y", 13).style("font-size", "12px").style("font-weight", 600).text((d) => d.building);
  nm.append("tspan").style("font-weight", 400).style("fill", "var(--muted)").text((d) => (has(d.city) ? `  ${d.city}` : ""));
  type Blk = { d: Row; j: number; w: number; x: number };
  const blocks = (d: Row): Blk[] => { const n = Math.floor(d.heightM / BLOCK), rest = d.heightM - n * BLOCK, out: Blk[] = d3.range(n).map((j) => ({ d, j, w: BLOCK * k, x: L + j * BLOCK * k }));
    if (rest > BLOCK / 100) out.push({ d, j: n, w: rest * k, x: L + n * BLOCK * k }); return out; };
  const blk = row.selectAll("rect.b").data(blocks).join("rect").attr("class", "b").attr("x", (b) => b.x).attr("y", 18).attr("width", (b) => Math.max(0, b.w - 1.2)).attr("height", th).attr("rx", 2.5).style("fill", (b) => col(b.d));
  row.append("text").attr("class", "v").attr("x", (d) => L + d.heightM * k + 6).attr("y", 18 + th / 2 + 4).style("font-size", "12px").style("font-weight", 700).text((d) => f.short(d.heightM));
  bind(ctx, row, (d) => tip(ctx, d), (d) => D.indexOf(d));
  // the build: blocks slide in one after another along each row
  ctx.onEnter(() => {
    blk.style("opacity", 0).attr("transform", "translate(30,0)").transition().delay((b) => b.j * 70 + D.indexOf(b.d) * 22).duration(dur(ctx, 320)).ease(d3.easeQuadOut).style("opacity", 1).attr("transform", "translate(0,0)")
      .on("start", (b) => { if (D.indexOf(b.d) === 0) ctx.sound.plink(0.2 + b.j / 20); });
  });
}
export default render;
