import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, fillH } from "../../../lib/kit";

type Match = { round: string; date: string; team1: string; team2: string; score: string; pens: string | null; winner: string };
type Node = Match & { k: number; col: number; x: number; y: number; prev: (Node | null)[] };

const ROUNDS = ["Round of 16", "Quarter-finals", "Semi-finals", "Final"];
const SHORT: Record<string, string> = { "Round of 16": "Last 16", "Quarter-finals": "Quarters", "Semi-finals": "Semis", Final: "Final", "Match for third place": "Third place" };

const render: ChartRender = (ctx) => {
  const ms = (ctx.data as Match[]).map((m, k) => ({ ...m, k })) as Node[];
  // phones (docs/mobile.md): 340 wide, the rounds closer together with plain-case heads, the champion named under the final
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, W, 520, 760) : 470, g = ctx.svg(W, H);
  const final = ms.find((m) => m.round === "Final")!, third = ms.find((m) => m.round.startsWith("Match for third"))!;
  const colX = narrow ? [124, 188, 248, 300] : [150, 285, 405, 520];
  // walk the bracket back from the final so every match sits between the two it came from
  const feeder = (m: Node, team: string) => ms.find((p) => ROUNDS.indexOf(p.round) === ROUNDS.indexOf(m.round) - 1 && (p.team1 === team || p.team2 === team)) || null;
  const leaves: Node[] = [];
  const place = (m: Node): number => { m.col = ROUNDS.indexOf(m.round); m.x = colX[m.col];
    m.prev = [feeder(m, m.team1), feeder(m, m.team2)];
    if (m.col === 0) { leaves.push(m); m.y = 0; return 0; }
    m.prev.forEach((p) => p && place(p)); return 0; };
  place(final);
  const top = 62, gap = (H - top - 40) / leaves.length;
  leaves.forEach((m, i) => (m.y = top + gap * (i + 0.5)));
  const setY = (m: Node): number => (m.col === 0 ? m.y : (m.y = d3.mean(m.prev.map((p) => setY(p!)))!));
  setY(final);
  third.col = 3; third.x = colX[3]; third.y = H - 46; third.prev = [];
  final.y = final.y - 30;

  // the four semi-finalists get their own colour; everyone else rides the grey lines
  const semis = ms.filter((m) => m.round === "Semi-finals").flatMap((m) => [m.team1, m.team2]);
  const order = [final.winner, final.team1 === final.winner ? final.team2 : final.team1, third.winner, third.team1 === third.winner ? third.team2 : third.team1];
  const colour = (t: string) => (order.indexOf(t) >= 0 ? ctx.ink(order.indexOf(t)) : ctx.rest);
  const teams = Array.from(new Set(leaves.flatMap((m) => [m.team1, m.team2])));
  const off = (m: Node, t: string) => (m.team1 === t ? -4.5 : 4.5);
  // metro routing: run flat, then one 45-degree bend, then flat into the station
  const route = (x1: number, y1: number, x2: number, y2: number) => { const dy = y2 - y1, dx = x2 - x1, run = Math.max(0, (dx - Math.abs(dy)) / 2);
    if (Math.abs(dy) < 0.5) return `M${x1},${y1}H${x2}`; const r = Math.min(10, Math.abs(dy) / 2, run);
    const s = Math.sign(dy), a = x1 + run, b = x2 - run;
    return `M${x1},${y1}H${a - r}Q${a},${y1} ${a + r * 0.7},${y1 + s * r * 0.7}L${b - r * 0.7},${y2 - s * r * 0.7}Q${b},${y2} ${b + r},${y2}H${x2}`; };
  type Line = { team: string; d: string; stops: Node[]; out: string };
  const lines: Line[] = teams.map((team) => {
    const stops = ms.filter((m) => m.team1 === team || m.team2 === team).sort((a, b) => a.date.localeCompare(b.date));
    const first = stops[0]; const startY = first.y + off(first, team) * 2.4;
    let d = `M18,${startY}` + route(18, startY, first.x, first.y + off(first, team)).replace(/^M[^H]*/, "");
    for (let i = 1; i < stops.length; i++) { const a = stops[i - 1], b = stops[i]; d += route(a.x, a.y + off(a, team), b.x, b.y + off(b, team)).replace(/^M[^HLQ]*/, ""); }
    const last = stops[stops.length - 1];
    const out = last.round === "Final" ? (last.winner === team ? "World champions" : "Runners-up") : last.round.startsWith("Match for third") ? (last.winner === team ? "Third place" : "Fourth place") : `Out in the ${SHORT[last.round].toLowerCase()}`;
    return { team, d, stops, out };
  }).sort((a, b) => (semis.includes(a.team) ? 1 : 0) - (semis.includes(b.team) ? 1 : 0));
  const res = (m: Node) => `${m.team1} ${m.score} ${m.team2}${m.pens ? ` (${m.pens} pens)` : ""}`;

  // column heads
  const heads = [...ROUNDS.map((r, i) => ({ r, x: colX[i] }))];
  g.selectAll("text.h").data(heads).join("text").attr("class", "lab").attr("x", (h) => h.x).attr("y", 22).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "11px").style("letter-spacing", narrow ? "0" : "0.08em").text((h) => (narrow ? SHORT[h.r] : SHORT[h.r].toUpperCase()));
  g.selectAll("line.h").data(heads).join("line").attr("x1", (h) => h.x).attr("x2", (h) => h.x).attr("y1", 32).attr("y2", H - 16).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
  // the lines: a halo, then the coloured track
  const L = g.append("g").selectAll("g").data(lines).join("g");
  L.append("path").attr("d", (l) => l.d).style("fill", "none").style("stroke", "var(--surface)").attr("stroke-width", 9).attr("stroke-linejoin", "round");
  const track = L.append("path").attr("d", (l) => l.d).style("fill", "none").style("stroke", (l) => colour(l.team)).attr("stroke-width", (l) => (semis.includes(l.team) ? 6 : 4.5)).attr("stroke-linejoin", "round").attr("stroke-linecap", "round");
  // termini: a bar where a team's journey ends
  L.each(function (l) { const m = l.stops[l.stops.length - 1]; if (l.out === "World champions") return; const y = m.y + off(m, l.team);
    d3.select(this).append("path").attr("d", `M${m.x + 12},${y - 5}V${y + 5}`).style("stroke", colour(l.team)).attr("stroke-width", 3).attr("stroke-linecap", "round"); });
  // team names at the line starts
  L.append("text").attr("class", "lab").attr("x", 24).attr("y", (l) => l.stops[0].y + off(l.stops[0], l.team) * 2.4 - 6).style("font-size", "11px").style("font-weight", (l) => (semis.includes(l.team) ? 700 : 400)).text((l) => l.team);
  // interchanges: one pill per match, joining both lines
  const st = g.append("g").selectAll("g").data(ms).join("g").attr("transform", (m) => `translate(${m.x},${m.y})`);
  st.append("rect").attr("x", -7).attr("y", -11).attr("width", 14).attr("height", 22).attr("rx", 7).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 2.2);
  st.append("text").attr("class", "v").attr("x", (m) => (m === final ? 0 : 11)).attr("y", (m) => (m === final ? 26 : -10)).attr("text-anchor", (m) => (m === final ? "middle" : "start")).style("font-size", narrow ? "11px" : "10px").text((m) => m.score + (m.pens ? "*" : ""));
  st.filter((m) => m === final || m === third).append("text").attr("class", "lab").attr("x", 0).attr("y", (m) => (m === final ? -20 : 26)).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).text((m) => (m === final ? "Final" : "Third place"));
  g.append("text").attr("x", W - 10).attr("y", H - 4).attr("text-anchor", "end").style("font-size", narrow ? "11px" : "10px").text("* won on penalties");
  // the champion's star
  g.append("path").attr("d", d3.symbol(d3.symbolStar, 150)()!).attr("transform", `translate(${final.x + 26},${final.y + off(final, final.winner)})`).style("fill", ctx.ink(0));
  g.append("text").attr("class", "lab").attr("x", narrow ? final.x : final.x + 38).attr("y", narrow ? final.y + 44 : final.y + off(final, final.winner) + 4).attr("text-anchor", narrow ? "middle" : "start").style("font-weight", 700).text(final.winner);

  bind(ctx, L, (l) => ({ label: l.team, value: l.out, note: l.stops.map((m) => `${SHORT[m.round]}: ${res(m)}`).join(" · ") }), (l) => teams.indexOf(l.team));
  L.on("pointerenter.hl", (_e, l) => L.style("opacity", (o) => (o === l ? 1 : 0.3))).on("pointerleave.hl", () => L.style("opacity", 1));
  bind(ctx, st, (m) => ({ label: `${SHORT[m.round]}, ${m.date}`, value: res(m), note: `${m.winner} go through` }), (m) => m.k);
  // Play: the tournament, match by match
  const byDate = ms.slice().sort((a, b) => a.date.localeCompare(b.date) || a.k - b.k);
  ctx.play(byDate.length, (i) => { const m = byDate[i]; L.style("opacity", (l) => (l.team === m.team1 || l.team === m.team2 ? 1 : 0.2)); st.style("opacity", (s) => (s === m ? 1 : 0.35)); ctx.detail({ label: `${SHORT[m.round]}, ${m.date}`, value: res(m), note: `${m.winner} go through` }); }, byDate.map((m) => `${m.team1}–${m.team2}`));
  // the lines are laid like track, round by round
  ctx.onEnter(() => {
    track.each(function () { const p = this as SVGPathElement, n = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n)
      .transition().duration(dur(ctx, 2200)).ease(d3.easeCubicInOut).attr("stroke-dashoffset", 0).on("end", () => d3.select(p).attr("stroke-dasharray", null)); });
    st.style("opacity", 0).transition().delay((m) => 300 + m.col * 420).duration(dur(ctx, 300)).style("opacity", 1).on("end", (m) => m === final && ctx.sound.chime());
  });
};
export default render;
