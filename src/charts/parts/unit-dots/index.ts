import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, dur, num, hint, fillH } from "../../../lib/kit";

// place = each dot's label, mag = its size; every other field can group the dots (hints.views)
type Quake = { place: string; mag: number; [k: string]: unknown };
type Node = Quake & { i: number; r: number; x: number; y: number; vx?: number; vy?: number };
type ViewHint = { name?: string; field: string; cuts?: number[]; labels?: string[]; unit?: string };
type View = { name: string; groups: string[]; of: (q: Quake) => number };
type Ctx = Parameters<ChartRender>[0];
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}(-\d{2})?/.test(v);
const pretty = (k: string) => { const s = k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// One view per hint (or per number, date or category field the rows have, at most four). Each returns the group of a dot.
function views(ctx: Ctx, quakes: Quake[]): View[] {
  const has = (k: string) => quakes.some((q) => q[k] != null && q[k] !== "");
  const flags = hint<Record<string, string>>(ctx, "flags") ?? {};
  const auto = (): ViewHint[] => Object.keys(quakes[0] ?? {}).filter((k) => k !== "place" && !(k in flags) && has(k)).filter((k) => {
    const vs = quakes.map((q) => q[k]).filter((v) => v != null), n = new Set(vs.map(String)).size;
    return vs.every((v) => typeof v === "number") ? n > 2 || k === "mag" : vs.every(isDate) || (n >= 2 && n <= 8 && n < quakes.length); }).map((field) => ({ field })).slice(0, 4);
  const h = hint<ViewHint[]>(ctx, "views"), list = (Array.isArray(h) ? h.filter((v) => v && has(v.field)) : []);
  return (list.length ? list : auto()).map((v) => {
    const key = v.field, f = num(ctx, key), name = v.name ?? pretty(key), vals = quakes.map((q) => q[key]).filter((x) => x != null && x !== "");
    // numbers: the hint's cuts while the field keeps the hint's unit, else the data's thirds
    if (vals.every((x) => typeof x === "number")) {
      const vs = (vals as number[]).slice().sort(d3.ascending), own = v.cuts?.length && (v.unit == null || !f.unit || v.unit === f.unit); // a field the meta doesn't describe has no unit to clash with
      const c = own ? v.cuts!.slice().sort(d3.ascending) : [d3.quantileSorted(vs, 1 / 3) ?? 0, d3.quantileSorted(vs, 2 / 3) ?? 0];
      const groups = own && v.labels?.length === c.length + 1 ? v.labels : [`under ${f(c[0])}`, ...c.slice(1).map((x, i) => `${f.short(c[i])} to ${f(x)}`), `${f(c[c.length - 1])} and up`];
      return { name, groups, of: (q: Quake) => d3.bisectRight(c, +(q[key] as number)) };
    }
    // dates: quarters when the rows span one calendar year, else years (up to six), else three equal spans of time
    if (vals.every(isDate)) {
      const t = (q: Quake) => new Date(String(q[key])), ys = [...new Set(vals.map((x) => String(x).slice(0, 4)))].sort();
      if (ys.length === 1) return { name, groups: v.labels ?? [0, 3, 6, 9].map((m) => `${MON[m]} to ${MON[m + 2]}`), of: (q: Quake) => Math.floor(t(q).getUTCMonth() / 3) };
      if (ys.length <= 6) return { name, groups: ys, of: (q: Quake) => ys.indexOf(String(q[key]).slice(0, 4)) };
      const [t0, t1] = d3.extent(quakes, (q) => +t(q)) as [number, number], w = (t1 - t0) / 3 || 1, yf = d3.utcFormat("%b %Y");
      return { name, groups: [0, 1, 2].map((i) => `${yf(new Date(t0 + i * w))} on`), of: (q: Quake) => Math.min(2, Math.floor((+t(q) - t0) / w)) };
    }
    // categories: by count, the six biggest, then "other" in the resting colour
    const cats = d3.groupSort(quakes.filter((q) => q[key] != null), (g) => -g.length, (q) => String(q[key])), keep = cats.slice(0, 6);
    return { name, groups: cats.length > 6 ? [...keep, "other"] : keep, of: (q: Quake) => { const i = keep.indexOf(String(q[key])); return i < 0 ? keep.length : i; } };
  });
}

const render: ChartRender = (ctx) => {
  const quakes = ctx.data as Quake[], fm = num(ctx, "mag"), VIEWS = views(ctx, quakes);
  if (!VIEWS.length) VIEWS.push({ name: "All", groups: [hint<string>(ctx, "all") ?? "all"], of: () => 0 });
  const t = hint<string>(ctx, "trim"), trim = t ? new RegExp(t, "g") : null, tidy = (s: string) => (trim ? String(s).replace(trim, "") : String(s));
  const ink = (k: number) => (k < 6 ? ctx.ink(k) : ctx.rest);
  // dot size grows with the value across the data's range (4.5 to 9.3 px for magnitudes 6 to 7.5 in the example)
  // phones (docs/mobile.md): a 340-wide, taller drawing so the groups have room side by side
  const narrow = ctx.width < 520, W = narrow ? 340 : 600, H = narrow ? fillH(ctx, 340, 440, 620) : 360, cy = narrow ? 90 + (H - 90) / 2 : 200, g = ctx.svg(W, H);
  // many dots (a thousand satellites): shrink them all so their area fits the space under the counts, about half of it packed
  const [m0, m1] = d3.extent(quakes, (q) => +q.mag) as [number, number], r0 = (m: number) => 4.5 + ((m - m0) / (m1 - m0 || 1)) * 4.8;
  const space = (W - (narrow ? 16 : 80)) * (H - 100) * 0.42, need = d3.sum(quakes, (q) => Math.PI * (r0(+q.mag) + 1.2) ** 2) || 1;
  const k = Math.min(1, Math.sqrt(space / need)), rOf = (m: number) => Math.max(1.2, r0(m) * k);
  const nodes: Node[] = quakes.map((q, i) => ({ ...q, i, r: rOf(q.mag), x: W / 2 + Math.cos(i) * 60, y: cy + Math.sin(i * 1.7) * 60 }));
  let view = 0;
  const cx = (k: number, n: number) => (narrow ? 8 : 40) + ((W - (narrow ? 16 : 80)) * (k + 0.5)) / n;
  const sim = d3.forceSimulation<Node>(nodes).force("x", d3.forceX<Node>((n) => cx(VIEWS[view].of(n), VIEWS[view].groups.length)).strength(0.09))
    .force("y", d3.forceY<Node>(cy).strength(0.08)).force("c", d3.forceCollide<Node>((n) => n.r + Math.max(0.4, 1.2 * k)).iterations(2)).alphaDecay(0.03).stop();
  for (let k = 0; k < 260; k++) sim.tick();

  const head = g.append("g");
  const dot = g.append("g").selectAll("circle").data(nodes).join("circle").attr("cx", (n) => n.x).attr("cy", (n) => n.y).attr("r", (n) => n.r)
    .style("fill", (n) => ink(VIEWS[view].of(n))); // flat, no border (Neha, 15 Dec)
  const strong = nodes.reduce((a, b) => (b.mag > a.mag ? b : a));
  const ring = g.append("circle").attr("r", strong.r + 5).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 1.2).attr("stroke-dasharray", "2 3");
  const ringLab = g.append("text").attr("class", "lab").attr("text-anchor", "middle").style("font-size", "11px").text(`${hint<string>(ctx, "ring") ?? "Largest"}: ${fm.short(strong.mag)}, ${tidy(strong.place)}`);
  const placeRing = () => { ring.attr("cx", strong.x).attr("cy", strong.y);
    // keep the note inside the drawing: clamp by its own width, and put it above the dot when there is no room below
    const hw = ((ringLab.node() as SVGTextElement).getComputedTextLength?.() || 200) / 2 + 4, below = strong.y + strong.r + 20;
    ringLab.attr("x", Math.max(hw, Math.min(W - hw, strong.x))).attr("y", below <= H - 4 ? below : strong.y - strong.r - 10); };
  placeRing();

  const heads = () => {
    const v = VIEWS[view], counts = v.groups.map((_s, k) => nodes.filter((n) => v.of(n) === k).length);
    const h = head.selectAll<SVGGElement, string>("g").data(v.groups, (s) => s).join((en) => { const e = en.append("g"); e.append("text").attr("class", "big").attr("y", 0).style("font-size", "28px"); e.append("text").attr("class", "lab").attr("y", 24); return e; });
    h.attr("transform", (_s, k) => `translate(${cx(k, v.groups.length)},48)`).attr("text-anchor", "middle");
    h.select("text.big").text((_s, k) => counts[k]);
    const room = Math.max(8, Math.floor((W - (narrow ? 16 : 80)) / v.groups.length / 6.2)); // four or more groups: names clipped to their column
    h.select("text.lab").text((s) => (v.groups.length > 3 ? clip(s, room) : s));
    if (!ctx.reduced) h.style("opacity", 0).transition().duration(400).style("opacity", 1);
  };
  heads();

  // tooltip: the value, then the row's other fields (a word after a number from hints.after, a flag's words from hints.flags)
  const after = hint<Record<string, string>>(ctx, "after") ?? {}, flags = hint<Record<string, string>>(ctx, "flags") ?? {};
  const extra = (n: Node) => Object.keys(n).filter((k) => !["place", "mag", "i", "r", "x", "y", "vx", "vy", "index"].includes(k) && n[k] != null && n[k] !== "").map((k) => {
    const v = n[k]; if (k in flags) return v ? flags[k] : ""; if (typeof v === "number") return `${num(ctx, k)(v)}${after[k] ? " " + after[k] : ""}`; return String(v); }).filter(Boolean);
  const info = (n: Node) => ({ label: n.place, value: fm.unit === "magnitude" ? `Magnitude ${fm.short(n.mag)}` : fm(n.mag), note: extra(n).join(" · ") || undefined });
  bind(ctx, dot, info, (n) => VIEWS[view].of(n));
  sim.on("tick", () => { dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y); placeRing(); });

  const regroup = (k: number) => {
    view = k; (sim.force("x") as d3.ForceX<Node>).x((n) => cx(VIEWS[view].of(n), VIEWS[view].groups.length)); // forceX caches targets, so set them again
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === k)));
    dot.transition().duration(dur(ctx, 400)).style("fill", (n) => ink(VIEWS[view].of(n)));
    heads();
    if (ctx.reduced) { sim.stop(); for (let t = 0; t < 260; t++) sim.tick(); dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y); placeRing(); }
    else { ctx.sound.whoosh(); sim.alpha(0.9).restart(); }
  };
  const buttons = VIEWS.map((v, k) => ctx.button(v.name, () => regroup(k), k === 0));
  ctx.play(VIEWS.length, (k) => regroup(k), VIEWS.map((v) => v.name));

  ctx.onEnter(() => {
    // dots burst out of one cluster and settle into their groups
    nodes.forEach((n) => { n.y = 80 + Math.random() * 40; n.x = W / 2 + (Math.random() - 0.5) * 80; });
    dot.attr("cx", (n) => n.x).attr("cy", (n) => n.y);
    sim.alpha(1).restart();
    let first = true; sim.on("end.sound", () => { if (first) { ctx.sound.chime(); first = false; } });
  });
  return () => sim.stop();
};
export default render;
