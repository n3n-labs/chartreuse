import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, hint, fillH, clip, keyLayout } from "../../../lib/kit";

// Run strips (a sequence-index plot): one thin row per run, one cell per step coloured by what the step was, rows grouped by
// outcome and sorted by length. Many sequences side by side show loops, dead ends and long tails at a glance. The rows grow
// step by step on entry, each led by a small glowing orb.

type Run = { id?: string | number; outcome?: string | null; steps?: (string | null)[] | string };
type Data = { stages?: string[]; outcomes?: string[]; runs?: Run[] } | Run[];
type R = { id: string; outcome: string; steps: number[]; raw: string[]; i: number };

const OTHER = "Other";
let uid = 0;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, id = `rs${++uid}`;
  const rawRuns = (Array.isArray(D) ? D : D.runs ?? []).filter((r) => r && r.steps != null);
  const narrow = ctx.width < 520, wide = !!ctx.height && ctx.height < ctx.width * 0.8 && !narrow, W = narrow ? 360 : wide ? 1100 : 600;
  const runs0 = rawRuns.map((r, i) => ({ id: r.id != null && String(r.id) !== "" ? String(r.id) : `Run ${i + 1}`, outcome: r.outcome != null && String(r.outcome) !== "" ? String(r.outcome) : "",
    raw: (Array.isArray(r.steps) ? r.steps : String(r.steps).split(/[,;|>]/)).map((s) => (s == null ? "" : String(s).trim())).filter(Boolean), i }));
  const runsIn = runs0.filter((r) => r.raw.length);
  if (!runsIn.length) { const g = ctx.svg(W, 200); g.append("text").attr("class", "lab").attr("x", W / 2).attr("y", 100).attr("text-anchor", "middle").text("No runs with steps to draw"); return; }

  // step types: the listed order, then by first use; past six, the rarest share "Other"
  const count = d3.rollup(runsIn.flatMap((r) => r.raw), (v) => v.length, (s) => s);
  const listed = (Array.isArray(D) ? [] : D.stages ?? []).map(String).filter((s) => count.has(s));
  const seen = [...new Set([...listed, ...runsIn.flatMap((r) => r.raw)])];
  const types = seen.length > 6 ? [...[...seen].sort((a, b) => (listed.includes(a) ? -1e9 + listed.indexOf(a) : -count.get(a)!) - (listed.includes(b) ? -1e9 + listed.indexOf(b) : -count.get(b)!)).slice(0, 5), OTHER] : seen;
  const typeOf = (s: string) => { const k = types.indexOf(s); return k >= 0 ? k : types.length - 1; };
  const ink = (k: number) => (types[k] === OTHER ? ctx.rest : ctx.ink(k));
  // outcomes: the listed order, then by first use; runs without one form a single group
  const outs = [...new Set([...(Array.isArray(D) ? [] : D.outcomes ?? []).map(String), ...runsIn.map((r) => r.outcome)])].filter((o) => runsIn.some((r) => r.outcome === o));
  const runs: R[] = runsIn.map((r) => ({ ...r, steps: r.raw.map(typeOf) }));
  const groups = outs.map((o) => ({ o, runs: runs.filter((r) => r.outcome === o).sort((a, b) => b.steps.length - a.steps.length || a.i - b.i) }));
  const n = runs.length, maxLen = d3.max(runs, (r) => r.steps.length)!, noun = hint<string>(ctx, "noun") ?? "steps", runNoun = hint<string>(ctx, "runNoun") ?? "runs";
  const mean = (rs: R[]) => d3.mean(rs, (r) => r.steps.length) ?? 0;
  // the group that leads: the one whose runs are longest on average (only when there are groups to compare)
  const lead = groups.length > 1 ? groups.reduce((a, b) => (mean(b.runs) > mean(a.runs) ? b : a)) : null;

  // frame: the key, then per group a header and its rows, then the step axis
  const size = narrow ? 11 : 11.5, keyItems = types.map((t, k) => `${t} ${d3.sum(runs, (r) => r.steps.filter((s) => s === k).length)}`);
  const KL = keyLayout(keyItems, W - 16, size + 1.2), keyH = KL.height + 10, headH = groups.length > 1 || groups[0].o ? 30 : 0, axisH = 26;
  const fixedH = keyH + groups.length * (headH + 6) + axisH + 8;
  const rh0 = n > 90 ? 4 : n > 60 ? 9 : 13, H0 = Math.max(narrow ? 520 : 420, fixedH + n * rh0);
  const H = ctx.height ? fillH(ctx, W, Math.max(360, fixedH + n * 3), 3000) : H0, g = ctx.svg(W, H);
  const rowH = Math.max(2, Math.min(26, (H - fixedH) / n)), labels = rowH >= (narrow ? 14 : 11);
  const labW = labels ? (narrow ? 92 : wide ? 150 : 128) : 8, x0 = labW + 6, x1 = W - (narrow ? 34 : 44), cw = (x1 - x0) / maxLen, gap = cw > 5 ? 1 : cw > 2.5 ? 0.5 : 0;
  const cellH = Math.max(1.5, rowH * (rowH > 8 ? 0.62 : 0.85));

  // the key
  const K = g.append("g").attr("class", "cr-legend").attr("transform", `translate(8,18)`), it = K.selectAll("g").data(keyItems).join("g").attr("transform", (_d, i) => `translate(${KL.at[i][0]},${KL.at[i][1]})`);
  it.append("rect").attr("width", 10).attr("height", 10).attr("rx", 2).attr("y", -9).style("fill", (_d, i) => ink(i));
  it.append("text").attr("class", "lab").attr("x", 15).style("font-size", `${size}px`).each(function (_d, i) { const t = d3.select(this); t.append("tspan").text(clip(types[i], 22) + " "); t.append("tspan").attr("class", "v").style("fill", "var(--muted)").text(keyItems[i].slice(types[i].length + 1)); });

  // glow for the orbs at the head of each growing row
  const f = g.append("defs").append("filter").attr("id", `${id}-glow`).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
  f.append("feGaussianBlur").attr("stdDeviation", 2.4);

  // groups
  let y = keyH + 8;
  const rowsG = g.append("g"), meanG = g.append("g").style("pointer-events", "none");
  const place: { r: R; y: number }[] = [];
  for (const G of groups) {
    if (headH) { const m = mean(G.runs), isLead = G === lead;
      const ht = g.append("text").attr("class", "lab").attr("x", 8).attr("y", y + 18).style("font-size", narrow ? "12px" : "13px");
      ht.append("tspan").style("font-weight", 700).text(clip(G.o || "No outcome", narrow ? 20 : 34));
      ht.append("tspan").attr("class", "v").style("fill", isLead ? "var(--fg)" : "var(--muted)").style("font-weight", isLead ? 700 : 400).text(`  ${G.runs.length} ${runNoun} · ${d3.format(".1f")(m)} ${noun} on average`);
      y += headH; }
    const gy = y;
    G.runs.forEach((r) => { place.push({ r, y }); y += rowH; });
    // the group's mean length as a thin marker through its rows
    if (groups.length > 1) { const m = mean(G.runs), mx = x0 + m * cw, isLead = G === lead;
      meanG.append("line").attr("x1", mx).attr("x2", mx).attr("y1", gy - 3).attr("y2", y + 1).style("stroke", "var(--fg)").attr("stroke-width", isLead ? 1.6 : 1).style("stroke-opacity", isLead ? 0.85 : 0.5).attr("stroke-dasharray", "3 2"); }
    y += 6;
  }
  const rowG = rowsG.selectAll<SVGGElement, { r: R; y: number }>("g").data(place).join("g").attr("transform", (p) => `translate(0,${p.y})`);
  // the thread each row's cells sit on
  rowG.append("line").attr("x1", x0).attr("x2", (p) => x0 + p.r.steps.length * cw).attr("y1", rowH / 2).attr("y2", rowH / 2).style("stroke", "var(--muted)").attr("stroke-width", 0.6).style("stroke-opacity", 0.5);
  const cells = rowG.selectAll<SVGRectElement, { k: number; s: number; p: { r: R; y: number } }>("rect.c").data((p) => p.r.steps.map((s, k) => ({ k, s, p }))).join("rect").attr("class", "c")
    .attr("x", (c) => x0 + c.k * cw + gap / 2).attr("width", Math.max(0.6, cw - gap)).attr("y", (rowH - cellH) / 2).attr("height", cellH).attr("rx", Math.min(2, cw / 4)).style("fill", (c) => ink(c.s));
  if (labels) rowG.append("text").attr("class", "lab").attr("x", labW).attr("y", rowH / 2).attr("dy", "0.35em").attr("text-anchor", "end").style("font-size", `${Math.min(12, Math.max(narrow ? 11 : 10, rowH * 0.8))}px`).text((p) => clip(p.r.id, narrow ? 14 : wide ? 24 : 20));
  const lenT = rowG.append("text").attr("class", "v").attr("x", (p) => x0 + p.r.steps.length * cw + 5).attr("y", rowH / 2).attr("dy", "0.35em").style("font-size", "11px").style("fill", "var(--muted)")
    .text((p) => (rowH >= 9 ? String(p.r.steps.length) + (!labels && groups.some((G) => G.runs[0] === p.r) ? ` · ${clip(p.r.id, 18)}` : "") : ""));
  // a wide invisible strip per row carries the hover
  const hit = rowG.append("rect").attr("x", 0).attr("width", W).attr("y", 0).attr("height", rowH).style("fill", "transparent");

  // the step axis
  const ax = d3.scaleLinear().domain([0, maxLen]).range([x0, x1]), ay = y + 4, ticks = ax.ticks(narrow ? 4 : 6).filter((t) => Number.isInteger(t));
  const A = g.append("g");
  A.selectAll("text").data(ticks).join("text").attr("class", "v").attr("x", (t) => ax(t)).attr("y", ay + 12).attr("text-anchor", "middle").style("font-size", "11px").style("fill", "var(--muted)").text((t) => String(t));
  A.append("text").attr("class", "lab").attr("x", x1 + (narrow ? 30 : 40)).attr("y", ay + 12).attr("text-anchor", "end").style("font-size", "11px").style("fill", "var(--muted)").text(noun);

  // hover
  bind(ctx, hit, (p) => { const r = p.r, by = types.map((t, k) => [t, r.steps.filter((s) => s === k).length] as const).filter(([, v]) => v);
    return { label: r.id, value: `${r.steps.length} ${noun}`, note: [r.outcome, by.map(([t, v]) => `${t} ${v}`).join(", ")].filter(Boolean).join(" · ") }; }, (p) => groups.findIndex((G) => G.o === p.r.outcome));
  hit.on("pointerenter.l", (_e, p) => rowG.style("opacity", (q) => (q === p ? 1 : 0.35))).on("pointerleave.l", () => rowG.style("opacity", 1));

  // the entry: every row grows one step at a time from the left, a glowing orb at its head; the longest finish last
  const orbG = g.append("g").style("pointer-events", "none");
  let timer: d3.Timer | null = null, taps = 0; // at most three taps as the strips grow
  const stop = () => { timer?.stop(); timer = null; orbG.selectAll("*").remove(); };
  const settle = () => { stop(); cells.style("opacity", 1); lenT.style("opacity", 1); meanG.style("opacity", 1); };
  const grow = () => { taps = 0;
    if (ctx.reduced) return; stop();
    const T = Math.max(3500, Math.min(8000, maxLen * 120)), per = T / maxLen;
    cells.style("opacity", 0); lenT.style("opacity", 0); meanG.style("opacity", 0);
    const heads = orbG.selectAll<SVGGElement, { r: R; y: number }>("g").data(place).join("g");
    heads.append("circle").attr("r", Math.max(2.5, Math.min(6, rowH * 0.45))).style("fill", (p) => ink(p.r.steps[0])).style("opacity", 0.9);
    heads.append("circle").attr("r", Math.max(1, Math.min(2.4, rowH * 0.18))).style("fill", "var(--fg)");
    let shown = 0, lastSound = -1e9;
    timer = d3.timer((e) => {
      const k = Math.min(maxLen, e / per);
      if (Math.floor(k) > shown) { shown = Math.floor(k); cells.filter((c) => c.k < shown).style("opacity", 1); if (e - lastSound > 600 && taps < 3) { lastSound = e; taps++; ctx.sound.tap(shown / maxLen); } }
      heads.attr("transform", (p) => `translate(${x0 + Math.min(k, p.r.steps.length) * cw},${p.y + rowH / 2})`).style("opacity", (p) => (k >= p.r.steps.length + 0.6 ? 0 : 1))
        .each(function (p) { d3.select(this).select("circle").style("fill", ink(p.r.steps[Math.min(p.r.steps.length - 1, Math.floor(k))])); });
      if (k >= maxLen) { settle(); meanG.style("opacity", 0).transition().duration(dur(ctx, 500)).style("opacity", 1); ctx.sound.done(); }
    });
  };
  const b = ctx.button("Replay", () => grow());
  if (ctx.reduced) b.style.display = "none";
  ctx.onEnter(() => { ctx.sound.appear(); grow(); });
  return () => stop();
};
export default render;
