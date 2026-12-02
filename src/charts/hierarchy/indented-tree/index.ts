import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, hint } from "../../../lib/kit";

type Node = { name: string; value?: number; children?: Node[] };

const render: ChartRender = (ctx) => {
  const root = d3.hierarchy<Node>(ctx.data as Node).sum((d) => d.value ?? 0).sort((a, b) => b.value! - a.value!);
  const total = root.value!, orders = root.children!, f = num(ctx, "value");
  // plain names for the top level, from the hint "common" ("Name=plain words; …"); level nouns from "levels" ("orders; families")
  const COMMON: Record<string, string> = Object.fromEntries(String(hint<string>(ctx, "common") ?? "").split(";").map((x) => x.split("=").map((y) => y.trim())).filter((x) => x.length === 2 && x[0]));
  const [lv1, lv2] = String(hint<string>(ctx, "levels") ?? "groups; subgroups").split(";").map((x) => x.trim()), rootName = root.data.name || "All";
  const share = (v: number, of: number) => `${((v / of) * 100).toFixed(v / of < 0.01 ? 1 : 0)}%`;
  const valText = (nd: d3.HierarchyNode<Node>) => `${f.short(nd.value!)}${nd.depth === 1 ? ` · ${share(nd.value!, total)}` : ""}`;
  const open = new Set<d3.HierarchyNode<Node>>();
  // phones (docs/mobile.md): a 340-wide outline, taller rows to tap, bars from the middle, plain names left to the tooltip
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, RH = narrow ? 23 : 20, X = narrow ? 14 : 18, BX = narrow ? 150 : 300, BW = Math.min(230, W - BX - 10 - 6.4 * d3.max(root.descendants().slice(1), (nd) => valText(nd).length)!), svg = ctx.svg(W, 200), g = svg.append("g");
  const x = d3.scaleLinear().domain([0, orders[0].value!]).range([0, BW]);
  const rank = new Map(orders.map((o, i) => [o, i]));
  const ink = (nd: d3.HierarchyNode<Node>) => { const o = nd.depth === 1 ? nd : nd.parent!; const i = rank.get(o)!; return i < 5 ? ctx.ink(i) : ctx.rest; };
  // phones: one level at a time: the list of top-level rows, or one opened row with its 20 biggest children (tap it again to go back)
  const visible = () => { const out: d3.HierarchyNode<Node>[] = [root];
    if (narrow) { const fit = ctx.height ? Math.max(8, Math.floor(((ctx.height * W) / ctx.width - 40) / RH) - 1) : 28, o = orders.find((q) => open.has(q));
      if (o) return [root, o, ...(o.children ?? []).slice(0, Math.min(20, fit - 2))]; return [root, ...orders.slice(0, fit - 1)]; }
    for (const o of orders) { out.push(o); if (open.has(o)) out.push(...(o.children ?? [])); } return out; };
  const head = g.append("g");
  head.append("text").attr("x", BX).attr("y", -8).style("font-size", "10px").text(hint<string>(ctx, "barsShow") ?? f.word ?? "");
  const draw = (focusNode?: d3.HierarchyNode<Node>) => {
    const rows = visible(), H = rows.length * RH + 24;
    svg.transition().duration(dur(ctx, 350)).attr("viewBox", `0 -18 ${W} ${H}`);
    const row = g.selectAll<SVGGElement, d3.HierarchyNode<Node>>("g.row").data(rows, (nd) => nd.ancestors().map((a) => a.data.name).join("/"));
    const en = row.enter().append("g").attr("class", "row").attr("transform", () => `translate(0,${focusNode ? (rows.indexOf(focusNode) + 0.5) * RH : 0})`).style("opacity", 0);
    en.append("rect").attr("class", "hit").attr("x", 0).attr("y", 0).attr("width", W).attr("height", RH).style("fill", "transparent");
    en.append("text").attr("class", "caret").attr("x", (nd) => nd.depth * X - 12).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)");
    en.append("text").attr("class", "lab").attr("x", (nd) => nd.depth * X).attr("y", RH / 2 + 4).style("font-size", (nd) => (nd.depth === 2 ? "11px" : "12px")).style("font-weight", (nd) => (nd.depth < 2 ? 700 : 400))
      .text((nd) => (nd.depth === 0 ? `All ${rootName.toLowerCase()}` : nd.data.name));
    en.append("text").attr("x", (nd) => nd.depth * X + (nd.depth === 0 ? 76 : nd.data.name.length * 7.2 + 6)).attr("y", RH / 2 + 4).style("font-size", "10.5px")
      .text((nd) => (nd.depth === 1 && COMMON[nd.data.name] && !narrow ? COMMON[nd.data.name] : ""))
      .each(function (nd) { const el = this as SVGTextElement, room = BX - 8 - (nd.depth * X + nd.data.name.length * 7.2 + 6); let t = el.textContent || ""; while (t.length > 3 && t.length * 5.6 > room) t = t.slice(0, -2); if (t !== el.textContent) el.textContent = t.replace(/[ ,]+$/, "") + "…"; });
    en.append("rect").attr("class", "bar").attr("x", BX).attr("y", 5).attr("height", RH - 10).attr("rx", 2).style("fill", (nd) => (nd.depth === 0 ? "var(--fg)" : ink(nd))).style("opacity", (nd) => (nd.depth === 2 ? 0.6 : 0.9)).attr("width", 0);
    en.append("text").attr("class", "v").attr("y", RH / 2 + 4).style("font-size", "10.5px");
    const all = en.merge(row);
    all.select("text.caret").text((nd) => (nd.depth === 1 ? (open.has(nd) ? "▾" : "▸") : ""));
    all.transition().duration(dur(ctx, 350)).ease(d3.easeCubicOut).attr("transform", (_nd, i) => `translate(0,${i * RH})`).style("opacity", 1);
    all.select("rect.bar").transition().duration(dur(ctx, 500)).attr("width", (nd) => (nd.depth === 0 ? BW : Math.max(1, x(nd.value!))));
    all.select("text.v").attr("x", (nd) => BX + (nd.depth === 0 ? BW : x(nd.value!)) + 6).text(valText)
      .style("display", (nd) => (nd.depth === 0 ? "none" : null));
    row.exit().transition().duration(dur(ctx, 250)).style("opacity", 0).remove();
    all.style("cursor", (nd) => (nd.depth === 1 ? "pointer" : "default"));
    bind(ctx, all, (nd) => ({ label: nd.depth === 0 ? `All ${rootName.toLowerCase()}` : nd.depth === 1 ? `${nd.data.name}${COMMON[nd.data.name] ? ` (${COMMON[nd.data.name]})` : ""}` : `${nd.data.name}, in ${nd.parent!.data.name}`,
      value: f(nd.value!), note: nd.depth === 1 ? `${nd.children?.length ?? 0} ${lv2} · ${share(nd.value!, total)} of the total` : nd.depth === 2 ? `${share(nd.value!, nd.parent!.value!)} of its ${lv1.replace(/s$/, "")}` : `${orders.length} ${lv1}` }), (nd) => Math.min(5, rank.get(nd.depth === 1 ? nd : nd.parent ?? nd) ?? 0));
    all.on("click.toggle", (_e, nd) => { if (nd.depth !== 1) return; if (open.has(nd)) { open.delete(nd); ctx.sound.tick(); } else { open.add(nd); ctx.sound.chime(); } draw(nd); });
  };
  // start with the row the hint "open" names (bats: the surprise of the outline), else the first
  if (!narrow) open.add(orders[hint<number>(ctx, "open") ?? 0] ?? orders[0]);
  draw();
  ctx.play(Math.min(6, orders.length), (i) => { open.clear(); open.add(orders[i]); draw(orders[i]); const o = orders[i]; ctx.detail({ label: COMMON[o.data.name] ? `${o.data.name} (${COMMON[o.data.name]})` : o.data.name, value: f(o.value!), note: `${share(o.value!, total)} of the total${o.children?.length ? `; biggest of its ${lv2}: ${o.children[0].data.name}` : ""}` }); }, orders.slice(0, 6).map((o) => o.data.name));
  ctx.onEnter(() => {
    g.selectAll<SVGRectElement, d3.HierarchyNode<Node>>("rect.bar").attr("width", 0).transition().delay((_nd, i) => i * 25).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("width", (nd) => (nd.depth === 0 ? BW : Math.max(1, x(nd.value!))));
    ctx.sound.whoosh();
  });
};
export default render;
