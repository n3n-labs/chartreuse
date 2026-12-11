import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, fillRow } from "../../../lib/kit";

type Row = Record<string, number> & { country: string };
type Role = "smile" | "eyes" | "width";
// a key as a name: lifeExpectancy → "Life expectancy"
const pretty = (k: string) => { const s = k.replace(/[_-]+/g, " ").replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").toLowerCase().trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const yearLike = (v: unknown) => Number.isInteger(v) && (v as number) >= 1000 && (v as number) <= 2999;

const render: ChartRender = (ctx) => {
  const D = ctx.data as Row[], narrow = ctx.width < 520; // phones (docs/mobile.md): 3 faces a row in a 340-wide drawing, the key stacked
  const W = narrow ? 340 : 600, cols = narrow ? 3 : 4, cw = W / cols, chH = narrow ? fillRow(ctx, 340, Math.ceil(D.length / 3), 96, 146, 200) : 150, top = narrow ? 90 : 64, H = top + Math.ceil(D.length / cols) * chH;
  // the measures: every number key but the item's own and its year columns (a year field, hints.yearOf, or a key with "year" in its name holding years); the meta's first.
  // Roles from hints.roles when the data has those keys, else the first three measures in order: smile, eyes, face width
  const H0 = (ctx.meta as { hints?: Record<string, unknown> }).hints ?? {}, years = (H0.yearOf ?? {}) as Record<string, string>;
  const own = new Set(ctx.meta.fields.filter((fl) => fl.type !== "number").map((fl) => fl.name)), seen: string[] = [];
  for (const r of D) for (const k of Object.keys(r)) if (!own.has(k) && !seen.includes(k) && typeof r[k] === "number" && !Object.values(years).includes(k) && !(/year/i.test(k) && D.every((x) => x[k] == null || yearLike(x[k])))) seen.push(k);
  const listed = ctx.meta.fields.map((fl) => fl.name), keys = [...listed.filter((k) => seen.includes(k)), ...seen.filter((k) => !listed.includes(k))];
  const want = (H0.roles ?? {}) as Partial<Record<Role, string>>, free = keys.filter((k) => !Object.values(want).includes(k)), role = {} as Record<Role, string | undefined>;
  (["smile", "eyes", "width"] as Role[]).forEach((r) => { role[r] = want[r] && keys.includes(want[r]!) ? want[r] : free.shift(); });
  const R = (["smile", "eyes", "width"] as Role[]).filter((r) => role[r]), f = Object.fromEntries(R.map((r) => [r, num(ctx, role[r]!)])) as Record<Role, ReturnType<typeof num>>;
  const ext = (k: string): [number, number] => { const [a, b] = d3.extent(D, (d) => d[k]) as [number, number]; return a === b ? [a - (Math.abs(a) || 1) * 0.1, b + (Math.abs(b) || 1) * 0.1] : [a, b]; };
  const scale = (r: Role, range: [number, number], mid: number) => { const k = role[r]; if (!k) return () => mid;
    const e = ext(k), log = e[0] > 0 && (((H0.log ?? []) as string[]).includes(k) || e[1] / e[0] >= 1000), s = (log ? d3.scaleLog() : d3.scaleLinear()).domain(e).range(range).clamp(true);
    return (d: Row) => s(d[k]); };
  const FW = scale("width", [30, 50], 40);   // face width: GDP per person in the example (log scale)
  const SM = scale("smile", [-13, 13], 0);    // smile: happiness
  const EY = scale("eyes", [2.6, 8], 5);      // eyes: life expectancy
  const g = ctx.svg(W, H);
  // a measure's name: hints.names, else the first clause of its field's description, else the key
  const nm = (H0.names ?? {}) as Record<string, string>, name = (r: Role) => { const k = role[r]!, fd = (f[r].field as { description?: string } | undefined)?.description; return nm[k] ?? (fd ? fd.split(/[,(]/)[0].trim() : pretty(k)); };
  // a compact number for the small line under each face
  const tiny = (r: Role, v: number, squeeze = false) => { const s = f[r].short(v); return f[r].format === "currency" || (s.length <= 7 && !(squeeze && Math.abs(v) >= 1000)) ? s : d3.format(squeeze ? ".2~s" : ".3~s")(v).replace("G", "B"); };
  const line = (d: Row, rs: Role[], squeeze = false) => rs.filter((r) => role[r]).map((r) => tiny(r, d[role[r]!], squeeze)).join(" · ");

  const key = g.append("g").attr("transform", "translate(0,16)");
  ([["Smile", "smile"], ["Eyes", "eyes"], ["Face width", "width"]] as [string, Role][]).filter(([, r]) => role[r]).map(([a, r]) => [a, name(r)]).forEach(([a, b], i) => { const t = key.append("text").attr("class", "lab").attr("x", narrow ? 0 : i * 190).attr("y", narrow ? i * 16 : 0).style("font-size", "11px");
    t.append("tspan").style("font-weight", 700).text(`${a}: `); t.append("tspan").style("fill", "var(--muted)").text(b); });
  g.append("text").attr("class", "lab").attr("x", 0).attr("y", narrow ? 66 : 34).style("font-size", "11px").style("fill", "var(--muted)").text(narrow ? "Tap a face for its numbers." : "A face reads at a glance but not exactly: hover a face for its numbers.");

  const mouth = (d: Row, k = 1) => { const w = FW(d) * 0.5, c = SM(d) * k; return `M${-w},10 Q0,${10 + c * 1.6} ${w},10`; };
  const by = (k?: string) => (k ? D.slice().sort((a, b) => b[k] - a[k]) : D.slice());
  let order = by(role.smile);
  const at = (d: Row) => { const i = order.indexOf(d); return `translate(${(i % cols) * cw + cw / 2},${top + Math.floor(i / cols) * chH + 58})`; };
  const face = g.selectAll("g.f").data(D).join("g").attr("class", "f").attr("transform", at);
  face.append("ellipse").attr("rx", (d) => FW(d)).attr("ry", 46).style("fill", ctx.ink(0)).style("fill-opacity", 0.16).style("stroke", ctx.ink(0)).attr("stroke-width", 2);
  // brows tilt with the smile, for expression only
  [-1, 1].forEach((k) => face.append("path").attr("d", (d) => { const t = SM(d) / 13, x = k * FW(d) * 0.38; return `M${x - 7},${-20 + k * t * 2} L${x + 7},${-20 - k * t * 2}`; }).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round"));
  [-1, 1].forEach((k) => { face.append("circle").attr("cx", (d) => k * FW(d) * 0.38).attr("cy", -8).attr("r", (d) => EY(d) + 1.5).style("fill", "var(--surface)").style("stroke", "var(--fg)").attr("stroke-width", 1.2);
    face.append("circle").attr("cx", (d) => k * FW(d) * 0.38).attr("cy", -8).attr("r", (d) => EY(d) * 0.55).style("fill", "var(--fg)"); });
  face.append("path").attr("d", "M0,-4 L-3,4 L3,4Z").style("fill", "var(--fg)").style("opacity", 0.5);
  const lips = face.append("path").attr("d", (d) => mouth(d)).style("fill", "none").style("stroke", "var(--fg)").attr("stroke-width", 2.4).attr("stroke-linecap", "round");
  face.append("text").attr("class", "lab").attr("text-anchor", "middle").attr("y", 64).style("font-weight", 700).style("font-size", "12px").text((d) => d.country);
  // a line too long for its face (4-digit values) shows thousands as 2.8k, so neighbours don't touch
  const long = d3.max(D, (d) => line(d, narrow ? ["smile", "eyes"] : ["smile", "eyes", "width"]).length)! > (narrow ? 11 : 22);
  face.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", narrow ? 80 : 78).style("font-size", "10px").style("fill", "var(--muted)").text((d) => (narrow ? line(d, ["smile", "eyes"], long) : line(d, ["smile", "eyes", "width"], long)));
  if (narrow) face.append("text").attr("class", "v").attr("text-anchor", "middle").attr("y", 95).style("font-size", "11px").style("fill", "var(--muted)").text((d) => line(d, ["width"]));
  // the tooltip: each measure with its year when hints.yearOf names a year column the row has
  const val = (d: Row, r: Role, yr = true) => { const k = role[r]!, y = yr && years[k] ? d[years[k]] : undefined; return `${name(r)}: ${f[r](d[k])}${y != null ? ` (${y})` : ""}`; };
  const info = (d: Row) => ({ label: d.country, value: R.length ? val(d, R[0], false) : "", note: R.slice(1).map((r) => val(d, r)).join(" · ") });
  bind(ctx, face, info, (d) => order.indexOf(d));

  const sortBy = (k: string, label: string) => { order = by(k); face.transition().duration(dur(ctx, 700)).ease(d3.easeCubicInOut).attr("transform", at); ctx.sound.whoosh();
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === label))); };
  // one sort button per role: hints.sorts[key], else "<name>, highest first"
  const sorts = (H0.sorts ?? {}) as Record<string, string>;
  const btns = R.map((r, i) => { const k = role[r]!, label = sorts[k] ?? `${name(r)}, highest first`; return ctx.button(label, () => sortBy(k, label), i === 0); });
  // faces appear straight-faced, then their expressions arrive
  ctx.onEnter(() => { lips.attr("d", (d) => mouth(d, 0)).transition().delay((_d, i) => 300 + order.indexOf(D[i]) * 70).duration(dur(ctx, 700)).ease(d3.easeBackOut).attr("d", (d) => mouth(d)); ctx.sound.chime(); });
};
export default render;
