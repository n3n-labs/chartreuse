import * as d3 from "d3";
import type { ChartRender, Ctx } from "../../../lib/types";
import { bind, dur, num, hint, fillH } from "../../../lib/kit";

type Row = { class: string; sex?: string; survived: number; died: number };
const onInk = (ctx: Ctx, i: number) => { const t = ctx.tokens, fgDark = d3.lab(t.fg).l < d3.lab(t.paper).l; const dark = fgDark ? "var(--fg)" : "var(--paper)", light = fgDark ? "var(--paper)" : "var(--fg)"; return d3.lab(t[`ink${i}`] || t.fg).l > 60 ? dark : light; };

const render: ChartRender = (ctx) => {
  const d = ctx.data as Row[], f = num(ctx, "survived");
  // columns and filters come from the data, in its order; long names for them from the meta's hints
  const CLASSES = [...new Set(d.map((r) => r.class))], SEXES = [...new Set(d.map((r) => r.sex).filter((s): s is string => s != null && s !== ""))];
  const gn = hint<Record<string, string>>(ctx, "groupNames") || {}, sn = hint<Record<string, string>>(ctx, "sexNames") || {};
  const NICE = (c: string) => gn[c] ?? c, SEX = (s: string) => sn[s] ?? s;
  // the two outcomes (survived / died in the example) and the whole ("Everyone") from meta.hints, as they read mid-sentence;
  // the key capitalises them
  const hs = (ctx.meta.hints ?? {}) as Record<string, any>, ov = typeof hs.outcomes === "string" ? hs.outcomes.split(/\s*;\s*/) : Array.isArray(hs.outcomes) ? hs.outcomes : [];
  const O = [String(ov[0] ?? "A"), String(ov[1] ?? "B")], cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), ALL = String(hs.everyone ?? "All");
  // phones (docs/mobile.md): a 340-wide drawing, the total on its own line, counts without their word, a taller plot when there is height
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, L = narrow ? 36 : 40, R = W - 8, top = narrow ? 52 : 34, gap = narrow ? 4 : 6;
  const ph = narrow ? fillH(ctx, W, 250 + top + 64, 560) - top - 64 : 250, H = top + ph + 64, g = ctx.svg(W, H);
  let who = "All";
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
  [[cap(O[0]), ctx.ink(0)], [cap(O[1]), ctx.rest]].forEach(([t, c], i) => { const k = key.append("g").attr("transform", `translate(${i ? Math.max(100, O[0].length * 8 + 34) : 0},0)`); k.append("rect").attr("width", 10).attr("height", 10).attr("rx", 3).attr("y", -9).style("fill", c); k.append("text").attr("class", "lab").attr("x", 15).text(t); });
  const totalLab = key.append("text").attr("class", "lab").attr("x", narrow ? 0 : R - L).attr("y", narrow ? 20 : 0).attr("text-anchor", narrow ? "start" : "end").style("fill", "var(--muted)");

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
    pct.text((c) => (c.x1 - c.x0 > (narrow ? 36 : 44) && rate(c) > 0.09 ? `${Math.round(rate(c) * 100)}%` : "")).style("font-size", narrow ? "16px" : "20px");
    T(name.data(cols)).attr("x", (c: Col) => Math.min(R - 30, (c.x0 + c.x1) / 2));
    name.text((c) => (c.x1 - c.x0 > 90 ? NICE(c.cls) : c.cls));
    T(cnt.data(cols)).attr("x", (c: Col) => Math.min(R - 30, (c.x0 + c.x1) / 2));
    cnt.text((c) => (narrow ? f.short(c.n) : f(c.n)));
    const N = d3.sum(cols, (c) => c.n), S = d3.sum(cols, (c) => c.surv);
    totalLab.text(`${who === "All" ? ALL : SEX(who)}: ${f.short(S)} of ${f.short(N)} ${O[0]} (${Math.round((S / (N || 1)) * 100)}%)`);
  };
  draw(0);

  const info = (c: Col) => ({ label: `${NICE(c.cls)}${who === "All" ? "" : `, ${SEX(who).toLowerCase()}`}`, value: `${f.short(c.surv)} of ${f(c.n)} ${O[0]}`, note: `${Math.round(rate(c) * 100)}% ${O[0]} · ${f.short(c.died)} ${O[1]}` });
  bind(ctx, col, info, (c) => c.i);
  const btn: HTMLButtonElement[] = [];
  const WHO = ["All", ...SEXES];
  const set = (w: string) => { who = w; btn.forEach((b, i) => b.setAttribute("aria-pressed", String(WHO[i] === w))); draw(dur(ctx, 800)); };
  // a filter button per group of the second field (sex in the example), when the data has two or more
  if (SEXES.length > 1) WHO.forEach((w, i) => btn.push(ctx.button(w === "All" ? ALL : SEX(w), () => set(w), i === 0)));

  ctx.onEnter(() => {
    // the first outcome's share rises from the waterline, column by column
    surv.attr("y", y(0)).attr("height", 0).transition().duration(dur(ctx, 900)).delay((_c, i) => i * 220).ease(d3.easeCubicOut).attr("y", (c) => y(rate(c))).attr("height", (c) => y(0) - y(rate(c))).on("start", () => ctx.sound.tick());
    pct.style("opacity", 0).transition().delay((_c, i) => dur(ctx, i * 220 + 800)).duration(dur(ctx, 250)).style("opacity", 1);
  });
};
export default render;
