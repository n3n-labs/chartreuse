import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Version = { name: string; note: string; text: string };
type Data = { before: Version; after: Version };
type Tok = { w: string; op: "same" | "del" | "ins"; hunk: number; i: number };

// word-level diff by longest common subsequence
function diff(a: string[], b: string[]): Tok[] {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: Tok[] = []; let i = 0, j = 0;
  while (i < n || j < m) { if (i < n && j < m && a[i] === b[j]) { out.push({ w: a[i], op: "same", hunk: -1, i: 0 }); i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] > L[i + 1][j])) { out.push({ w: b[j], op: "ins", hunk: -1, i: 0 }); j++; } else { out.push({ w: a[i], op: "del", hunk: -1, i: 0 }); i++; } }
  // group neighbouring changes into hunks, deletions first inside each
  let h = -1, prev = "same"; out.forEach((t, k) => { t.i = k; if (t.op !== "same") { if (prev === "same") h++; t.hunk = h; } prev = t.op; });
  return out;
}

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, all = diff(D.before.text.split(" "), D.after.text.split(" ")), hunks0 = d3.max(all, (t) => t.hunk)! + 1;
  // a portrait video frame (ctx.height set, phone width) holds only so much text: keep the words that fit, ending in "…"
  const fit = ctx.height && ctx.width < 520 ? Math.max(200, Math.floor((ctx.height - 120 - Math.ceil(all.length / 34) * 9 * (ctx.width / 340)) / 19.5) * Math.floor((ctx.width - 24) / 6.6)) : Infinity;
  let used = 0; const toks = all.filter((t) => (used += t.w.length + 1) <= fit), cut = toks.length < all.length, hunks = cut ? d3.max(toks, (t) => t.hunk)! + 1 : hunks0;
  if (cut) toks.push({ w: "…", op: "same", hunk: -1, i: toks.length });
  const DEL = 3, INS = 0, nDel = toks.filter((t) => t.op === "del").length, nIns = toks.filter((t) => t.op === "ins").length;
  // overview strip: every word as a block, in reading order
  // phones (docs/mobile.md): 340 wide, the summary on two lines, the text a little smaller so the page stays short
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, cols = narrow ? 34 : 60, bw = W / cols, rows = Math.ceil(toks.length / cols), HD = narrow ? 44 : 24, rp = narrow ? 13 : 9, g = ctx.svg(W, rows * rp + HD + 6);
  const head = g.append("text").attr("class", "lab").attr("y", 13).style("font-size", "12px");
  head.append("tspan").style("font-weight", 700).text(`${D.before.name} → ${D.after.name}: `);
  if (narrow) head.append("tspan").attr("x", 0).attr("dy", 17).text("");
  head.append("tspan").style("fill", ctx.ink(INS)).style("font-weight", 700).text(`+${nIns} words`);
  head.append("tspan").text("  ");
  head.append("tspan").style("fill", ctx.ink(DEL)).style("font-weight", 700).text(`−${nDel} words`);
  head.append("tspan").style("fill", "var(--muted)").text(narrow ? ` · ${hunks} changes` : ` · ${hunks} changes · ${toks.length - nDel - nIns} words kept`);
  const block = g.append("g").attr("transform", `translate(0,${HD})`).selectAll("rect").data(toks).join("rect").attr("x", (t) => (t.i % cols) * bw).attr("y", (t) => Math.floor(t.i / cols) * rp).attr("width", bw - 1.2).attr("height", rp - 2).attr("rx", 1.5)
    .style("fill", (t) => (t.op === "same" ? "var(--rest)" : ctx.ink(t.op === "ins" ? INS : DEL)));

  // the text itself, as HTML so it wraps and stays readable on a phone
  const box = d3.select(ctx.el).append("div").style("font-family", "var(--f-body)").style("font-size", narrow ? "13px" : "16px").style("line-height", narrow ? "1.5" : "1.75").style("color", "var(--fg)").style("margin-top", "10px").style("max-width", "62ch");
  const span = box.selectAll("span").data(toks).join("span").text((t) => t.w + " ").style("display", narrow ? "inline-block" : "inline").style("margin-right", narrow ? "0.27em" : "0").style("border-radius", "4px").style("padding", "1px 0")
    .style("background", (t) => (t.op === "ins" ? `color-mix(in oklab, ${ctx.ink(INS)} 26%, transparent)` : t.op === "del" ? `color-mix(in oklab, ${ctx.ink(DEL)} 18%, transparent)` : "transparent"))
    .style("color", (t) => (t.op === "del" ? ctx.ink(DEL) : "var(--fg)")).style("text-decoration", (t) => (t.op === "del" ? "line-through" : "none")).style("transition", "opacity .25s");
  const hunkText = (h: number) => { const ts = toks.filter((t) => t.hunk === h), d = ts.filter((t) => t.op === "del").map((t) => t.w).join(" "), a = ts.filter((t) => t.op === "ins").map((t) => t.w).join(" ");
    return { label: `Change ${h + 1} of ${hunks}`, value: d && a ? `“${d}” → “${a}”` : a ? `added “${a}”` : `cut “${d}”`, note: d && a ? "reworded" : a ? `new in the ${D.after.name}` : `in the ${D.before.name} only` }; };
  const changed = span.filter((t) => t.op !== "same"), changedBlocks = block.filter((t) => t.op !== "same");
  bind(ctx, changed, (t) => hunkText(t.hunk), (t) => (t.op === "ins" ? 4 : 1));
  bind(ctx, changedBlocks, (t) => hunkText(t.hunk), (t) => (t.op === "ins" ? 4 : 1));
  const focus = (h: number | null) => { span.style("opacity", (t) => (h == null || t.hunk === h ? 1 : 0.35)); block.style("opacity", (t) => (h == null || t.hunk === h ? 1 : 0.3)); };
  changed.on("pointerenter.f", (_e, t) => focus(t.hunk)).on("pointerleave.f", () => focus(null));
  changedBlocks.on("pointerenter.f", (_e, t) => focus(t.hunk)).on("pointerleave.f", () => focus(null));

  // read either version on its own, or both with the changes marked
  let view: "both" | "before" | "after" = "both";
  const setView = (v: typeof view) => { view = v; Object.entries(btn).forEach(([k, b]) => b.setAttribute("aria-pressed", String(k === v)));
    span.style("display", (t) => ((v === "before" && t.op === "ins") || (v === "after" && t.op === "del") ? "none" : "inline"))
      .style("text-decoration", (t) => (v === "both" && t.op === "del" ? "line-through" : "none")).style("color", (t) => (v === "both" && t.op === "del" ? ctx.ink(DEL) : "var(--fg)"))
      .style("background", (t) => (v !== "both" ? "transparent" : t.op === "ins" ? `color-mix(in oklab, ${ctx.ink(INS)} 26%, transparent)` : t.op === "del" ? `color-mix(in oklab, ${ctx.ink(DEL)} 18%, transparent)` : "transparent")); };
  const btn: Record<string, HTMLButtonElement> = { both: ctx.button("Both, changes marked", () => setView("both"), true), before: ctx.button(D.before.name, () => setView("before"), false), after: ctx.button(D.after.name, () => setView("after"), false) };

  ctx.play(hunks, (h) => { if (view !== "both") setView("both"); focus(h); ctx.detail(hunkText(h)); ctx.sound.pop(h % 6); }, d3.range(hunks).map((h) => `Change ${h + 1}`));

  // the edits appear: kept words first, then the cuts strike through and the additions light up
  ctx.onEnter(() => { changed.style("opacity", 0).transition().delay((t) => dur(ctx, 300 + t.hunk * 70)).duration(dur(ctx, 400)).style("opacity", 1);
    changedBlocks.style("opacity", 0).transition().delay((t) => dur(ctx, 300 + t.hunk * 70)).duration(dur(ctx, 300)).style("opacity", 1); ctx.sound.chime(); });
};
export default render;
