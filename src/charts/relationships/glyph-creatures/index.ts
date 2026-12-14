import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, num, fillRow, hint , edge } from "../../../lib/kit";

// one creature per row: `body` names it; its measures play roles (hints.roles, else the first numbers in order); `group` colours it
type Row = { body: string; group?: string; [k: string]: unknown };
type Roles = { body?: string; hairs?: string; legs?: string; halo?: string; extra?: string };
const W0 = (narrow: boolean) => (narrow ? 340 : 600);

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], narrow = ctx.width < 520; // phones (docs/mobile.md): 340 wide, the key stacked, two short lines under each creature
  // roles: body size, hairs (a count), leg length, an extra measure for the tooltip, and a halo for a yes/no field
  const keys = Object.keys(D[0] ?? {}).filter((k) => k !== "body" && k !== "group"), isNum = (k: string) => D.every((d) => d[k] == null || typeof d[k] === "number");
  const nums = keys.filter((k) => typeof D[0][k] === "number" && isNum(k)), bools = keys.filter((k) => D.some((d) => typeof d[k] === "boolean"));
  const want = hint<Roles>(ctx, "roles") ?? {}, ok = (k?: string) => (k && nums.includes(k) ? k : undefined), free = nums.filter((k) => !Object.values(want).includes(k));
  const [kB, kM, kH, kT] = (["body", "hairs", "legs", "extra"] as const).map((r) => ok(want[r]) ?? free.shift());
  const kR = want.halo && bools.includes(want.halo) ? want.halo : bools[0];
  const val = (d: Row, k?: string) => (k ? Number(d[k]) || 0 : 0), hasHalo = (d: Row) => !!kR && !!d[kR];
  // colour: a row's own group, else hints.groupOf (name → group), else one ink; hinted groups keep their order and ink, new ones after
  const of = hint<Record<string, string>>(ctx, "groupOf") ?? {}, gOf = (d: Row) => (d.group != null ? String(d.group) : of[d.body]);
  const known = hint<string[]>(ctx, "groups") ?? [], seen = [...new Set(D.map(gOf).filter((x): x is string => x != null))];
  const inkAt = [...known, ...seen.filter((k) => !known.includes(k))], colOf = (d: Row) => { const i = inkAt.indexOf(gOf(d)!); return i < 0 ? ctx.ink(0) : i < 6 ? ctx.ink(i) : ctx.rest; };
  const KINDS = inkAt.filter((k, i) => seen.includes(k) && i < 6).map((k) => [k, inkAt.indexOf(k)] as [string, number]);
  if (seen.some((k) => inkAt.indexOf(k) >= 6)) KINDS.push(["other", 6]);
  // the group key flows across (wide) or in two columns (phones), and the creatures start under it
  const kp: [number, number][] = []; let ex = 0, ey = 0;
  KINDS.forEach(([t], i) => { if (narrow) return void kp.push([(i % 2) * 150 + 5, Math.floor(i / 2) * 16]); const w = Math.max(106, t.length * 6.4 + 22); if (ex && ex + w > W0(narrow)) { ex = 0; ey += 16; } kp.push([ex, ey]); ex += w; });
  const kRows = narrow ? Math.ceil(KINDS.length / 2) : ey / 16 + 1;
  const W = narrow ? 340 : 600, cols = 3, cw = W / cols, chH = narrow ? fillRow(ctx, 340, Math.ceil(D.length / 3), 110, 190, 230) : 176;
  const top = KINDS.length ? (narrow ? 72 + kRows * 16 : 58 + (kRows - 1) * 16) : narrow ? 72 : 40, H = top + Math.ceil(D.length / cols) * chH;
  const fd = num(ctx, kB ?? "body"), fm = num(ctx, kM ?? "hairs"), fh = num(ctx, kH ?? "legs"), ft = num(ctx, kT ?? "extra");
  // scales from the data's own range (log when it spans a lot)
  const sc = (vs: number[], range: [number, number]) => { const pos = vs.filter((v) => v > 0), lo = d3.min(pos) ?? 1, hi = d3.max(pos) ?? 1;
    return (hi / lo > 20 ? d3.scaleLog().domain([lo, hi]) : d3.scaleLinear().domain([Math.min(0, lo), hi || 1])).range(range).clamp(true); };
  const R = sc(D.map((d) => val(d, kB)), [11, 40]);                  // body: the first role (diameter in the example)
  const LEG = sc(D.map((d) => Math.abs(val(d, kH))), [7, 44]);        // legs: the third (length of day)
  // fur: one hair per moon, or per a round number of them when there are many
  const maxM = d3.max(D, (d) => val(d, kM)) || 0, per = maxM <= 160 ? 1 : (() => { const raw = maxM / 160, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw)!; })();
  const hairs = (d: Row) => Math.max(0, Math.round(val(d, kM) / per));
  const g = ctx.svg(W, H);
  const pretty = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  const name = (f: typeof fd, k?: string) => ((f.field as { description?: string } | undefined)?.description || pretty(k ?? "")).split(/, |\(/)[0].trim();
  const one = (f: typeof fd, v: number, short = false) => { const s = short ? f.short(v) : f(v); return v === 1 && f.word.endsWith("s") && !short ? s.slice(0, -1) : s; };

  // the key, read once
  const key = g.append("g").attr("transform", "translate(0,16)");
  [["Body", name(fd, kB)], ["Hairs", per === 1 ? `one each (${name(fm, kM).replace(/^number of /, "")})` : `one per ${fm(per)}`], ["Legs", name(fh, kH)], ...(kR ? [["Halo", pretty(kR)]] : [])].filter((r) => r[1]).forEach(([a, b], i) => { const t = key.append("text").attr("class", "lab").attr("x", narrow ? 0 : i * 150).attr("y", narrow ? i * 15 : 0).style("font-size", "11px");
    t.append("tspan").style("font-weight", 700).text(`${a}: `); t.append("tspan").style("fill", "var(--muted)").text(b); });
  const kk = g.append("g").attr("transform", `translate(0,${narrow ? 80 : 36})`);
  KINDS.forEach(([t, ci], i) => { const e = kk.append("g").attr("transform", `translate(${kp[i][0]},${kp[i][1]})`); e.append("circle").attr("r", 5).attr("cy", -4).style("fill", ci < 6 ? ctx.ink(ci) : ctx.rest); e.append("text").attr("class", "lab").attr("x", 9).style("font-size", "11px").text(t); });

  const cell = g.selectAll("g.c").data(D).join("g").attr("class", "c").attr("transform", (_d, i) => `translate(${(i % cols) * cw + cw / 2},${top + Math.floor(i / cols) * chH + 78})`);
  const crit = cell.append("g").attr("class", "crit");
  crit.each(function (d) {
    const s = d3.select(this), r = R(val(d, kB)), leg = Math.min(LEG(Math.abs(val(d, kH))), 60 - r * 0.8), col = colOf(d); // feet stay above the name
    // legs and feet
    [-1, 1].forEach((k) => { s.append("path").attr("d", `M${k * r * 0.42},${r * 0.8} q${k * 4},${leg * 0.5} ${k * 2},${leg}`).style("fill", "none").style("stroke", col).attr("stroke-width", 3).attr("stroke-linecap", "round");
      s.append("ellipse").attr("cx", k * r * 0.42 + k * 5).attr("cy", r * 0.8 + leg + 1).attr("rx", 5.5).attr("ry", 2.6).style("fill", col); });
    // rings: back half
    if (hasHalo(d)) s.append("path").attr("d", `M${-r * 1.55},0 A${r * 1.55},${r * 0.42} 0 0 1 ${r * 1.55},0`).attr("transform", "rotate(-14)").style("fill", "none").style("stroke", col).attr("stroke-width", 2.2).style("opacity", 0.55);
    // Use the same scale as the hair legend.
    const n = hairs(d), hl = n > 150 ? 7 : n > 50 ? 8 : 9;
    s.append("g").attr("class", "fur").selectAll("line").data(d3.range(n)).join("line")
      .attr("x1", (i) => Math.sin((i / n) * 2 * Math.PI + 0.3) * r).attr("y1", (i) => -Math.cos((i / n) * 2 * Math.PI + 0.3) * r)
      .attr("x2", (i) => Math.sin((i / n) * 2 * Math.PI + 0.3) * (r + hl)).attr("y2", (i) => -Math.cos((i / n) * 2 * Math.PI + 0.3) * (r + hl))
      .style("stroke", col).attr("stroke-width", n > 150 ? 0.8 : 1.4).attr("stroke-linecap", "round");
    s.append("circle").attr("r", r).style("fill", col);
    s.append("circle").attr("r", r * 0.72).attr("cx", -r * 0.12).attr("cy", -r * 0.12).style("fill", "var(--surface)").style("opacity", 0.12);
    // rings: front half
    if (hasHalo(d)) s.append("path").attr("d", `M${-r * 1.55},0 A${r * 1.55},${r * 0.42} 0 0 0 ${r * 1.55},0`).attr("transform", "rotate(-14)").style("fill", "none").style("stroke", col).attr("stroke-width", 2.6);
    // face
    const e = Math.max(2.6, r * 0.2), ex = r * 0.34;
    [-1, 1].forEach((k) => { s.append("circle").attr("cx", k * ex).attr("cy", -r * 0.18).attr("r", e).style("fill", "var(--surface)");
      s.append("circle").attr("class", "pupil").attr("cx", k * ex + e * 0.25).attr("cy", -r * 0.15).attr("r", e * 0.5).style("fill", "var(--fg)").style("transform-box", "fill-box").style("transform-origin", "center"); });
    s.append("path").attr("d", `M${-r * 0.22},${r * 0.24} q${r * 0.22},${r * 0.2} ${r * 0.44},0`).style("fill", "none").style("stroke", edge).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  });
  cell.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 74).style("font-weight", 700).style("font-size", "12.5px").text((d) => clip(String(d.body), narrow ? 14 : 24));
  cell.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 89).style("font-size", "10px").style("fill", "var(--muted)")
    .text((d) => { const long = `${one(fd, val(d, kB))} · ${one(fm, val(d, kM))} · ${one(fh, Math.abs(val(d, kH)))}`;
      return narrow ? one(fd, val(d, kB)) : long.length <= 32 ? long : `${fd.short(val(d, kB))} · ${fm.short(val(d, kM))} · ${fh.short(Math.abs(val(d, kH)))}`; });
  if (narrow) cell.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 104).style("font-size", "11px").style("fill", "var(--muted)").text((d) => `${fm.short(val(d, kM))} · ${fh.short(Math.abs(val(d, kH)))}`);
  const info = (d: Row) => ({ label: String(d.body), value: `${name(fd, kB)} ${one(fd, val(d, kB))} · ${one(fm, val(d, kM))}`, note: `${name(fh, kH)} ${one(fh, Math.abs(val(d, kH)))}${kT ? ` · ${name(ft, kT)} ${ft(val(d, kT))}` : ""}${hasHalo(d) ? ` · has ${pretty(kR!)}` : ""}` });
  bind(ctx, cell, info, (d) => D.indexOf(d));
  cell.on("pointerenter.wig", function () { d3.select(this).select(".crit").transition().duration(120).attr("transform", "rotate(-6)").transition().duration(160).attr("transform", "rotate(5)").transition().duration(200).attr("transform", "rotate(0)"); });

  // a quiet blink now and then
  let blink = 0;
  if (!ctx.reduced) blink = window.setInterval(() => { const c = d3.select(cell.nodes()[Math.floor(Math.random() * D.length)]); c.selectAll(".pupil").transition().duration(90).style("transform", "scaleY(0.1)").transition().duration(120).style("transform", "scaleY(1)"); }, 2600);
  // they hop in, and their fur grows
  ctx.onEnter(() => {
    crit.attr("transform", "translate(0,-40) scale(0.6)").style("opacity", 0).transition().delay((_d, i) => i * 110).duration(dur(ctx, 650)).ease(d3.easeBounceOut).attr("transform", "translate(0,0) scale(1)").style("opacity", 1)
      .on("start", (_d, i) => ctx.sound.pop(i));
    crit.selectAll(".fur").attr("transform", "scale(0.85)").transition().delay(dur(ctx, 900)).duration(dur(ctx, 600)).attr("transform", "scale(1)");
  });
  return () => clearInterval(blink);
};
export default render;
