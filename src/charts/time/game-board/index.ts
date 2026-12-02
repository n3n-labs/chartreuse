import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow } from "../../../lib/kit";

type Row = { year: number; seconds: number; reason: string };

const COLS = 5, ROWS = 7; // square 0 is zero ("midnight" in the example, from hints); each square one STEP further

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], f = num(ctx, "seconds"), secs = f.unit === "seconds";
  // one square = a nice step so the largest value lands on the board (30 seconds in the example)
  const need = (d3.max(d, (r) => r.seconds) || 1) / (COLS * ROWS - 1), e10 = 10 ** Math.floor(Math.log10(need));
  const STEP = [1, 1.5, 2, 2.5, 3, 5, 7.5, 10].map((m) => m * e10).find((v) => v >= need * 0.9999)!;
  const Z = hint<string>(ctx, "zero") ?? "zero", isClock = secs && Z === "midnight";
  const narrow = ctx.width < 520; // phones (docs/mobile.md): a 340-wide board, squares grow taller to fill, the key on two lines
  const W = narrow ? 340 : 600, sh = narrow ? fillRow(ctx, 340, ROWS, 84, 60, 84) : 60, H = narrow ? 22 + ROWS * sh + 62 : 500, g = ctx.svg(W, H);
  const sw = narrow ? 66 : 112, bx = (W - COLS * sw) / 2, by = 22;
  // boustrophedon: square 0 bottom-left, rows snake upwards
  const centre = (n: number): [number, number] => { const r = Math.floor(n / COLS), c = n % COLS, col = r % 2 ? COLS - 1 - c : c; return [bx + col * sw + sw / 2, by + (ROWS - 1 - r) * sh + sh / 2]; };
  const at = (secs: number): [number, number] => { const n = Math.min(secs / STEP, COLS * ROWS - 1), a = Math.floor(n), f = n - a, p = centre(a), q = centre(Math.min(a + 1, COLS * ROWS - 1)); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  const fmt = (s: number) => (secs ? (s >= 120 ? `${+(s / 60).toFixed(2)} minutes` : `${s} seconds`) : f(s));
  const clock = (s: number) => { const t = 24 * 3600 - s, h = Math.floor(t / 3600) - 12, m = Math.floor((t % 3600) / 60), ss = t % 60; return `${h}:${String(m).padStart(2, "0")}${ss ? ":" + String(ss).padStart(2, "0") : ""} pm`; };
  // the board
  const squares = d3.range(COLS * ROWS).map((n) => ({ n, secs: n * STEP, years: d.filter((r) => Math.round(r.seconds / STEP) === n).map((r) => r.year), sets: d.filter((r) => Math.round(r.seconds / STEP) === n) }));
  const Sq = g.append("g").selectAll("g").data(squares).join("g").attr("transform", (s) => `translate(${centre(s.n)[0] - sw / 2},${centre(s.n)[1] - sh / 2})`);
  Sq.append("rect").attr("x", 2).attr("y", 2).attr("width", sw - 4).attr("height", sh - 4).attr("rx", 8).style("fill", (s) => (s.n === 0 ? ctx.ink(1) : (Math.floor(s.n / COLS) + s.n) % 2 ? "var(--hl)" : "var(--surface)"))
    .style("fill-opacity", (s) => (s.n === 0 ? 0.25 : 1)).style("stroke", "var(--line)");
  Sq.append("text").attr("class", "v").attr("x", 9).attr("y", 18).style("font-size", "10px").style("fill", "var(--muted)").text((s) => (s.n === 0 ? "" : !secs ? f.short(s.secs) : s.secs % 60 ? (narrow ? "" : "½") : `${s.secs / 60}′`));
  Sq.filter((s) => s.n === 0).append("text").attr("class", "lab").attr("x", sw / 2).attr("y", sh - 9).attr("text-anchor", "middle").style("font-weight", 700).style("font-size", "11px").text(Z.toUpperCase());
  Sq.filter((s) => s.n === 0).append("g").attr("transform", `translate(${sw / 2},${sh / 2 - 8})`).call((c) => { c.append("circle").attr("r", 11).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 2); c.append("path").attr("d", "M0,0V-8").style("stroke", ctx.ink(1)).attr("stroke-width", 2).attr("stroke-linecap", "round"); });
  Sq.filter((s) => s.years.length > 0).append("text").attr("x", sw - 8).attr("y", sh - 9).attr("text-anchor", "end").style("font-size", "9.5px").style("font-family", "var(--f-mono)").text((s) => (s.years.length > 1 ? `${s.years.length}×` : s.years.join(" ")));
  // ladders (the clock pushed back) and snakes (pushed towards midnight) for every move of 3 minutes or more
  const moves = d.slice(1).map((r, i) => ({ ...r, from: d[i].seconds, up: r.seconds > d[i].seconds, i: i + 1 }));
  const big = moves.filter((m) => Math.abs(m.seconds - m.from) >= 8 * STEP);
  const ladder = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (-dy / L) * 7, ny = (dx / L) * 7;
    let p = `M${a[0] + nx},${a[1] + ny}L${b[0] + nx},${b[1] + ny}M${a[0] - nx},${a[1] - ny}L${b[0] - nx},${b[1] - ny}`;
    for (let t = 14; t < L - 6; t += 14) { const x = a[0] + (dx * t) / L, y = a[1] + (dy * t) / L; p += `M${x + nx},${y + ny}L${x - nx},${y - ny}`; } return p; };
  const snake = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, k = Math.max(2, Math.round(L / 40));
    return d3.line().curve(d3.curveBasis)(d3.range(0, 1.001, 1 / (k * 6)).map((t) => { const w = Math.sin(t * Math.PI * 2 * k) * 9 * Math.sin(t * Math.PI); return [a[0] + dx * t + nx * w, a[1] + dy * t + ny * w]; }))!; };
  const off = (m: (typeof moves)[number]) => (m.i % 3) * 12 - 12;
  const shift = (p: [number, number], m: (typeof moves)[number]): [number, number] => [p[0] + off(m), p[1] + off(m) * 0.6];
  const J = g.append("g").selectAll("g").data(big).join("g");
  const jp = J.append("path").attr("d", (m) => (m.up ? ladder(shift(at(m.from), m), shift(at(m.seconds), m)) : snake(shift(at(m.from), m), shift(at(m.seconds), m))))
    .style("fill", "none").style("stroke", (m) => (m.up ? ctx.ink(0) : ctx.ink(1))).attr("stroke-width", (m) => (m.up ? 2.4 : 5)).attr("stroke-linecap", "round").style("opacity", 0.8);
  J.filter((m) => !m.up).append("circle").attr("cx", (m) => shift(at(m.from), m)[0]).attr("cy", (m) => shift(at(m.from), m)[1]).attr("r", 6).style("fill", ctx.ink(1));
  const jx = (m: (typeof moves)[number]) => (shift(at(m.from), m)[0] + shift(at(m.seconds), m)[0]) / 2 + 8, jy = (m: (typeof moves)[number]) => (shift(at(m.from), m)[1] + shift(at(m.seconds), m)[1]) / 2;
  const jPlaced: [number, number][] = [], jShow = (m: (typeof moves)[number]) => { if (!narrow) return true; const p: [number, number] = [jx(m), jy(m)]; if (p[0] > W - 34 || jPlaced.some((q) => Math.abs(q[0] - p[0]) < 36 && Math.abs(q[1] - p[1]) < 15)) return false; jPlaced.push(p); return true; };
  J.filter(jShow).append("text").attr("x", (m) => (shift(at(m.from), m)[0] + shift(at(m.seconds), m)[0]) / 2 + 8).attr("y", (m) => (shift(at(m.from), m)[1] + shift(at(m.seconds), m)[1]) / 2).style("font-size", "10px").style("font-family", "var(--f-mono)").style("font-weight", 600)
    .style("fill", (m) => (m.up ? ctx.ink(0) : ctx.ink(1))).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text((m) => m.year);
  // the token: today's setting
  const last = d[d.length - 1];
  const token = g.append("g").attr("transform", `translate(${at(last.seconds)})`).style("pointer-events", "none");
  token.append("ellipse").attr("rx", 11).attr("ry", 4).attr("cy", 12).style("fill", "var(--fg)").style("opacity", 0.2);
  token.append("path").attr("d", "M-9,12 Q-8,0 -4,-3 A7,7 0 1 1 4,-3 Q8,0 9,12Z").style("fill", "var(--fg)").style("stroke", "var(--surface)").attr("stroke-width", 1.5);
  const tlab = token.append("text").attr("class", "v").attr("y", -16).attr("text-anchor", "middle").style("font-size", "11px").style("font-weight", 700).style("paint-order", "stroke").style("stroke", "var(--surface)").style("stroke-width", "3px").text(last.year);
  // key
  const k = g.append("g").attr("transform", `translate(${bx},${H - (narrow ? 40 : 30)})`);
  k.append("path").attr("d", ladder([0, 0], [34, 0])).style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  k.append("text").attr("x", 44).attr("y", 4).style("font-size", "10.5px").text(`ladder: pushed back from ${Z}`);
  k.append("path").attr("d", narrow ? snake([0, 20], [34, 20]) : snake([230, 0], [268, 0])).style("fill", "none").style("stroke", ctx.ink(1)).attr("stroke-width", 4).attr("stroke-linecap", "round");
  k.append("text").attr("x", narrow ? 44 : 278).attr("y", narrow ? 24 : 4).style("font-size", "10.5px").text(`snake: moved towards it (${secs ? `${(8 * STEP) / 60} min` : f.short(8 * STEP)} or more)`);
  g.append("text").attr("x", bx).attr("y", 14).style("font-size", "10px").text(`one square = ${fmt(STEP)} to ${Z}${secs ? " · ′ = minutes" : ""}`);

  const val = (s: number) => (isClock ? clock(s) : fmt(s));
  const info = (r: Row) => ({ label: `${r.year}: ${fmt(r.seconds)} to ${Z}`, value: val(r.seconds), note: r.reason });
  bind(ctx, J, (m) => ({ label: `${m.year}: ${m.up ? "a ladder" : "a snake"}, ${fmt(m.from)} → ${fmt(m.seconds)}`, value: val(m.seconds), note: m.reason }), (m) => m.i % 6);
  bind(ctx, Sq, (s) => ({ label: s.n === 0 ? Z[0].toUpperCase() + Z.slice(1) : `Square: ${fmt(s.secs)} to ${Z}`, value: s.sets.length ? s.sets.map((r) => (r.seconds === s.secs ? `${r.year}` : `${r.year} (${fmt(r.seconds)})`)).join(", ") : "never set here", note: s.n === 0 ? (isClock ? "the clock has never reached it" : "never reached") : undefined }), (s) => s.n % 6);
  ctx.play(d.length, (i) => { const r = d[i], prev = d[Math.max(0, i - 1)];
    token.interrupt().transition().duration(dur(ctx, 520)).ease(d3.easeBackOut).attr("transform", `translate(${at(r.seconds)})`); tlab.text(r.year);
    J.style("opacity", (m) => (m.year === r.year ? 1 : 0.25)); ctx.detail(info(r));
    if (r.seconds > prev.seconds) ctx.sound.chime(); else if (r.seconds < prev.seconds - 120) ctx.sound.whoosh(); }, d.map((r) => String(r.year)));
  // the snakes and ladders draw on, then the token hops in from the 1947 square
  ctx.onEnter(() => {
    jp.each(function () { const p = this as SVGPathElement, n = p.getTotalLength(); d3.select(p).attr("stroke-dasharray", `${n} ${n}`).attr("stroke-dashoffset", n).transition().delay((_m, i) => i * 60).duration(dur(ctx, 900)).attr("stroke-dashoffset", 0); });
    if (ctx.reduced) return;
    token.attr("transform", `translate(${at(d[0].seconds)})`).transition().delay(dur(ctx, 1100)).duration(dur(ctx, 1200)).ease(d3.easeBounceOut).attr("transform", `translate(${at(last.seconds)})`).on("end", () => ctx.sound.pop(0));
  });
};
export default render;
