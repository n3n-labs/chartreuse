import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint, fillRow, clip } from "../../../lib/kit";

// The same shape as the message network: who sent what to whom, in order. tokens null marks an instruction (a template,
// not a model's reply); at, stage and step are optional.
type Msg = { at?: string | number; from: string; to: string; stage?: string; step?: string; tokens?: number | null };
type Data = { run?: string; stages?: string[]; agents?: { name: string }[]; messages: Msg[] };

const toMs = (v: string | number | undefined) => (typeof v === "number" ? v * 1000 : v == null ? NaN : Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(v) || !/\d\d:\d\d/.test(v) ? v : `${v.replace(" ", "T")}Z`));
const dw = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, "0")} s` : ""}` : s < 172800 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 8640) / 10} days`; };

const render: ChartRender = (ctx) => {
  const data = ctx.data as Data, raw = (data.messages ?? []).filter((m) => m && m.from != null && m.to != null);
  if (!raw.length) { ctx.el.textContent = "No messages to draw."; return; }
  // messages in the order they were sent (rows' order when there are no times, or for ties)
  const msgs = raw.map((m, i) => ({ ...m, from: String(m.from), to: String(m.to), i, t: toMs(m.at) }))
    .sort((p, q) => (Number.isFinite(p.t) && Number.isFinite(q.t) ? p.t - q.t : 0) || p.i - q.i).map((m, k) => ({ ...m, k }));
  const timed = msgs.every((m) => Number.isFinite(m.t));
  // lanes: the listed agents first, in their order, then anyone else in order of first message; past ten the quietest share one lane
  const listed = (data.agents ?? []).map((a) => String(a.name)), seen = [...new Set(msgs.flatMap((m) => [m.from, m.to]))];
  let lanes = [...listed.filter((a) => seen.includes(a)), ...seen.filter((a) => !listed.includes(a))];
  const MAXL = ctx.width < 520 ? 7 : 10, cnt = (a: string) => msgs.filter((m) => m.from === a || m.to === a).length;
  let other: string | null = null;
  if (lanes.length > MAXL) { const keep = new Set(lanes.slice().sort((p, q) => cnt(q) - cnt(p)).slice(0, MAXL - 1)); other = `${lanes.length - MAXL + 1} others`; lanes = [...lanes.filter((a) => keep.has(a)), other]; }
  const laneOf = (a: string) => (lanes.includes(a) ? a : other!);
  // stages: listed order, then order of first use; past six they share the resting colour
  const stages = [...new Set([...(data.stages ?? []).filter((s) => msgs.some((m) => m.stage === s)), ...msgs.map((m) => m.stage).filter((s): s is string => s != null)])];
  const sInk = (s?: string) => { const k = s == null ? 0 : stages.indexOf(s); return k >= 0 && k < 6 ? ctx.ink(k) : ctx.rest; };

  // ---------- the loops: runs of messages back and forth between the same two lanes (what leads) ----------
  const pair = (m: { from: string; to: string }) => [laneOf(m.from), laneOf(m.to)].sort().join("\u0001");
  const runs: { a: number; b: number; key: string }[] = [];
  msgs.forEach((m, k) => { const r = runs[runs.length - 1]; if (r && r.key === pair(m) && r.b === k - 1) r.b = k; else runs.push({ a: k, b: k, key: pair(m) }); });
  const minLoop = Math.max(6, Math.round(msgs.length * 0.08)), loops = runs.filter((r) => r.b - r.a + 1 >= minLoop && !r.key.split("\u0001").every((x, _i, arr) => x === arr[0]));
  const inLoop = (k: number) => !loops.length || loops.some((r) => k >= r.a && k <= r.b);
  const inLoops = d3.sum(loops, (r) => r.b - r.a + 1);

  // ---------- layout: lanes across, messages down the page in order ----------
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, Lm = narrow ? 40 : 62, Rm = loops.length ? (narrow ? 22 : 30) : 8;
  const words = (s: string) => s.split(/\s+/);
  const laneW = (W - Lm - Rm) / lanes.length, chars = Math.max(4, Math.floor(laneW / (narrow ? 5.6 : 5.9)));
  // a lane's name wraps to three lines at most, each clipped to the lane's width
  const wrap = (s: string) => { const out: string[] = []; for (const w of words(s)) { const l = out[out.length - 1]; if (l != null && (l + " " + w).length <= chars) out[out.length - 1] = l + " " + w; else out.push(w); } return out.length > 3 ? [...out.slice(0, 2), clip(out.slice(2).join(" "), chars)] : out.map((l) => clip(l, chars)); };
  // phones: names on a slant, one line each, so seven lanes fit 340 units
  const names = lanes.map((a) => (narrow ? [clip(a, 22)] : wrap(a))), slant = narrow ? 0.64 * 5.4 * d3.max(names, (n) => n[0].length)! + 4 : 0;
  const headH = narrow ? slant + 8 : 14 + d3.max(names, (n) => n.length)! * 12;
  // the key wraps onto a second line when it passes the width
  const keyItems = [...stages.slice(0, 6).map((s) => clip(s, 12)), ...(msgs.some((m) => m.tokens === null) ? ["instruction"] : [])];
  let kx0 = 0, kRows = 1; keyItems.forEach((t) => { const w = 30 + t.length * 5.6; if (kx0 > 0 && kx0 + w > W - 4) { kx0 = 0; kRows++; } kx0 += w; });
  const keyH = 34 + (kRows - 1) * 15, T = keyH + headH + 8, B = 14;
  const RH = fillRow(ctx, W, msgs.length, T + B, narrow ? 7.5 : 8.6, narrow ? 24 : 16), H = T + msgs.length * RH + B, g = ctx.svg(W, H);
  const lx = (a: string) => Lm + (lanes.indexOf(laneOf(a)) + 0.5) * laneW, y = (k: number) => T + (k + 0.5) * RH;

  // ---------- header: how much of the run the loops were, the key ----------
  const head = g.append("g").attr("transform", "translate(2,14)");
  const loopWord = (r: { key: string }) => r.key.split("\u0001").map((s) => clip(s, narrow ? 12 : 22)).join(" ↔ ");
  head.append("text").attr("class", "v").style("font-size", narrow ? "11.5px" : "12.5px").style("font-weight", 700)
    .text(loops.length ? `${inLoops} of ${msgs.length} messages in ${loops.length === 1 ? "one loop" : `${loops.length} loops`}` : `${msgs.length} messages, ${lanes.length} ${lanes.length === 1 ? "agent" : "agents"}`);
  const key = g.append("g").attr("class", "cr-legend").attr("transform", `translate(2,${34 - 4})`).style("pointer-events", "none");
  let kx = 0, ky = 0;
  const keyIt = (t: string, draw: (s: d3.Selection<SVGGElement, unknown, null, undefined>) => void) => { const w = 30 + t.length * 5.6; if (kx > 0 && kx + w > W - 4) { kx = 0; ky += 15; } const s = key.append("g").attr("transform", `translate(${kx},${ky})`); draw(s); s.append("text").attr("class", "lab").attr("x", 19).style("font-size", "10.5px").text(t); kx += w; };
  stages.slice(0, 6).forEach((s) => keyIt(clip(s, 12), (k) => k.append("path").attr("d", "M0,-4 H14").style("stroke", sInk(s)).attr("stroke-width", 3)));
  const hasInstr = msgs.some((m) => m.tokens === null);
  if (hasInstr) keyIt("instruction", (k) => k.append("path").attr("d", "M0,-4 H14").style("stroke", "var(--fg-2)").attr("stroke-width", 1.4).attr("stroke-dasharray", "3 2"));

  // ---------- lanes: names on top, a lifeline down ----------
  const laneG = g.append("g").selectAll("g").data(lanes).join("g").attr("transform", (a) => `translate(${lx(a)},0)`);
  laneG.append("line").attr("y1", T - 4).attr("y2", H - B + 4).style("stroke", "var(--grid)").attr("stroke-width", 1.2).attr("stroke-dasharray", "2 3");
  const busiest = lanes.slice().sort((p, q) => d3.sum(msgs, (m) => +(laneOf(m.from) === q || laneOf(m.to) === q)) - d3.sum(msgs, (m) => +(laneOf(m.from) === p || laneOf(m.to) === p)))[0];
  laneG.each(function (a, i) {
    const t = d3.select(this).append("text").attr("class", "lab").style("font-size", narrow ? "9.5px" : "10.5px").style("font-weight", a === busiest ? 700 : 400);
    if (narrow) { t.attr("transform", `translate(-2,${T - 8}) rotate(-50)`).text(names[i][0]); return; }
    t.attr("text-anchor", "middle").attr("y", keyH + 12);
    names[i].forEach((l, j) => t.append("tspan").attr("x", 0).attr("dy", j ? 12 : 0).text(l));
  });

  // ---------- stage bands down the left, with the time each began ----------
  const bands = d3.groups(msgs.filter((m) => m.stage != null), (m) => m.stage!).map(([s, ms]) => ({ s, a: ms[0].k, b: ms[ms.length - 1].k })).sort((p, q) => p.a - q.a);
  // a stage that comes back later (a second Review) gets its own band
  const segs: { s: string; a: number; b: number }[] = [];
  msgs.forEach((m) => { if (m.stage == null) return; const l = segs[segs.length - 1]; if (l && l.s === m.stage && l.b === m.k - 1) l.b = m.k; else segs.push({ s: m.stage, a: m.k, b: m.k }); });
  const bandG = g.insert("g", ":first-child");
  bandG.selectAll("rect").data(segs).join("rect").attr("x", 0).attr("width", W).attr("y", (s) => T + s.a * RH).attr("height", (s) => (s.b - s.a + 1) * RH).style("fill", (_s, i) => (i % 2 ? "var(--grid)" : "transparent")).style("opacity", 0.35);
  const t0 = timed ? msgs[0].t : 0;
  const bl = g.append("g").selectAll("g").data(segs.filter((s) => (s.b - s.a + 1) * RH >= 11)).join("g").attr("transform", (s) => `translate(2,${T + s.a * RH + 10})`);
  bl.append("text").attr("class", "lab").style("font-size", narrow ? "9.5px" : "10.5px").style("font-weight", 700).style("fill", (s) => sInk(s.s)).text((s) => clip(s.s, narrow ? 7 : 11));
  if (timed) bl.filter((s) => (s.b - s.a + 1) * RH >= 24).append("text").attr("class", "v").attr("y", 12).style("font-size", "9px").style("fill", "var(--muted)").text((s) => (s.a === 0 ? "start" : `+${dw(msgs[s.a].t - t0).replace(/ \d+ s$/, "")}`));
  void bands;

  // ---------- the messages: an arrow from the sender's lifeline to the receiver's ----------
  const ft = num(ctx, "tokens"), tmax = d3.max(msgs, (m) => m.tokens ?? 0) || 1;
  const sw = (m: Msg) => (m.tokens == null ? 1.3 : 1.4 + 2.4 * Math.sqrt((m.tokens ?? 0) / tmax));
  const col = (m: (typeof msgs)[number]) => (inLoop(m.k) ? sInk(m.stage) : ctx.rest);
  const ah = (narrow ? 4 : 5);
  const rows = g.append("g").selectAll("g").data(msgs).join("g").attr("transform", (m) => `translate(0,${y(m.k)})`);
  rows.append("rect").attr("x", Lm).attr("width", W - Lm - Rm).attr("y", -RH / 2).attr("height", RH).style("fill", "transparent");
  const self = (m: Msg) => laneOf(m.from) === laneOf(m.to);
  const shaft = rows.append("path").attr("class", "m").style("fill", "none").style("stroke", col).attr("stroke-width", sw).attr("stroke-linecap", "round")
    .attr("stroke-dasharray", (m) => (m.tokens === null ? "3 2.5" : null)).style("opacity", (m) => (inLoop(m.k) ? 1 : 0.85));
  const tip = rows.append("path").style("fill", col);
  // draw a message at progress p (0..1) from the sender toward the receiver
  const draw = (m: (typeof msgs)[number], p: number) => {
    const a = lx(m.from), b = lx(m.to), d = b >= a ? 1 : -1;
    if (self(m)) return { s: `M${a},${-RH * 0.3} h${10 * p} v${RH * 0.6} h${-10 * p}`, t: p >= 1 ? `M${a},${RH * 0.3} l${ah},${-ah / 1.6} v${ah * 1.25}Z` : "" };
    const e = a + (b - a) * p - d * (p >= 1 ? ah * 0.9 : 0);
    return { s: `M${a},0 H${e}`, t: p > 0.02 ? `M${a + (b - a) * p},0 l${-d * ah * 1.5},${-ah * 0.8} v${ah * 1.6}Z` : "" };
  };
  const setP = (sel: d3.Selection<any, (typeof msgs)[number], any, any>, p: (m: (typeof msgs)[number]) => number) => { sel.each(function (m) { const r = draw(m, p(m)), n = d3.select(this); n.select("path.m").attr("d", r.s); n.select("path:not(.m)").attr("d", r.t); }); };
  setP(rows, () => 1);
  // dots where each message leaves its sender
  rows.append("circle").attr("cx", (m) => lx(m.from)).attr("r", (m) => (m.tokens === null ? 1.6 : 2.2)).style("fill", col);

  // ---------- each loop: a bracket on the right with its count ----------
  const br = g.append("g").selectAll("g").data(loops).join("g").attr("transform", (r) => `translate(${W - Rm + 6},0)`);
  br.append("path").attr("d", (r) => `M0,${T + r.a * RH + 2} h5 V${T + (r.b + 1) * RH - 2} h-5`).style("fill", "none").style("stroke", "var(--fg-2)").attr("stroke-width", 1.4);
  br.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", narrow ? "9.5px" : "10.5px").style("font-weight", 700)
    .attr("transform", (r) => `translate(${narrow ? 13 : 16},${T + ((r.a + r.b + 1) / 2) * RH}) rotate(90)`)
    .text((r) => { const n = r.b - r.a + 1, room = ((r.b - r.a + 1) * RH) / 5.8; const full = `${n} messages: ${loopWord(r)}`; return full.length <= room ? full : `${n} messages`.length <= room ? `${n} messages` : `${n}`; });

  // ---------- reading a message ----------
  const fmT = (m: (typeof msgs)[number]) => (timed ? (m.k === 0 ? "at the start" : `${dw(m.t - t0)} in`) : `message ${m.k + 1} of ${msgs.length}`);
  bind(ctx, rows, (m) => ({ label: `${m.from} → ${m.to}`, value: m.tokens == null ? `instruction, ${fmT(m)}` : `${ft(m.tokens)}, ${fmT(m)}`, note: [m.step, m.stage, inLoop(m.k) && loops.length ? "in a loop" : ""].filter(Boolean).join(" · ") || undefined }), (m) => Math.max(0, stages.indexOf(m.stage ?? "")) + 1);
  rows.on("pointerenter.f", function (_e, m) { rows.style("opacity", (o) => (pair(o) === pair(m) ? 1 : 0.25)); }).on("pointerleave.f", () => rows.style("opacity", 1));

  // ---------- Play: one step per stage band ----------
  if (segs.length > 1) ctx.play(segs.length, (i) => {
    const s = segs[i], n = s.b - s.a + 1;
    rows.style("opacity", (m) => (m.k >= s.a && m.k <= s.b ? 1 : 0.18));
    const ps = d3.rollups(msgs.slice(s.a, s.b + 1), (v) => v.length, pair).sort((p, q) => q[1] - p[1])[0];
    ctx.detail({ label: s.s, value: `${n} message${n === 1 ? "" : "s"}${timed ? `, ${dw(msgs[s.b].t - msgs[s.a].t)}` : ""}`, note: ps ? `mostly ${ps[0].split("\u0001").join(" ↔ ")}` : undefined });
  }, segs.map((s) => s.s));

  // ---------- entry: the run replays, each message flying from sender to receiver in order ----------
  let timer: d3.Timer | null = null, taps = 0; // at most three taps in the loop
  ctx.onEnter(() => {
    const total = dur(ctx, 4200); if (!total) return;
    const per = total / msgs.length, fly = Math.min(380, per * 3);
    setP(rows, () => 0); rows.selectAll("circle").style("opacity", 0); br.style("opacity", 0);
    let landed = -1; taps = 0; ctx.sound.appear();
    timer = d3.timer((el) => {
      setP(rows, (m) => Math.max(0, Math.min(1, d3.easeCubicOut((el - m.k * per) / fly))));
      rows.selectAll<SVGCircleElement, (typeof msgs)[number]>("circle").style("opacity", (m) => (el >= m.k * per ? 1 : 0));
      while (landed + 1 < msgs.length && el >= (landed + 1) * per + fly) { landed++; const m = msgs[landed]; if (inLoop(m.k) && loops.length && taps++ < 3) ctx.sound.tap((lx(m.to) - Lm) / (W - Lm - Rm)); }
      br.style("opacity", (r) => (landed >= r.b ? 1 : 0));
      if (el > total + fly) { timer?.stop(); timer = null; setP(rows, () => 1); br.style("opacity", 1); ctx.sound.done(); }
    });
  });
  return () => { timer?.stop(); };
};
export default render;
