import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, clip, domainFor, dur, num, hint, fillRow } from "../../../lib/kit";
import { fieldOf } from "../../../lib/fmt";

// place = each row's label, mag = the ranked value; any other field can be a column (hints.columns: [{ field, head }])
type Row = { place: string; mag: number; [k: string]: unknown };
type Ctx = Parameters<ChartRender>[0];
type Col = { field: string; head: string; x: number; text: (r: Row) => string };
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}(-\d{2})?/.test(v);

// labels tidied by hints: trim (a pattern to cut, "2025 … Earthquake" → "…") and short ({ long name: short name })
const tidier = (ctx: Ctx) => { const t = hint<string>(ctx, "trim"), sh = hint<Record<string, string>>(ctx, "short") ?? {}, re = t ? new RegExp(t, "gi") : null;
  return (s: string) => Object.entries(sh).reduce((a, [k, v]) => a.replace(k, v), re ? String(s).replace(re, "").trim() : String(s)); };
// the columns: hints.columns ([{ field, head }] or { field: head }), those the rows have, at most 3 (2 on phones)
function columns(ctx: Ctx, d: Row[], narrow: boolean, bar: number): Col[] {
  const h = hint<unknown>(ctx, "columns"), list = (Array.isArray(h) ? h : h && typeof h === "object" ? Object.entries(h).map(([field, head]) => ({ field, head })) : []) as { field: string; head?: string }[];
  const use = list.filter((c) => c && d.some((r) => r[c.field] != null && r[c.field] !== "")).slice(0, narrow ? 2 : 3);
  return use.map((c, i) => {
    const vals = d.map((r) => r[c.field]).filter((v) => v != null && v !== ""), fn = num(ctx, c.field);
    const dated = vals.every(isDate), oneYear = new Set(vals.map((v) => String(v).slice(0, 4))).size === 1, df = d3.utcFormat(oneYear ? "%e %b" : "%e %b %Y");
    const text = (r: Row) => { const v = r[c.field]; if (v == null || v === "") return "–"; if (dated) return df(new Date(String(v)));
      if (typeof v === "number") return fn(fn.format === "count" ? Math.round(v) : v); return clip(String(v), 10); };
    // desktop: right to left from the bars (68 apart, the last 54 before them); phones: the second line, 60 apart
    const x = narrow ? 32 + i * 60 : bar - 54 - (use.length - 1 - i) * 68;
    return { field: c.field, head: c.head ?? (fieldOf(ctx.meta, c.field) as { description?: string } | undefined)?.description ?? c.field, x, text };
  });
}

function sortedRows(data: Row[]) {
  // biggest first; ties keep a date column's order (earliest first), else the rows' order
  const dk = Object.keys(data[0] ?? {}).find((k) => k !== "place" && data.every((r) => r[k] == null || isDate(r[k])));
  return data.slice().sort((a, b) => b.mag - a.mag || (dk ? String(a[dk] ?? "").localeCompare(String(b[dk] ?? "")) : 0));
}

