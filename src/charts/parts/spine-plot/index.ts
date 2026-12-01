import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur } from "../../../lib/kit";

type Row = { class: string; sex: string; survived: number; died: number };
const CLASSES = ["1st", "2nd", "3rd", "Crew"];
const NICE: Record<string, string> = { "1st": "First class", "2nd": "Second class", "3rd": "Third class", Crew: "Crew" };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[];
  const W = 600, L = 40, R = W - 8, top = 34, ph = 250, gap = 6, H = top + ph + 64, g = ctx.svg(W, H);
  let who: "All" | "Female" | "Male" = "All";
  const y = d3.scaleLinear().domain([0, 1]).range([top + ph, top]);
  type Col = { cls: string; i: number; surv: number; died: number; n: number; x0: number; x1: number };
  const layout = (): Col[] => {
    const cols = CLASSES.map((cls, i) => { const rs = d.filter((r) => r.class === cls && (who === "All" || r.sex === who)); const surv = d3.sum(rs, (r) => r.survived), died = d3.sum(rs, (r) => r.died); return { cls, i, surv, died, n: surv + died, x0: 0, x1: 0 }; });
    const N = d3.sum(cols, (c) => c.n), span = R - L - gap * (cols.length - 1); let a = L;
    cols.forEach((c) => { c.x0 = a; c.x1 = a + (c.n / N) * span; a = c.x1 + gap; });
    return cols;
  };
  let cols = layout();
  // y axis: survival share
  g.append("g").selectAll("text").data([0, 0.25, 0.5, 0.75, 1]).join("text").attr("class", "v").attr("x", L - 6).attr("y", (t) => y(t) + 4).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").text((t) => `${t * 100}%`);
  const key = g.append("g").attr("transform", `translate(${L},14)`);
  [["Survived", ctx.ink(0)], ["Died", ctx.rest]].forEach(([t, c], i) => { const k = key.append("g").attr("transform", `translate(${i * 100},0)`); k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", c); k.append("text").attr("class", "lab").attr("x", 15).text(t); });
  const totalLab = key.append("text").attr("class", "lab").attr("x", R - L).attr("text-anchor", "end").style("fill", "var(--muted)");

  const col = g.append("g").selectAll("g").data(cols).join("g");
  const surv = col.append("rect").attr("rx", 3).style("fill", ctx.ink(0));
  const died = col.append("rect").attr("rx", 3).style("fill", ctx.rest);
  const pct = col.append("text").attr("class", "big").attr("text-anchor", "middle").style("font-size", "20px").style("pointer-events", "none").style("fill", onInk(ctx, 0));
  const name = col.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", top + ph + 20).style("font-weight", 600);
  const cnt = col.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", top + ph + 36).style("font-size", "10px").style("fill", "var(--muted)");
  const rate = (c: Col) => (c.n ? c.surv / c.n : 0);

  const draw = (ms: number) => {
    cols = layout(); col.data(cols);
    const T = (s: any) => (ms ? s.transition().duration(ms).ease(d3.easeCubicInOut) : s);
    T(surv.data(cols)).attr("x", (c: Col) => c.x0).attr("width", (c: Col) => Math.max(0, c.x1 - c.x0)).attr("y", (c: Col) => y(rate(c))).attr("height", (c: Col) => y(0) - y(rate(c)));
    T(died.data(cols)).attr("x", (c: Col) => c.x0).attr("width", (c: Col) => Math.max(0, c.x1 - c.x0)).attr("y", top).attr("height", (c: Col) => Math.max(0, y(rate(c)) - top - 2));
    T(pct.data(cols)).attr("x", (c: Col) => (c.x0 + c.x1) / 2).attr("y", (c: Col) => Math.min(top + ph - 10, y(rate(c)) + 26));
    pct.text((c) => (c.x1 - c.x0 > 44 && rate(c) > 0.09 ? `${Math.round(rate(c) * 100)}%` : ""));
    T(name.data(cols)).attr("x", (c: Col) => Math.min(R - 30, (c.x0 + c.x1) / 2));
    name.text((c) => (c.x1 - c.x0 > 90 ? NICE[c.cls] : c.cls));
    T(cnt.data(cols)).attr("x", (c: Col) => Math.min(R - 30, (c.x0 + c.x1) / 2));
    cnt.text((c) => `${c.n} aboard`);
    const N = d3.sum(cols, (c) => c.n), S = d3.sum(cols, (c) => c.surv);
    totalLab.text(`${who === "All" ? "Everyone" : who === "Female" ? "Women and girls" : "Men and boys"}: ${S} of ${N} survived (${Math.round((S / N) * 100)}%)`);
  };
  draw(0);

  const info = (c: Col) => ({ label: `${NICE[c.cls]}${who === "All" ? "" : who === "Female" ? ", women and girls" : ", men and boys"}`, value: `${c.surv} of ${c.n} survived`, note: `${Math.round(rate(c) * 100)}% survived · ${c.died} died` });
  bind(ctx, col, info, (c) => c.i);
  const btn: HTMLButtonElement[] = [];
  const set = (w: typeof who) => { who = w; btn.forEach((b, i) => b.setAttribute("aria-pressed", String(["All", "Female", "Male"][i] === w))); draw(dur(ctx, 800)); };
  btn.push(ctx.button("Everyone", () => set("All"), true), ctx.button("Women and girls", () => set("Female"), false), ctx.button("Men and boys", () => set("Male"), false));
  ctx.play(cols.length, (i) => { col.style("opacity", (_c, j) => (j === i ? 1 : 0.3)); ctx.detail(info(cols[i])); }, CLASSES.map((c) => NICE[c]));

  ctx.onEnter(() => {
    // the survivors rise from the waterline, class by class
    surv.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 900)).delay((_c, i) => i * 220).ease(d3.easeCubicOut).attr("y", (c) => y(rate(c))).attr("height", (c) => y(0) - y(rate(c))).on("start", () => ctx.sound.tick());
    pct.style("opacity", 0).transition().delay((_c, i) => dur(ctx, i * 220 + 800)).duration(dur(ctx, 250)).style("opacity", 1);
  });
};
export default render;
