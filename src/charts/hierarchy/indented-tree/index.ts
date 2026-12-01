import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Node = { name: string; value?: number; children?: Node[] };
// Common names for the orders, so the outline reads in plain words
const COMMON: Record<string, string> = {
  Rodentia: "rodents", Chiroptera: "bats", Eulipotyphla: "shrews, moles, hedgehogs", Primates: "primates", Artiodactyla: "even-toed hoofed mammals and whales", Carnivora: "carnivores",
  Diprotodontia: "kangaroos, koalas, wombats", Didelphimorphia: "opossums", Lagomorpha: "rabbits, hares, pikas", Dasyuromorphia: "quolls, dunnarts", Afrosoricida: "tenrecs, golden moles",
  Cingulata: "armadillos", Peramelemorphia: "bandicoots", Scandentia: "treeshrews", Macroscelidea: "elephant shrews", Perissodactyla: "horses, rhinos, tapirs", Pilosa: "sloths, anteaters",
  Pholidota: "pangolins", Paucituberculata: "shrew opossums", Hyracoidea: "hyraxes", Monotremata: "platypus, echidnas", Sirenia: "manatees, dugong", Proboscidea: "elephants",
  Microbiotheria: "monito del monte", Notoryctemorphia: "marsupial moles", Dermoptera: "colugos", Tubulidentata: "aardvark",
};

