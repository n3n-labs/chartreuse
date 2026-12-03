import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Party = { party: string; seats: number; votes: number; members?: string };
type Data = { votesCast: number; parties: Party[] };

/** Whole seats from shares that still add up to n (largest remainder). */
function apportion(values: number[], n: number) {
  const t = d3.sum(values), raw = values.map((v) => (v / t) * n), out = raw.map(Math.floor);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).slice(0, n - d3.sum(out)).forEach(([, i]) => out[i]++);
  return out;
}

// any CSS colour (hex, oklch, ...) as rgb, by painting one pixel: what the Lab blend between two parties needs
let px: CanvasRenderingContext2D | null = null;
const rgbOf = (c: string) => { px ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  if (!px || !c) return "#888"; px.clearRect(0, 0, 1, 1); px.fillStyle = c; px.fillRect(0, 0, 1, 1); const [r, g, b] = px.getImageData(0, 0, 1, 1).data; return `rgb(${r},${g},${b})`; };

const render: ChartRender = (ctx) => {
  const { votesCast, parties } = ctx.data as Data;
  const fs = num(ctx, "seats"), fv = num(ctx, "votes"), sw = fs.word || "seats", vw = fv.word || "votes", cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const N = d3.sum(parties, (p) => p.seats), whole = Number.isInteger(N) && parties.every((p) => Number.isInteger(p.seats)) && N <= 800;
  // one dot per seat when the seats are a chamber's whole numbers; otherwise a fixed 600 dots, each an equal slice of the total
  const D = whole ? N : 600, perDot = N / D;
  // phones (docs/mobile.md): a 340-wide chamber, the headline numbers under it rather than in its hole, the key in rows of three
  const narrow = ctx.width < 520, kc = narrow ? 3 : parties.length, keyRows = Math.ceil(parties.length / kc);
  const W = narrow ? 340 : 600, cx = W / 2, R = narrow ? 164 : 278, r0 = narrow ? 64 : 112, cy = narrow ? R + 26 : 292, rows = narrow ? 10 : 12;
  const H = narrow ? cy + 100 + keyRows * 42 : 380, dotR = narrow ? 2.9 : 4.6, g = ctx.svg(W, H);
  // seat grid: concentric rows, seats per row proportional to the row's length
  const radii = d3.range(rows).map((i) => r0 + ((R - r0) * i) / (rows - 1));
  const perRow = apportion(radii, D);
  const seats: { a: number; r: number; x: number; y: number; p: number; k: number }[] = [];
  radii.forEach((r, i) => { for (let j = 0; j < perRow[i]; j++) { const a = Math.PI - (Math.PI * (j + 0.5)) / perRow[i]; seats.push({ a, r, x: cx + Math.cos(a) * r, y: cy - Math.sin(a) * r, p: 0, k: 0 }); } });
  seats.sort((s, t) => t.a - s.a || s.r - t.r).forEach((s, k) => (s.k = k));
  // left to right: Labour, Green, Others, Liberal Democrats, Conservative, Reform UK
  const hinted = (hint<string[]>(ctx, "order") || []).map((n) => parties.findIndex((p) => p.party === n)).filter((i) => i >= 0);
  const order = [...hinted, ...parties.map((_p, i) => i).filter((i) => !hinted.includes(i))];
  const won = apportion(parties.map((p) => p.seats), D), byVotes = apportion(parties.map((p) => p.votes), D);
  const tv = d3.sum(parties, (p) => p.votes) || 1;
  // seats each party holds, in the data's own units: as won, or as if they followed votes
  const wonV = parties.map((p) => p.seats), votesV = whole ? apportion(parties.map((p) => p.votes), N) : parties.map((p) => (p.votes / tv) * N);
  const assign = (counts: number[]) => { let k = 0; for (const i of order) for (let j = 0; j < counts[i]; j++) seats[k++].p = i; };
  assign(won);

  const seat = g.append("g").selectAll("circle").data(seats).join("circle").attr("cx", (s) => s.x).attr("cy", (s) => s.y).attr("r", dotR).style("fill", (s) => ctx.ink(s.p));
  // the majority line
  const half = whole ? Math.ceil((N + 1) / 2) : N / 2;
  g.append("line").attr("x1", cx).attr("x2", cx).attr("y1", cy - R - 12).attr("y2", cy - r0 + 14).style("stroke", "var(--fg)").attr("stroke-dasharray", "3 3").style("opacity", 0.6);
  g.append("text").attr("class", "v").attr("x", cx + 6).attr("y", cy - R - 4).style("font-size", "10px").style("fill", "var(--muted)").text(`${fs.short(half)} for a majority`);
  const ty = narrow ? cy + 74 : cy;
  const big = g.append("text").attr("class", "big").attr("x", cx).attr("y", ty - 36).attr("text-anchor", "middle").style("font-size", "40px");
  const sub1 = g.append("text").attr("class", "lab").attr("x", cx).attr("y", ty - 14).attr("text-anchor", "middle").style("font-weight", 600);
  const sub2 = g.append("text").attr("class", "lab").attr("x", cx).attr("y", ty + 2).attr("text-anchor", "middle").style("fill", "var(--muted)");

  // key: party, seats, vote share
  const key = g.append("g").selectAll("g").data(parties).join("g").attr("transform", (_p, i) => (narrow ? `translate(${8 + (i % kc) * 112},${cy + 104 + Math.floor(i / kc) * 42})` : `translate(${8 + i * 99},${H - 30})`));
  key.append("circle").attr("r", 5).attr("cy", -4).style("fill", (_p, i) => ctx.ink(i));
  key.append("text").attr("class", "lab").attr("x", 10).style("font-weight", 600).text((p) => (p.party === "Liberal Democrats" ? "Lib Dems" : p.party));
  const keyV = key.append("text").attr("class", "v").attr("x", 10).attr("y", 15).style("font-size", "10px").style("fill", "var(--muted)");

  let mode = 0;
  const share = (p: Party) => (p.votes / (votesCast || tv)) * 100;
  const hf = parties.findIndex((p) => p.party === hint<string>(ctx, "focus")), focusI = hf >= 0 ? hf : d3.maxIndex(parties, (p) => p.seats);
  const label = () => {
    const c = mode ? votesV : wonV, lab = focusI;
    big.text(fs.short(c[lab])); sub1.text(`${parties[lab].party}, ${mode ? "by vote share" : "won"}`);
    sub2.text(`${((c[lab] / N) * 100).toFixed(0)}% of ${sw} on ${share(parties[lab]).toFixed(1)}% of ${vw}`);
    keyV.text((p, i) => `${fs.short(c[i])} · ${share(p).toFixed(1)}%`);
  };
  label();
  const info = (s: (typeof seats)[number]) => { const p = parties[s.p], c = mode ? votesV : wonV; return { label: p.party, value: `${fs.short(c[s.p])} of ${fs(N)}${mode ? ` (if ${sw} followed ${vw})` : ""}`, note: `${share(p).toFixed(1)}% of ${vw}${whole ? "" : ` · each dot ${fs(perDot)}`}${p.members ? ` · ${p.members}` : ""}` }; };
  bind(ctx, seat, info, (s) => s.p);
  seat.on("pointerenter.f", (_e, s) => seat.style("opacity", (t) => (t.p === s.p ? 1 : 0.25))).on("pointerleave.f", () => seat.style("opacity", 1));

  // switching: only the seats that change party move. Each dips, takes its new colour (blended through Lab, so no muddy
  // middle) and comes back, in one smooth sweep from left to right; the big number counts to its new value.
  const set = (m: number) => {
    if (m === mode && seats.length) { label(); return; }
    const was = seats.map((s) => s.p), n0 = (mode ? votesV : wonV)[focusI];
    mode = m; assign(m ? byVotes : won); b0.setAttribute("aria-pressed", String(m === 0)); b1.setAttribute("aria-pressed", String(m === 1));
    label();
    const t = dur(ctx, 900), real = (p: number) => rgbOf(getComputedStyle(seat.node() as Element).getPropertyValue(`--c${(((p % 6) + 6) % 6) + 1}`).trim());
    const moved = seat.filter((s) => was[s.k] !== s.p), span = Math.max(1, d3.max(moved.data(), (s) => s.k)! - (d3.min(moved.data(), (s) => s.k) ?? 0)), k0 = d3.min(moved.data(), (s) => s.k) ?? 0;
    seat.filter((s) => was[s.k] === s.p).interrupt().attr("r", dotR).style("fill", (s) => ctx.ink(s.p));
    if (!t) { moved.style("fill", (s) => ctx.ink(s.p)); return; }
    moved.interrupt().transition().duration(t * 0.6).delay((s) => ((s.k - k0) / span) * t * 0.7).ease(d3.easeSinInOut)
      .attrTween("r", () => (u: number) => String(dotR * (1 - 0.45 * Math.sin(Math.PI * u))))
      .styleTween("fill", (s) => d3.interpolateLab(real(was[s.k]), real(s.p)))
      .on("end", function (s) { d3.select(this).style("fill", ctx.ink(s.p)); }); // back to the theme token
    const n1 = (mode ? votesV : wonV)[focusI];
    big.transition().duration(t).ease(d3.easeCubicInOut).tween("text", () => (u: number) => big.text(fs.short(whole ? Math.round(n0 + (n1 - n0) * u) : n0 + (n1 - n0) * u)));
  };
  const L0 = `${cap(sw)} won`, L1 = `If ${sw} followed ${vw}`;
  const b0 = ctx.button(L0, () => set(0), true);
  const b1 = ctx.button(L1, () => { set(1); ctx.sound.whoosh(); }, false);
  ctx.play(2, (i) => set(i), [L0, L1]);

  ctx.onEnter(() => {
    // seats fill the chamber left to right, like members filing in
    seat.attr("r", 0).transition().duration(dur(ctx, 300)).delay((s) => s.k * 2.4).ease(d3.easeBackOut.overshoot(2.5)).attr("r", dotR)
      .on("start", (s) => { if (s.k === 0 || seats[s.k - 1].p !== s.p) ctx.sound.tick(); }).on("end", (s) => { if (s.k === D - 1) ctx.sound.chime(); });
  });
};
export default render;
