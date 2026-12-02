import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = { code: string; country: string; gold: number; silver: number; bronze: number };
const KINDS = ["gold", "silver", "bronze"] as const;

const render: ChartRender = (ctx) => {
  const d = (ctx.data as Row[]).map((r) => ({ ...r, total: r.gold + r.silver + r.bronze }));
  const f = num(ctx, "gold");
  let order = d.slice(), view: "chart" | "table" = "chart", by: "gold" | "total" = "gold";
  const sorters = { gold: (a: any, b: any) => b.gold - a.gold || b.silver - a.silver || b.bronze - a.bronze, total: (a: any, b: any) => b.total - a.total || b.gold - a.gold };
  // chart
  // phones (docs/mobile.md): each team above its bar so bars get the full width; rows fill the height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, T = 30, RH = narrow ? fillRow(ctx, W, d.length, T + 10, 38, 70) : 24, H = T + d.length * RH + 10, L = narrow ? 2 : 120, g = ctx.svg(W, H);
  const NH = narrow ? 17 : 0, bY = narrow ? NH + 1 : 4, bh = narrow ? RH - NH - 6 : RH - 8, vy = narrow ? bY + bh / 2 + 4 : RH / 2 + 4;
  const svgEl = g.node()!; svgEl.style.transition = "opacity .3s, transform .3s";
  const x = d3.scaleLinear().domain([0, d3.max(d, (r) => r.total)! * 1.08]).range([L, W - (narrow ? 34 : 40)]);
  KINDS.forEach((k, i) => { const lg = g.append("g").attr("transform", `translate(${(narrow ? 8 : L) + i * 90},12)`); lg.append("circle").attr("r", 6).attr("cx", 6).attr("cy", -4).style("fill", ctx.ink(i)); lg.append("text").attr("class", "lab").attr("x", 16).style("font-size", "12px").text(k[0].toUpperCase() + k.slice(1)); });
  const row = g.selectAll("g.row").data(d, (r: any) => r.code).join("g").attr("class", "row");
  if (narrow) row.append("rect").attr("width", W).attr("height", RH).style("fill", "transparent");
  row.append("text").attr("class", "lab").attr("x", narrow ? L : L - 8).attr("y", narrow ? 13 : RH / 2 + 4).attr("text-anchor", narrow ? "start" : "end").style("font-size", "12px").text((r) => r.country);
  const seg = row.selectAll("rect").data((r) => { let a = 0; return KINDS.map((k, i) => { const s = { r, k, i, x0: a, v: r[k] }; a += r[k]; return s; }); }).join("rect")
    .attr("x", (s) => x(s.x0)).attr("width", (s) => Math.max(0, x(s.x0 + s.v) - x(s.x0) - 1)).attr("y", bY).attr("height", bh).attr("rx", 3).style("fill", (s) => ctx.ink(s.i));
  // phones: the whole row is the tap target (thin medal segments are too small for a finger)
  if (narrow) bind(ctx, row, (r) => ({ label: r.country, value: `${f.short(r.gold)} gold · ${f.short(r.silver)} silver · ${f.short(r.bronze)} bronze`, note: `${f(r.total)} in all` }), (r) => d.indexOf(r) % 8);
  else bind(ctx, seg, (s) => ({ label: `${s.r.country}: ${s.k}`, value: `${f.short(s.v)} ${s.k}`, note: `${f(s.r.total)} in all` }), (s) => s.i * 2);
  row.append("text").attr("class", "v").attr("x", (r) => x(r.total) + 6).attr("y", vy).style("font-size", "11px").text((r) => f.short(r.total));
  const place = (t: number) => row.transition().duration(t).ease(d3.easeCubicInOut).attr("transform", (r) => `translate(0,${T + order.indexOf(r) * RH})`);
  place(0);
  // table
  const tb = document.createElement("div"); tb.style.cssText = "display:none;overflow-x:auto;transition:opacity .3s";
  const table = document.createElement("table"); table.style.cssText = "width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums";
  table.innerHTML = `<caption style="text-align:left;color:var(--muted);font-size:12px;padding-bottom:6px">Top ${d.length}${f.word ? `, ${f.word}` : ""}</caption><thead><tr>${["#", "Team", "Gold", "Silver", "Bronze", "Total"].map((h, i) => `<th scope="col" style="text-align:${i > 1 ? "right" : "left"};padding:6px 8px;border-bottom:1.5px solid var(--line);font-weight:600;color:var(--fg-2)">${i >= 2 && i <= 4 ? `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${ctx.ink(i - 2)};margin-right:5px"></span>` : ""}${h}</th>`).join("")}</tr></thead><tbody></tbody>`;
  tb.appendChild(table); ctx.el.appendChild(tb);
  const body = table.querySelector("tbody")!;
  const fill = () => { body.innerHTML = ""; order.forEach((r, i) => { const tr = document.createElement("tr"); tr.style.cssText = "border-bottom:1px solid var(--grid);cursor:pointer";
    tr.innerHTML = `<td style="padding:5px 8px;color:var(--muted)">${i + 1}</td><th scope="row" style="text-align:left;padding:5px 8px;font-weight:500">${r.country}</th>${[r.gold, r.silver, r.bronze].map((v) => `<td style="text-align:right;padding:5px 8px;font-family:var(--f-mono)">${f.short(v)}</td>`).join("")}<td style="text-align:right;padding:5px 8px;font-family:var(--f-mono);font-weight:700">${f.short(r.total)}</td>`;
    const show = () => { ctx.detail({ label: r.country, value: `${f.short(r.gold)} gold · ${f.short(r.silver)} silver · ${f.short(r.bronze)} bronze`, note: `${f(r.total)} in all` }); ctx.sound.pop(i % 8); };
    tr.addEventListener("pointerenter", () => { tr.style.background = "var(--hl)"; show(); }); tr.addEventListener("pointerleave", () => (tr.style.background = "")); tr.addEventListener("click", show);
    body.appendChild(tr); }); };
  fill();
  const swap = (to: "chart" | "table") => { if (to === view) return; view = to; bC.setAttribute("aria-pressed", String(to === "chart")); bT.setAttribute("aria-pressed", String(to === "table"));
    const show = to === "chart" ? svgEl : tb, hide = to === "chart" ? tb : svgEl;
    hide.style.display = "none"; show.style.display = to === "chart" ? "" : "block"; show.style.opacity = "0"; show.style.transform = "translateY(6px)";
    requestAnimationFrame(() => { show.style.opacity = "1"; show.style.transform = "none"; }); };
  const bC = ctx.button("Chart", () => swap("chart"), true), bT = ctx.button("Table", () => swap("table"), false);
  const sb = ctx.button("Sort by total", (b) => { by = by === "gold" ? "total" : "gold"; b.textContent = by === "gold" ? "Sort by total" : "Sort by golds"; order = d.slice().sort(sorters[by]); place(dur(ctx, 700)); fill(); ctx.sound.whoosh();
    const top = order[0]; ctx.detail({ label: by === "gold" ? "Most gold" : "Highest total", value: top.country, note: by === "gold" ? `${f.short(top.gold)} gold` : f(top.total) }); });
  sb.style.marginLeft = "auto";
  ctx.onEnter(() => seg.attr("width", 0).attr("x", x(0)).transition().duration(dur(ctx, 700)).delay((s) => d.indexOf(s.r) * 40 + s.i * 120).ease(d3.easeCubicOut)
    .attr("x", (s) => x(s.x0)).attr("width", (s) => Math.max(0, x(s.x0 + s.v) - x(s.x0) - 1)));
};
export default render;
