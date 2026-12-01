import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Hit = { at: string; pos: number; left: string; word: string; right: string };
type Data = { title: string; author: string; year: number; words: string[]; hits: Record<string, Hit[]> };

const render: ChartRender = (ctx) => {
  const D = ctx.data as Data, Ws = D.words, W = 600, rowH = 26, top = 22, L = 82;
  let word = Ws[1] ?? Ws[0], sort: "book" | "left" | "right" = "book";
  // where each word falls in the book: a dispersion strip, one row per word
  const H = top + Ws.length * rowH + 18, g = ctx.svg(W, H), x = d3.scaleLinear().domain([0, 1]).range([L, W - 30]);
  g.append("text").attr("class", "lab").attr("x", L).attr("y", 12).style("font-size", "11px").style("fill", "var(--muted)").text("Where each word appears, from the first page to the last");
  const row = g.selectAll("g.w").data(Ws).join("g").attr("class", "w").attr("transform", (_w, i) => `translate(0,${top + i * rowH})`).style("cursor", "pointer");
  row.append("rect").attr("x", 0).attr("width", W).attr("height", rowH - 4).attr("rx", 6).style("fill", "var(--hl)").style("opacity", 0).attr("class", "bg");
  row.append("text").attr("class", "lab").attr("x", L - 10).attr("y", rowH / 2 + 2).attr("text-anchor", "end").style("font-weight", 700).text((w) => w);
  row.append("text").attr("class", "v").attr("x", W).attr("y", rowH / 2 + 2).attr("text-anchor", "end").style("font-size", "11px").text((w) => D.hits[w].length);
  row.append("line").attr("x1", x(0)).attr("x2", x(1)).attr("y1", rowH / 2 - 2).attr("y2", rowH / 2 - 2).style("stroke", "var(--grid)");
  const tick = row.selectAll("line.t").data((w) => D.hits[w].map((h) => ({ w, h }))).join("line").attr("class", "t").attr("x1", (d) => x(d.h.pos)).attr("x2", (d) => x(d.h.pos)).attr("y1", 3).attr("y2", rowH - 7)
    .style("stroke", (d) => ctx.ink(Ws.indexOf(d.w))).attr("stroke-width", 1.6).attr("stroke-linecap", "round");
  bind(ctx, tick, (d) => ({ label: `${d.h.word}, ${d.h.at}`, value: `…${d.h.left.slice(-34)}${d.h.word}${d.h.right.slice(0, 34)}…` }), (d) => Ws.indexOf(d.w));
  g.append("text").attr("class", "v").attr("x", x(0)).attr("y", H - 2).style("font-size", "10px").style("fill", "var(--muted)").text("Letter 1");
  g.append("text").attr("class", "v").attr("x", x(1)).attr("y", H - 2).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text("the end");

  // the concordance itself: every use lined up on the word, as HTML so it reads well on a phone
  const box = d3.select(ctx.el).append("div").style("max-height", "430px").style("overflow", "auto").style("margin-top", "8px").style("border-top", "1px solid var(--line)").style("border-bottom", "1px solid var(--line)");
  const tbl = box.append("div").style("display", "grid").style("grid-template-columns", "1fr auto 1fr").style("column-gap", "8px").style("font-family", "var(--f-body)").style("font-size", "14px").style("line-height", "1.9").style("color", "var(--fg-2)");
  const show = (ms: number) => {
    const hs = D.hits[word].slice(), k = Ws.indexOf(word);
    if (sort === "left") hs.sort((a, b) => (a.left.trim().split(" ").pop() || "").toLowerCase().localeCompare((b.left.trim().split(" ").pop() || "").toLowerCase()));
    if (sort === "right") hs.sort((a, b) => a.right.replace(/^[^a-zA-Z]+/, "").toLowerCase().localeCompare(b.right.replace(/^[^a-zA-Z]+/, "").toLowerCase()));
    tbl.selectAll("*").remove();
    hs.forEach((h, i) => {
      const cells = [tbl.append("div").style("text-align", "right").style("white-space", "nowrap").style("overflow", "hidden").style("direction", "rtl").append("span").style("direction", "ltr").style("unicode-bidi", "plaintext").text(h.left.trim()),
        tbl.append("div").style("font-weight", "700").style("color", ctx.ink(k)).text(h.word), tbl.append("div").style("white-space", "nowrap").style("overflow", "hidden").text(h.right.trim())];
      const rowSel = d3.selectAll(cells.map((c) => (c.node() as HTMLElement).closest("div")!)).datum(h);
      bind(ctx, rowSel as any, () => ({ label: `${h.word}, ${h.at}`, value: `…${h.left.trim().split(" ").slice(-6).join(" ")} ${h.word} ${h.right.trim().split(" ").slice(0, 6).join(" ")}…` }), () => k);
      rowSel.on("pointerenter.f", () => tick.attr("stroke-width", (d) => (d.h === h ? 4 : 1.6)).style("opacity", (d) => (d.w !== word || d.h === h ? 1 : 0.35))).on("pointerleave.f", () => tick.attr("stroke-width", 1.6).style("opacity", 1));
      if (ms) rowSel.style("opacity", 0).transition().delay(Math.min(i, 20) * 25).duration(ms).style("opacity", 1);
    });
    row.select("rect.bg").style("opacity", (w) => (w === word ? 1 : 0)); tick.style("opacity", (d) => (d.w === word ? 1 : 0.35));
  };
  show(0);
  row.on("click.pick", (_e, w) => { word = w; show(dur(ctx, 250)); ctx.sound.chime(); });
  const sb: Record<string, HTMLButtonElement> = {};
  ([["book", "In book order"], ["left", "Sort by word before"], ["right", "Sort by word after"]] as const).forEach(([k, label]) => { sb[k] = ctx.button(label, () => { sort = k; Object.entries(sb).forEach(([kk, b]) => b.setAttribute("aria-pressed", String(kk === k))); show(dur(ctx, 250)); }, k === sort); });

  ctx.play(Ws.length, (i) => { word = Ws[i]; show(dur(ctx, 200)); ctx.detail({ label: `“${Ws[i]}”`, value: `${D.hits[Ws[i]].length} uses`, note: `first in ${D.hits[Ws[i]][0]?.at ?? "–"}` }); ctx.sound.tick(); }, Ws.map((w) => w));

  ctx.onEnter(() => { tick.attr("y2", 3).transition().duration(dur(ctx, 500)).delay((d) => dur(ctx, d.h.pos * 900 + Ws.indexOf(d.w) * 60)).attr("y2", rowH - 7); ctx.sound.whoosh(); });
};
export default render;
