import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Hit = { at: string; pos: number; left: string; word: string; right: string };
type Data = { title: string; author: string; year: number; words: string[]; hits: Record<string, Hit[]> };

const render: ChartRender = (ctx) => {
  // phones (docs/mobile.md): 340 wide; the concordance shows a few words either side and its first eight lines, no inner scroll
  const narrow = ctx.width < 520, D = ctx.data as Data, Ws = D.words, W = narrow ? 340 : 600, rowH = narrow ? 32 : 26, sw = narrow ? 2.6 : 1.6, top = 22, L = narrow ? 76 : 82;
  let word = Ws[1] ?? Ws[0], sort: "book" | "left" | "right" = "book", all = false;
  // where each word falls in the book: a dispersion strip, one row per word
  const H = top + Ws.length * rowH + 18, g = ctx.svg(W, H), x = d3.scaleLinear().domain([0, 1]).range([L, W - 30]);
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? "Where each word appears, first page to last" : "Where each word appears, from the first page to the last");
  const row = g.selectAll("g.w").data(Ws).join("g").attr("class", "w").attr("transform", (_w, i) => `translate(0,${top + i * rowH})`).style("cursor", "pointer")
    .attr("role", "button").attr("tabindex", 0).attr("aria-label", (w) => `List the uses of ${w}`);
  row.append("rect").attr("x", 0).attr("width", W).attr("height", rowH - 4).attr("rx", 6).style("fill", "var(--hl)").style("opacity", 0).attr("class", "bg");
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", rowH / 2 + 2).attr("text-anchor", "end").style("font-weight", 700).text((w) => w);
  row.append("text").attr("class", "v").attr("x", W).attr("y", rowH / 2 + 2).attr("text-anchor", "end").style("font-size", "11px").text((w) => D.hits[w].length);
  row.append("line").attr("x1", x(0)).attr("x2", x(1)).attr("y1", rowH / 2 - 2).attr("y2", rowH / 2 - 2).style("stroke", "var(--grid)");
  const tick = row.selectAll("line.t").data((w) => D.hits[w].map((h) => ({ w, h }))).join("line").attr("class", "t").attr("x1", (d) => x(d.h.pos)).attr("x2", (d) => x(d.h.pos)).attr("y1", 3).attr("y2", rowH - 7)
    .style("stroke", (d) => ctx.ink(Ws.indexOf(d.w))).attr("stroke-width", sw).attr("stroke-linecap", "round");
  bind(ctx, tick, (d) => ({ label: `${d.h.word}, ${d.h.at}`, value: `…${d.h.left.slice(-34)}${d.h.word}${d.h.right.slice(0, 34)}…` }), (d) => Ws.indexOf(d.w));
  g.append("text").attr("class", "v").attr("x", x(0)).attr("y", H - 2).style("font-size", "10px").style("fill", "var(--muted)").text("Letter 1");
  g.append("text").attr("class", "v").attr("x", x(1)).attr("y", H - 2).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text("the end");

  // the sort menu lives in the drawing, right above the lines it orders
  const bar = d3.select(ctx.el).append("div").attr("role", "group").attr("aria-label", "Order the lines").style("display", "flex").style("flex-wrap", "wrap").style("align-items", "center").style("gap", "6px").style("margin-top", "10px");
  const heading = bar.append("span").style("font", "600 12px var(--f-body)").style("color", "var(--fg-2)").style("margin-right", "auto");
  const sb: Record<string, HTMLButtonElement> = {};
  ([["book", "In book order"], ["left", narrow ? "Word before" : "Sort by word before"], ["right", narrow ? "Word after" : "Sort by word after"]] as const).forEach(([k, label]) => {
    sb[k] = bar.append("button").attr("type", "button").attr("class", "cr-chip").attr("aria-pressed", String(k === sort)).style("padding", "2px 9px").style("font-size", "12px").text(label)
      .on("click", () => { if (sort === k) return; sort = k; Object.entries(sb).forEach(([kk, b]) => b.setAttribute("aria-pressed", String(kk === k))); show(dur(ctx, 250)); ctx.sound.done(); }).node()!; });
  // the concordance itself: every use lined up on the word, as HTML so it reads well on a phone
  const box = d3.select(ctx.el).append("div").style("max-height", narrow ? "none" : "430px").style("overflow", narrow ? "hidden" : "auto").style("margin-top", "8px").style("border-top", "1px solid var(--line)").style("border-bottom", "1px solid var(--line)");
  const tbl = box.append("div").style("display", "grid").style("grid-template-columns", "1fr auto 1fr").style("column-gap", "8px").style("font-family", "var(--f-body)").style("font-size", "14px").style("line-height", "1.9").style("color", "var(--fg-2)");
  const show = (ms: number) => {
    const hs = D.hits[word].slice(), k = Ws.indexOf(word);
    // sort keys: the words nearest the keyword first (before: read backwards), letters only, so "said," sorts with "said"
    const words = (t: string) => t.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}']/gu, "")).filter(Boolean);
    const key = (h: Hit) => (sort === "left" ? words(h.left).reverse() : words(h.right)).slice(0, 4).join(" ");
    if (sort !== "book") hs.sort((a, b) => key(a).localeCompare(key(b)) || a.pos - b.pos);
    heading.text(`${hs.length} uses of “${word}”${sort === "book" ? ", first to last" : sort === "left" ? ", by the word before" : ", by the word after"}`);
    tbl.selectAll("*").remove(); (box.node() as HTMLElement).scrollTop = 0;
    more.style("display", narrow && hs.length > 8 ? "inline-flex" : "none").text(all ? "Show fewer" : `Show all ${hs.length}`);
    // phones: a few whole words either side, about 15 letters, so every line fits without clipping
    const lw = (s: string) => { const w = s.trim().split(/\s+/); let o = ""; for (let j = w.length - 1; j >= 0 && (o + " " + w[j]).length <= 16; j--) o = (w[j] + " " + o).trim(); return o; };
    const rw = (s: string) => { const w = s.trim().split(/\s+/); let o = ""; for (const t of w) { if ((o + " " + t).length > 16) break; o = (o + " " + t).trim(); } return o; };
    (narrow && !all ? hs.slice(0, 8) : hs).forEach((h, i) => {
      const cells = [tbl.append("div").style("text-align", "right").style("white-space", "nowrap").style("overflow", "hidden").style("direction", "rtl").append("span").style("direction", "ltr").style("unicode-bidi", "plaintext").text(narrow ? lw(h.left) : h.left.trim()),
        tbl.append("div").style("font-weight", "700").style("color", ctx.ink(k)).text(h.word), tbl.append("div").style("white-space", "nowrap").style("overflow", "hidden").text(narrow ? rw(h.right) : h.right.trim())];
      const rowSel = d3.selectAll(cells.map((c) => (c.node() as HTMLElement).closest("div")!)).datum(h);
      bind(ctx, rowSel as any, () => ({ label: `${h.word}, ${h.at}`, value: `…${h.left.trim().split(" ").slice(-6).join(" ")} ${h.word} ${h.right.trim().split(" ").slice(0, 6).join(" ")}…` }), () => k);
      rowSel.on("pointerenter.f", () => tick.attr("stroke-width", (d) => (d.h === h ? 4 : sw)).style("opacity", (d) => (d.w !== word || d.h === h ? 1 : 0.35))).on("pointerleave.f", () => tick.attr("stroke-width", sw).style("opacity", (d) => (d.w === word ? 1 : 0.35)));
      if (ms) rowSel.style("opacity", 0).transition().delay(Math.min(i, 20) * 25).duration(ms).style("opacity", 1);
    });
    row.select("rect.bg").style("opacity", (w) => (w === word ? 1 : 0)); tick.style("opacity", (d) => (d.w === word ? 1 : 0.35));
  };
  // phones show the first eight lines; this opens the rest
  const more = d3.select(ctx.el).append("button").attr("type", "button").attr("class", "cr-chip").style("margin-top", "6px").style("font-size", "12px")
    .on("click", () => { all = !all; show(0); });
  show(0);
  const pick = (w: string) => { if (w === word) return; word = w; all = false; show(dur(ctx, 250)); ctx.sound.highlight(Ws.indexOf(w)); };
  row.on("click.pick", (_e, w) => pick(w)).on("keydown.pick", (e: KeyboardEvent, w) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(w); } });


  ctx.onEnter(() => { tick.attr("y2", 3).transition().duration(dur(ctx, 500)).delay((d) => dur(ctx, d.h.pos * 900 + Ws.indexOf(d.w) * 60)).attr("y2", rowH - 7); ctx.sound.whoosh(); });
};
export default render;