const render: ChartRender = (ctx) => {
  const root = d3.hierarchy<Node>(ctx.data as Node).sum((d) => d.value ?? 0).sort((a, b) => b.value! - a.value!);
  const total = root.value!, orders = root.children!;
  const open = new Set<d3.HierarchyNode<Node>>();
  const W = 600, RH = 20, X = 18, BX = 300, BW = 230, svg = ctx.svg(W, 200), g = svg.append("g");
  const x = d3.scaleLinear().domain([0, orders[0].value!]).range([0, BW]);
  const rank = new Map(orders.map((o, i) => [o, i]));
  const ink = (nd: d3.HierarchyNode<Node>) => { const o = nd.depth === 1 ? nd : nd.parent!; const i = rank.get(o)!; return i < 5 ? ctx.ink(i) : ctx.rest; };
  const visible = () => { const out: d3.HierarchyNode<Node>[] = [root]; for (const o of orders) { out.push(o); if (open.has(o)) out.push(...o.children!); } return out; };
  const head = g.append("g");
  head.append("text").attr("x", BX).attr("y", -8).style("font-size", "10px").text("living species");
  const draw = (focusNode?: d3.HierarchyNode<Node>) => {
    const rows = visible(), H = rows.length * RH + 24;
    svg.transition().duration(dur(ctx, 350)).attr("viewBox", `0 -18 ${W} ${H}`);
    const row = g.selectAll<SVGGElement, d3.HierarchyNode<Node>>("g.row").data(rows, (nd) => nd.ancestors().map((a) => a.data.name).join("/"));
    const en = row.enter().append("g").attr("class", "row").attr("transform", () => `translate(0,${focusNode ? (rows.indexOf(focusNode) + 0.5) * RH : 0})`).style("opacity", 0);
    en.append("rect").attr("class", "hit").attr("x", 0).attr("y", 0).attr("width", W).attr("height", RH).style("fill", "transparent");
    en.append("text").attr("class", "caret").attr("x", (nd) => nd.depth * X - 12).attr("y", RH / 2 + 4).style("font-size", "10px").style("fill", "var(--muted)");
    en.append("text").attr("class", "lab").attr("x", (nd) => nd.depth * X).attr("y", RH / 2 + 4).style("font-size", (nd) => (nd.depth === 2 ? "11px" : "12px")).style("font-weight", (nd) => (nd.depth < 2 ? 700 : 400))
      .text((nd) => (nd.depth === 0 ? "All mammals" : nd.data.name));
    en.append("text").attr("x", (nd) => nd.depth * X + (nd.depth === 0 ? 76 : nd.data.name.length * 7.2 + 6)).attr("y", RH / 2 + 4).style("font-size", "10.5px")
      .text((nd) => (nd.depth === 1 && COMMON[nd.data.name] ? COMMON[nd.data.name] : ""))
      .each(function (nd) { const el = this as SVGTextElement, room = BX - 8 - (nd.depth * X + nd.data.name.length * 7.2 + 6); let t = el.textContent || ""; while (t.length > 3 && t.length * 5.6 > room) t = t.slice(0, -2); if (t !== el.textContent) el.textContent = t.replace(/[ ,]+$/, "") + "…"; });
    en.append("rect").attr("class", "bar").attr("x", BX).attr("y", 5).attr("height", RH - 10).attr("rx", 2).style("fill", (nd) => (nd.depth === 0 ? "var(--fg)" : ink(nd))).style("opacity", (nd) => (nd.depth === 2 ? 0.6 : 0.9)).attr("width", 0);
    en.append("text").attr("class", "v").attr("y", RH / 2 + 4).style("font-size", "10.5px");
    const all = en.merge(row);
    all.select("text.caret").text((nd) => (nd.depth === 1 ? (open.has(nd) ? "▾" : "▸") : ""));
    all.transition().duration(dur(ctx, 350)).ease(d3.easeCubicOut).attr("transform", (_nd, i) => `translate(0,${i * RH})`).style("opacity", 1);
    all.select("rect.bar").transition().duration(dur(ctx, 500)).attr("width", (nd) => (nd.depth === 0 ? BW : Math.max(1, x(nd.value!))));
    all.select("text.v").attr("x", (nd) => BX + (nd.depth === 0 ? BW : x(nd.value!)) + 6).text((nd) => `${d3.format(",")(nd.value!)}${nd.depth === 1 ? ` · ${((nd.value! / total) * 100).toFixed(nd.value! / total < 0.01 ? 1 : 0)}%` : ""}`)
      .style("display", (nd) => (nd.depth === 0 ? "none" : null));
    row.exit().transition().duration(dur(ctx, 250)).style("opacity", 0).remove();
    all.style("cursor", (nd) => (nd.depth === 1 ? "pointer" : "default"));
    bind(ctx, all, (nd) => ({ label: nd.depth === 0 ? "All living mammals" : nd.depth === 1 ? `${nd.data.name}${COMMON[nd.data.name] ? ` (${COMMON[nd.data.name]})` : ""}` : `${nd.data.name}, in ${nd.parent!.data.name}`,
      value: `${d3.format(",")(nd.value!)} species`, note: nd.depth === 1 ? `${nd.children!.length} families · ${((nd.value! / total) * 100).toFixed(1)}% of mammals` : nd.depth === 2 ? `${((nd.value! / nd.parent!.value!) * 100).toFixed(0)}% of its order` : `${orders.length} orders` }), (nd) => Math.min(5, rank.get(nd.depth === 1 ? nd : nd.parent ?? nd) ?? 0));
    all.on("click.toggle", (_e, nd) => { if (nd.depth !== 1) return; if (open.has(nd)) { open.delete(nd); ctx.sound.tick(); } else { open.add(nd); ctx.sound.chime(); } draw(nd); });
  };
  // start with bats open: the surprise of the outline
  open.add(orders[1]);
  draw();
  ctx.play(6, (i) => { open.clear(); open.add(orders[i]); draw(orders[i]); const o = orders[i]; ctx.detail({ label: `${o.data.name} (${COMMON[o.data.name]})`, value: `${d3.format(",")(o.value!)} species`, note: `${((o.value! / total) * 100).toFixed(0)}% of mammals; biggest family ${o.children![0].data.name}` }); }, orders.slice(0, 6).map((o) => o.data.name));
  ctx.onEnter(() => {
    g.selectAll<SVGRectElement, d3.HierarchyNode<Node>>("rect.bar").attr("width", 0).transition().delay((_nd, i) => i * 25).duration(dur(ctx, 600)).ease(d3.easeCubicOut).attr("width", (nd) => (nd.depth === 0 ? BW : Math.max(1, x(nd.value!))));
    ctx.sound.whoosh();
  });
};
export default render;