function table(ctx: Ctx, d: Row[]) {
  const buttons: HTMLButtonElement[] = [];
  // phones (docs/mobile.md): two lines a row on a 340-wide drawing, the place and value on the first, date, depth and the bar
  // on the second; rows fill the height
  const narrow = ctx.width < 520, top = 36, W = narrow ? 340 : 600, RH = narrow ? fillRow(ctx, W, d.length, top + 8, 40, 64) : 25, H = top + d.length * RH + 8, g = ctx.svg(W, H);
  const L2 = narrow ? 16 : 0; // the second line's offset
  const C = narrow ? { rank: 14, place: 32, bar: 168, barW: 168, val: 336 } : { rank: 16, place: 38, bar: 384, barW: 168, val: 596 };
  const cols = columns(ctx, d, narrow, C.bar), tidy = tidier(ctx), room = narrow ? 34 : Math.round(((cols[0]?.x ?? C.bar) - C.place) / 6.8);
  const top1 = d[0], f = num(ctx, "mag");
  // energy bars only make sense for earthquake magnitudes; any other unit gets plain bars of its value
  const isMag = f.unit === "magnitude";
  const energy = (m: number) => Math.pow(10, 1.5 * (m - top1.mag)); // share of the largest quake's energy
  let mode: "energy" | "mag" = isMag ? "energy" : "mag";
  // plain bars start at the hint (magnitude 6.5 in the example) when it is below every value, else at zero
  const low = d3.min(d, (r) => r.mag) ?? 0, hb = hint(ctx, "barsFrom"), from = hb != null && hb < low && hb >= 0 ? hb : Math.min(0, low);
  const len = (r: Row) => (mode === "energy" ? energy(r.mag) : top1.mag - from ? (r.mag - from) / (top1.mag - from) : 1) * C.barW;
  // header
  const hd = g.append("g").style("font-size", "10px");
  const lh = hint<string>(ctx, "labelHead") ?? "Name";
  ([["#", C.rank, "middle"], [lh, C.place, "start"], ...(narrow ? [] : cols.map((c) => [c.head, c.x, "start"]))]).forEach(([t, x, a]) =>
    hd.append("text").attr("class", "lab").attr("x", x as number).attr("y", 16).attr("text-anchor", a as string).style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em").text(String(t).toUpperCase()));
  const barHead = hd.append("text").attr("class", "lab").attr("x", narrow ? 90 : C.bar).attr("y", 16).style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em");
  hd.append("text").attr("class", "lab").attr("x", C.val).attr("y", 16).attr("text-anchor", "end").style("font-size", "10px").style("fill", "var(--muted)").style("letter-spacing", "0.06em").text((isMag ? hint<string>(ctx, "valueHead") : undefined) ?? clip((f.word || "value").toUpperCase(), 10));
  g.append("line").attr("x1", 0).attr("x2", W).attr("y1", top - 8).attr("y2", top - 8).style("stroke", "var(--line)");
  const row = g.selectAll("g.r").data(d).join("g").attr("class", "r").attr("transform", (_r, i) => `translate(0,${top + i * RH})`);
  row.append("rect").attr("x", 0).attr("width", W).attr("y", -4).attr("height", narrow ? RH - 2 : RH).attr("rx", 6).style("fill", (_r, i) => (i % 2 ? "transparent" : "var(--hl)")).style("opacity", 0.55);
  // rank badges: medal colour for the top one, quiet for the rest
  const rank = (r: Row) => d.filter((q) => q.mag > r.mag).length + 1; // ties share a rank
  row.append("circle").attr("cx", C.rank).attr("cy", RH / 2 - 4).attr("r", 10).style("fill", (r) => (rank(r) === 1 ? ctx.ink(4) : rank(r) <= 3 ? ctx.ink(4) : "var(--raise)"))
    .style("opacity", (r) => (rank(r) === 1 ? 1 : rank(r) <= 3 ? 0.55 : 1)).style("stroke", "var(--line)");
  row.append("text").attr("class", "v").attr("x", C.rank).attr("y", RH / 2).attr("text-anchor", "middle").style("font-size", "10px").style("font-weight", 700).text((r) => rank(r));
  row.append("text").attr("class", "lab").attr("x", C.place).attr("y", RH / 2).style("font-size", "12px").style("fill", "var(--fg)").text((r) => clip(tidy(r.place), room));
  cols.forEach((c) => row.append("text").attr("class", "v").attr("x", c.x).attr("y", RH / 2 + L2).style("font-size", narrow ? "11px" : "10.5px").style("fill", "var(--muted)").text(c.text));
  row.append("rect").attr("x", C.bar).attr("y", RH / 2 - 9 + L2).attr("width", C.barW).attr("height", 7).attr("rx", 3.5).style("fill", "var(--grid)");
  const bar = row.append("rect").attr("x", C.bar).attr("y", RH / 2 - 9 + L2).attr("height", 7).attr("rx", 3.5).style("fill", (r) => (r === top1 ? ctx.ink(1) : ctx.ink(0)));
  row.append("text").attr("class", "v").attr("x", C.val).attr("y", RH / 2).attr("text-anchor", "end").style("font-size", "12px").style("font-weight", 700).text((r) => f.short(r.mag));
  const draw = (T = 0) => {
    barHead.text(mode === "energy" ? "ENERGY, SHARE OF #1" : `${clip((f.word || "value").toUpperCase(), 12)}${from ? " FROM " + f.short(from) : ""}`);
    (T ? bar.transition().duration(T).ease(d3.easeCubicInOut) : bar).attr("width", (r) => Math.max(2, len(r)));
  };
  draw();
  // tooltip: the value, then its place against #1 and the columns the row has
  const info = (r: Row) => ({ label: tidy(r.place), value: isMag ? "Magnitude " + f.short(r.mag) : f(r.mag),
    note: [r === top1 ? hint<string>(ctx, "top") ?? "#1" : isMag ? `about 1/${Math.round(1 / energy(r.mag))} of the energy of #1` : top1.mag ? `${(r.mag / top1.mag).toFixed(2)}× #1` : "",
      ...cols.filter((c) => r[c.field] != null && r[c.field] !== "").map((c) => `${c.head} ${c.text(r)}`)].filter(Boolean).join(" · ") || undefined });
  bind(ctx, row, info, (r) => d.indexOf(r));
  row.on("pointerenter.f", function () { row.style("opacity", 0.4); d3.select(this).style("opacity", 1); }).on("pointerleave.f", () => row.style("opacity", 1));
  if (isMag) {
    const bE = ctx.button("Bars: energy", () => { mode = "energy"; bE.setAttribute("aria-pressed", "true"); bM.setAttribute("aria-pressed", "false"); draw(dur(ctx, 700)); }, true);
    const bM = ctx.button("Bars: magnitude", () => { mode = "mag"; bM.setAttribute("aria-pressed", "true"); bE.setAttribute("aria-pressed", "false"); draw(dur(ctx, 700)); }, false);
    buttons.push(bE, bM);
  }
  const rest = isMag ? d3.sum(d.slice(1), (r) => energy(r.mag)) : 0;
  if (isMag) ctx.detail({ label: `All ${d.length - 1} others together`, value: `${rest.toFixed(2)}× #1's energy`, note: "each step of 1 in magnitude is about 32 times the energy" });
  else ctx.detail(info(top1));
  const enter = () => {
    // rows deal in from the right like cards, then the bars fill
    row.attr("transform", (_r, i) => `translate(30,${top + i * RH})`).style("opacity", 0).transition().duration(dur(ctx, 450)).delay((_r, i) => i * 45).ease(d3.easeCubicOut)
      .attr("transform", (_r, i) => `translate(0,${top + i * RH})`).style("opacity", 1);
    bar.attr("width", 0).transition().duration(dur(ctx, 900)).delay((_r, i) => 300 + i * 45).ease(d3.easeCubicOut).attr("width", (r) => Math.max(2, len(r)));
    ctx.sound.whoosh();
  };
  return { enter, buttons };
}

type Entry = { name: string; score?: number; group?: string; first?: string; second?: string; status?: string };

function leaderboard(ctx: Ctx, data: Entry[], field: string, heads: string[]) {
  const scored = (r: Entry) => Number.isFinite(r.score);
  const ranked = data.filter(scored).sort((a, b) => b.score! - a.score!);
  const rows = ranked.concat(data.filter(r => !scored(r)));

  if (!rows.length) {
    ctx.detail({ label: "No entries", value: "–" });
    return;
  }
  const featured = hint<string>(ctx, "featured");
  const focus = featured ? rows.find(r => scored(r) && r.name === featured) : ranked[0];
  const badge = hint<string>(ctx, "badge") ?? (featured ? "New" : "#1");
  const groups = Array.from(new Set(data.map(r => r.group).filter(Boolean)));
  const colour = (r: Entry) => {
    const i = groups.indexOf(r.group);
    return i >= 0 && i < 6 ? ctx.ink(i) : r === focus ? ctx.ink(0) : ctx.rest;
  };
  const fmt = num(ctx, field);
  const domain = domainFor(ctx, ranked.map(r => r.score!), field, { whole: true, nice: false });
  // Competition ranks leave a gap after a tie. Pending rows never take a rank.
  const ranksFor = (list: Entry[]) => {
    const byScore = new Map<number, number>();
    list.forEach((r, i) => { if (!byScore.has(r.score!)) byScore.set(r.score!, i + 1); });
    return (r: Entry) => byScore.get(r.score!) ?? 0;
  };
  const rank = ranksFor(ranked);
  // a small key under the rows when the colours mean groups (Neha, 15 Dec: the leaderboard needed its colours; names
  // coloured like their dot): one line on a wide card, wrapped to more on a phone
  const keyed = groups.slice(0, 6) as string[];
  const phone = ctx.width < 520, W = phone ? 350 : 600, top = 28, perLine = phone ? 3 : 6;
  const keyLines = keyed.length > 1 ? Math.ceil(keyed.length / perLine) : 0, footer = keyLines ? 10 + keyLines * 20 : 4;
  const rh = fillRow(ctx, W, rows.length, top + footer, phone ? 29 : 27, 70);
  const svg = ctx.svg(W, top + rh * rows.length + footer);
  const columns = (["first", "second"] as const).filter(k => ranked.some(r => r[k] != null));
  const colW = phone ? 49 : 80, nameX = phone ? 24 : 34;
  const end = W - 6, valueX = end - columns.length * colW;
  const barX = phone ? 142 : 228, barW = valueX - barX - (phone ? 39 : 65);
  const scale = d3.scaleLinear(domain, [0, barW]).clamp(true);
  const length = (r: Entry) => Math.abs(scale(r.score ?? 0) - scale(0));
  const start = (r: Entry) => barX + Math.min(scale(0), scale(r.score ?? 0));
  const head = (key: string, fallback: string) => hint<string>(ctx, key + "Head") ?? fallback;
  const header = (x: number, title: string, right = false) => svg.append("text").attr("class", "lab")
    .attr("x", x).attr("y", 18).attr("text-anchor", right ? "end" : "start")
    .style("fill", "var(--muted)").style("font-size", "12px").text(title);
  header(nameX, clip(head("label", "Name"), 13));
  header(barX, clip(head("value", "Score"), 12));
  const y = (i: number) => top + rh * (i + 0.5);
  const row = svg.selectAll("g.entry").data(rows).join("g").attr("class", "entry")
    .attr("transform", (_, i) => `translate(0,${y(i)})`);
  row.append("rect").attr("y", -rh / 2).attr("width", W).attr("height", rh).attr("rx", 5)
    .style("fill", r => r === focus ? colour(r) : "transparent").style("opacity", 0.12);
  row.append("line").attr("x2", W).attr("y1", -rh / 2).attr("y2", -rh / 2).style("stroke", "var(--line)");
  const label = row.append("text").attr("class", "lab").attr("x", nameX).attr("y", 4)
    .style("font-size", phone ? "12px" : "13px").style("font-weight", r => r === focus ? 700 : 500)
    .style("fill", r => scored(r) ? "var(--fg)" : "var(--muted)");
  const tagW = phone ? 35 : 46;
  label.each(function(r) {
    const room = barX - nameX - 7 - (r === focus && badge ? tagW : 0);
    const text = d3.select(this).text(r.name);
    for (let n = r.name.length - 1; n > 0 && this.getComputedTextLength() > room; n--) text.text(clip(r.name, n));
  });
  const tag = row.filter(r => r === focus && !!badge).append("g").attr("transform", `translate(${barX - tagW - 5},0)`);
  tag.append("rect").attr("width", tagW - 2).attr("y", -9).attr("height", 18).attr("rx", 5).style("fill", colour).style("opacity", 0.19);
  tag.append("text").attr("class", "lab").attr("x", tagW / 2 - 1).attr("y", 4).attr("text-anchor", "middle")
    .style("font-size", "11px").style("font-weight", 700).text(clip(badge, phone ? 4 : 6));
  const results = row.filter(scored);
  const cell = (x: number) => results.append("text").attr("class", "v").attr("x", x).attr("y", 4)
    .attr("text-anchor", "end").style("fill", "var(--muted)").style("font-size", phone ? "11.5px" : "12px");
  const ranks = cell(nameX - 7).text(rank);
  results.append("rect").attr("x", barX).attr("y", -3).attr("width", barW).attr("height", 6).attr("rx", 3).style("fill", "var(--grid)");
  const bars = results.append("rect").attr("x", start).attr("y", -3).attr("width", length).attr("height", 6).attr("rx", 3).style("fill", colour);
  bars.filter(r => !r.group && r !== focus).style("fill", "var(--fg)").style("opacity", 0.58);
  const scores = cell(valueX).style("font-weight", 700).style("fill", "var(--fg)").text(r => fmt.short(r.score!));
  columns.forEach((k, i) => {
    const x = valueX + colW * (i + 1);
    header(x, clip(heads[k === "first" ? 0 : 1], phone ? 6 : 10), true);
    cell(x).text(r => clip(String(r[k] ?? "–"), phone ? 6 : 10));
  });
  const status = (r: Entry) => r.status || "Pending";
  row.filter(r => !scored(r)).append("text").attr("class", "lab").attr("x", end).attr("y", 4)
    .attr("text-anchor", "end").style("font-size", "12px").style("fill", "var(--muted)").text(r => clip(status(r), phone ? 26 : 44));
  if (keyLines) {
    const keyY = top + rh * rows.length + 18, key = svg.append("g").attr("class", "key").attr("transform", `translate(${nameX - 14},${keyY})`);
    let kx = 0, line = 0;
    keyed.forEach((name, i) => {
      if (i && i % perLine === 0) { kx = 0; line++; }
      const item = key.append("g").attr("transform", `translate(${kx},${line * 20})`), ink = ctx.ink(i);
      item.append("circle").attr("cx", 4).attr("cy", -4).attr("r", 4).style("fill", ink);
      const t = item.append("text").attr("class", "lab").attr("x", 12).attr("y", 0).style("font-size", "11.5px").style("font-weight", 600).style("fill", ink).text(name);
      kx += 28 + (t.node()!.getComputedTextLength?.() || name.length * 6.5);
    });
  }
  const info = (r: Entry) => ({
    label: r.name, value: scored(r) ? fmt(r.score!) : status(r),
    note: [r.group, scored(r) && `#${rank(r)}`, rank(r) > 1 && fmt(ranked[0].score! - r.score!) + " behind first",
      ...columns.map(k => r[k] && heads[k === "first" ? 0 : 1] + " " + r[k])].filter(Boolean).join(" · ")
  });
  bind(ctx, row, info, r => rows.indexOf(r));
  ctx.detail(info(focus ?? rows[0]));
  const enter = () => {
    const ms = dur(ctx, 850);
    if (!focus || !ms) return;
    const slot = rows.indexOf(focus);
    const previous = ranksFor(ranked.filter(r => r !== focus));
    ranks.filter(r => r !== focus).text(previous)
      .transition().delay(ms * 0.4).duration(0).text(rank);
    row.filter((_, i) => i > slot).attr("transform", (_, i) => `translate(0,${y(slot + i)})`)
      .transition().delay(ms * 0.25).duration(ms * 0.55)
      .on("start.shuffle", (_, i) => { if (i === 0) ctx.sound.appear({ x: 0.5 }); })
      .attr("transform", (_, i) => `translate(0,${y(slot + i + 1)})`);
    row.filter(r => r === focus).style("opacity", 0).transition().delay(ms * 0.6).duration(ms * 0.35).style("opacity", 1);
    bars.filter(r => r === focus).attr("x", barX + scale(0)).attr("width", 0).transition().delay(ms * 0.65).duration(ms).attr("x", start).attr("width", length);
    // Two light taps and one firmer click, independent of frame rate and score size.
    // D3 cancels the remaining cues with the score when the view is interrupted.
    const incoming = scores.filter(r => r === focus).text(fmt.short(0));
    incoming.transition().delay(ms * 0.65).duration(ms)
      .on("start.count", () => { if (focus.score) ctx.sound.tap(barX / W); })
      .tween("score", function(r) {
        let halfway = false;
        return t => {
          if (!halfway && t >= 0.5 && t < 1 && r.score) {
            halfway = true;
            ctx.sound.tap((barX + length(r) / 2) / W);
          }
          this.textContent = fmt.short(Number.isInteger(r.score) ? Math.round(r.score! * t) : r.score! * t);
        };
      })
      .on("end.settle", () => ctx.sound.land(0.8, { x: valueX / W, settle: true }));
  };
  return { enter, buttons: [] };
}

// Register one entry callback per mount. It reads only the current view, so a queued
// entry cannot keep the first SVG alive or restart it after a switch.
const render: ChartRender = (ctx) => {
  const data = Array.isArray(ctx.data) ? sortedRows(ctx.data as Row[]) : null;
  let active = hint<string>(ctx, "view") === "leaderboard";
  function draw() {
    if (!data) {
      const { entries } = ctx.data as { entries: Entry[] };
      return leaderboard(ctx, entries, "entries[].score", [hint<string>(ctx, "firstHead") ?? "Info", hint<string>(ctx, "secondHead") ?? "More"]);
    }
    if (!active) return table(ctx, data);
    const cols = columns(ctx, data, true, 0), tidy = tidier(ctx), groupBy = hint<string>(ctx, "group") ?? "group"; // hints.group: the field that colours rows
    const entries = data.map(r => ({
      name: tidy(r.place), score: r.mag, group: r[groupBy] == null ? undefined : String(r[groupBy]),
      first: cols[0]?.text(r), second: cols[1]?.text(r)
    }));
    return leaderboard(ctx, entries, "mag", cols.map(c => c.head));
  }
  let view: ReturnType<typeof draw>;
  let entered = false;
  function clearView() {
    const svg = d3.select(ctx.el).select("svg");
    svg.interrupt().selectAll("*").interrupt();
    svg.remove();
    view?.buttons.forEach(b => b.remove());
    view = undefined;
  }
  const toggle = data && ctx.button("Leaderboard", () => {
    active = !active;
    toggle?.setAttribute("aria-pressed", String(active));
    ctx.tip.hide();
    clearView();
    view = draw();
    if (entered && !ctx.reduced) view?.enter();
  }, active);
  view = draw();
  ctx.onEnter(() => { entered = true; view?.enter(); });
  return () => {
    clearView();
    toggle?.remove();
  };
};
export default render;
