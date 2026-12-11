import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, fillH, hint } from "../../../lib/kit";

type Final = { year: number; winner: string; runnerUp: string; score: string; extraTime: boolean; penalties: string | null; decisiveMatch: boolean };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): the line of teams stands upright, names to its right, and the arcs bow out to the left
  const F = ctx.data as Final[], narrow = ctx.width < 520, W = narrow ? 340 : 600, L = 34, Rr = W - 34;
  // colour groups (the winner's continent for the example) and the key's wording come from meta.hints; without them one ink, no key
  const GROUPS = hint<string[]>(ctx, "groups") ?? [], GROUP = hint<Record<string, number>>(ctx, "groupOf") ?? {}, grouped = GROUPS.length > 0;
  const keyWord = hint<string>(ctx, "groupKey") ?? "Won by {group}", nextTo = hint<Record<string, string>>(ctx, "nextTo") ?? {};
  const grp = (t: string) => (grouped ? (GROUP[t] ?? -1) : 0), ink = (i: number) => (i < 0 || i > 5 ? ctx.rest : ctx.ink(i));
  const shown = grouped ? [...new Set(F.map((f) => grp(f.winner)))].sort((a, b) => (a < 0 ? 99 : a) - (b < 0 ? 99 : b)) : [];
  const keys = shown.map((i) => ({ i, text: i < 0 || i > 5 || GROUPS[i] == null ? "Won by any other team" : keyWord.replace("{group}", GROUPS[i]) }));
  // desktop key: items side by side (210 apart, wider for long labels), wrapping onto a new row past the drawing's width
  let kx = 0, ky = 0; const kAt = keys.map(({ text }) => { const w = Math.max(210, 24 + text.length * 6 + 20); if (kx && kx + w > W - 68) { kx = 0; ky += 20; } const at = [kx, ky]; kx += w; return at; });
  const keyRows = narrow ? keys.length : ky / 20 + 1, base = 292 + (narrow ? 0 : (keyRows - 1) * 20);
  const CX = 196, T0 = 92 + Math.max(0, keyRows - 2) * 20, H = narrow ? fillH(ctx, W, 560, 760) : base + 108, B1 = H - 16, g = ctx.svg(W, H);
  // teams by number of finals; a team named in hints.nextTo sits right after its partner when both are in the data (Germany after West Germany)
  const count = d3.rollup(F.flatMap((f) => [f.winner, f.runnerUp]), (v) => v.length, (t) => t), wins = d3.rollup(F, (v) => v.length, (f) => f.winner);
  let teams = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b));
  for (const [t, after] of Object.entries(nextTo)) if (teams.includes(t) && teams.includes(after)) { teams = teams.filter((x) => x !== t); teams.splice(teams.indexOf(after) + 1, 0, t); }
  const x = d3.scalePoint<string>().domain(teams).range(narrow ? [T0, B1] : [L, Rr]);
  const at = (t: string) => (narrow ? `translate(${CX},${x(t)})` : `translate(${x(t)},${base})`);
  const r = d3.scaleSqrt().domain([0, d3.max(count.values())!]).range([0, 13]);
  const side = (f: Final) => grp(f.winner);
  // repeated pairings get taller arcs so each stays visible
  const seen = new Map<string, number>();
  const arcs = F.map((f) => { const key = [f.winner, f.runnerUp].sort().join("|"), k = seen.get(key) || 0; seen.set(key, k + 1); return { f, k }; });
  const arcPath = ({ f, k }: { f: Final; k: number }) => { const a = x(f.winner)!, b = x(f.runnerUp)!, h = Math.min(230, Math.abs(b - a) * (0.42 + k * 0.1) + k * 8); if (narrow) { const w = Math.min(CX - 14, h * 1.1) * 1.33; return `M${CX},${a}C${CX - w},${a} ${CX - w},${b} ${CX},${b}`; }
    return `M${a},${base}C${a},${base - h * 1.33} ${b},${base - h * 1.33} ${b},${base}`; };

  if (narrow) g.append("line").attr("x1", CX).attr("x2", CX).attr("y1", T0 - 14).attr("y2", B1 + 10).style("stroke", "var(--grid)");
  else g.append("line").attr("x1", L - 14).attr("x2", Rr + 14).attr("y1", base).attr("y2", base).style("stroke", "var(--grid)");
  const arc = g.append("g").selectAll("path").data(arcs).join("path").attr("d", arcPath).style("fill", "none").style("stroke", (a) => ink(side(a.f))).attr("stroke-width", 2.2).style("stroke-opacity", 0.75).attr("stroke-linecap", "round");
  // a wide invisible twin of each arc so it is easy to hover on a phone
  const hit = g.append("g").selectAll("path").data(arcs).join("path").attr("d", arcPath).style("fill", "none").style("stroke", "transparent").attr("stroke-width", 10);
  const node = g.append("g").selectAll("g").data(teams).join("g").attr("transform", at);
  node.append("circle").attr("r", (t) => r(count.get(t)!)).style("fill", (t) => (wins.get(t) ? ink(grp(t)) : "var(--surface)")).style("stroke", (t) => ink(grp(t))).attr("stroke-width", 2);
  node.append("text").attr("class", "lab").attr("transform", narrow ? "translate(18,4)" : "translate(4,22) rotate(40)").style("font-weight", 600).text((t) => t);
  node.append("text").attr("class", "v").attr("y", 4).attr("text-anchor", "middle").style("font-size", "10px").style("fill", (t) => (wins.get(t) ? "var(--surface)" : "var(--fg)")).style("pointer-events", "none").text((t) => (count.get(t)! > 2 ? String(count.get(t)) : ""));
  // key
  const key = g.append("g").attr("transform", narrow ? "translate(4,16)" : "translate(34,22)");
  keys.forEach(({ i, text }, j) => { const k = key.append("g").attr("transform", narrow ? `translate(0,${j * 20})` : `translate(${kAt[j][0]},${kAt[j][1]})`);
    k.append("path").attr("d", "M0,4 C0,-6 18,-6 18,4").style("fill", "none").style("stroke", ink(i)).attr("stroke-width", 2.2); k.append("text").attr("class", "lab").attr("x", 24).attr("y", 4).text(text); });
  const k0 = keys.length ? 0 : -20; // no group key: the explanation moves up into its place
  if (narrow) ["Arcs join winner and runner-up;", "filled circles have won"].forEach((t, i) => key.append("text").attr("class", "lab").attr("y", Math.max(1, keyRows) * 20 + 4 + k0 + i * 16).style("fill", "var(--muted)").style("font-size", "11px").text(t));
  else key.append("text").attr("class", "lab").attr("y", (keyRows - 1) * 20 + 24 + k0).style("fill", "var(--muted)").style("font-size", "11px").text("Arcs run from winner to runner-up · filled circles have won · circle size is finals played");

  const res = (f: Final) => `${f.winner} ${f.score} ${f.runnerUp}${f.penalties ? `, ${f.penalties} on penalties` : f.extraTime ? ", after extra time" : ""}`;
  bind(ctx, hit, (a) => ({ label: `${a.f.year}${a.f.decisiveMatch ? " (decisive match)" : " final"}`, value: res(a.f) }), (a) => Math.max(0, side(a.f)));
  const lightArc = (on: (f: Final) => boolean) => arc.style("stroke-opacity", (a) => (on(a.f) ? 1 : 0.1)).attr("stroke-width", (a) => (on(a.f) ? 3 : 2.2));
  const reset = () => arc.style("stroke-opacity", 0.75).attr("stroke-width", 2.2);
  hit.on("pointerenter.f", (_e, a) => lightArc((f) => f === a.f)).on("pointerleave.f", reset);
  bind(ctx, node, (t) => ({ label: t, value: `${count.get(t)} finals, ${wins.get(t) || 0} won`, note: F.filter((f) => f.winner === t || f.runnerUp === t).map((f) => f.year).join(", ") }), (t) => teams.indexOf(t));
  node.on("pointerenter.f", (_e, t) => lightArc((f) => f.winner === t || f.runnerUp === t)).on("pointerleave.f", reset);

  // Play: the finals in order, each new arc drawn on top of the ones before
  ctx.play(F.length, (i) => { arc.style("stroke-opacity", (a) => (a.f === F[i] ? 1 : F.indexOf(a.f) < i ? 0.35 : 0.05)).attr("stroke-width", (a) => (a.f === F[i] ? 3.4 : 2.2));
    ctx.detail({ label: `${F[i].year}${F[i].decisiveMatch ? " (decisive match)" : " final"}`, value: res(F[i]) }); ctx.sound.pop(Math.max(0, side(F[i])) * 3); }, F.map((f) => String(f.year)));

  ctx.onEnter(() => {
    arc.each(function (_a, i) { const p = this as SVGPathElement, len = p.getTotalLength();
      d3.select(p).attr("stroke-dasharray", `${len} ${len}`).attr("stroke-dashoffset", len).transition().delay(dur(ctx, i * 90)).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0)
        .on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    node.select("circle").attr("r", 0).transition().duration(dur(ctx, 500)).delay((_t, i) => i * 40).ease(d3.easeBackOut).attr("r", (t) => r(count.get(t)!));
  });
};
export default render;
