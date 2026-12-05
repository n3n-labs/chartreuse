import * as d3 from "d3";
import type { ChartRender } from "../../../lib/types";
import { bind, dur, num, domainFor, fillH, hint } from "../../../lib/kit";

type Place = { place: string; shares: (number | null)[] };
type Data = { years: number[]; places: Place[] };

const render: ChartRender = (ctx) => {
  // physics settings (meta.physics): gravity speeds the pour, size the grains, seed their scatter
  const P = ctx.physics({ seed: 3 }), D = ctx.data as Data, Y = D.years, last = Y.length - 1, rand = P.rand, tk = 1 / Math.sqrt(P.gravity);
  // phones (docs/mobile.md): a 340-wide drawing with the jars in rows of four, wider jars, the note in two lines
  // hints.highlight: one place drawn in the second ink with a bold label (World in the example); set apart when it is the last jar
  const hl = hint<string>(ctx, "highlight"), isHi = (p: Place) => hl != null && p.place === hl, lastHi = D.places.length > 1 && isHi(D.places[D.places.length - 1]);
  const narrow = ctx.width < 520, nc = narrow ? Math.min(4, D.places.length) : D.places.length, nr = Math.ceil(D.places.length / nc);
  const W = narrow ? 340 : 600, jw = narrow ? 60 : 48, gap = narrow ? (W - 16 - jw * nc) / Math.max(1, nc - 1) : (W - 16 - jw * D.places.length) / Math.max(1, D.places.length - 1 + (lastHi ? 0.6 : 0)), top = narrow ? 100 : 96, gs = 3.3 * P.size;
  const bottom = narrow ? top + Math.max(150, Math.min(260, (fillH(ctx, W, 100 + nr * 230) - top - 40) / nr - 62)) : 350, rowH = bottom - top + 62, H = narrow ? bottom + (nr - 1) * rowH + 40 : 430;
  const g = ctx.svg(W, H);
  const f = num(ctx, "shares"), all = D.places.flatMap((p) => p.shares.filter((v): v is number => v != null));
  const y = d3.scaleLinear().domain(domainFor(ctx, all, "shares")).range([bottom - 4, top + 14]), guides = y.ticks(3).filter((v) => v > 0);
  const jx = (i: number) => (narrow ? 8 + (i % nc) * (jw + gap) : 8 + i * (jw + gap) + (lastHi && i === D.places.length - 1 ? gap * 0.6 : 0)), oy = (i: number) => (narrow ? Math.floor(i / nc) * rowH : 0);

  // faint guide lines at nice steps of the data (10, 20 and 30% in the example)
  d3.range(narrow ? nr : 1).forEach((t) => guides.forEach((v) => { g.append("line").attr("x1", 0).attr("x2", W).attr("y1", y(v) + t * rowH).attr("y2", y(v) + t * rowH).style("stroke", "var(--grid)").attr("stroke-dasharray", "2 4");
  }));

  const jar = g.selectAll("g.j").data(D.places).join("g").attr("class", "j").attr("transform", (_p, i) => `translate(${jx(i)},${oy(i)})`);
  const ink = (p: Place) => (isHi(p) ? ctx.ink(1) : ctx.ink(0));
  // the sand: a soft fill plus a pool of grains, filled bottom-up row by row
  const per = Math.floor((jw - 6) / gs), rowsMax = Math.ceil((bottom - top) / gs);
  const fillR = jar.append("rect").attr("x", 3).attr("width", jw - 6).attr("rx", 3).style("fill", ink).style("opacity", 0.22);
  const grains = jar.append("g").selectAll("circle").data((p) => d3.range(per * rowsMax).map((k) => ({ p, row: Math.floor(k / per), x: 3 + gs / 2 + (k % per) * gs + (rand() - 0.5) * 1.4, y: bottom - 4 - gs / 2 - Math.floor(k / per) * gs + (rand() - 0.5) * 1.2, o: 0.45 + rand() * 0.55 })))
    .join("circle").attr("cx", (q) => q.x).attr("cy", (q) => q.y).attr("r", 1.35 * P.size).style("fill", (q) => ink(q.p)).style("fill-opacity", (q) => q.o);
  // glass: body, rim, shine
  const glass = `M2,${top} L2,${bottom - 10} Q2,${bottom} 12,${bottom} L${jw - 12},${bottom} Q${jw - 2},${bottom} ${jw - 2},${bottom - 10} L${jw - 2},${top}`;
  jar.append("path").attr("d", glass).style("fill", "none").style("stroke", "var(--muted)").attr("stroke-width", 1.8).attr("stroke-linejoin", "round");
  jar.append("rect").attr("x", -3).attr("y", top - 8).attr("width", jw + 6).attr("height", 8).attr("rx", 3).style("fill", "var(--line)");
  jar.append("line").attr("x1", 8).attr("x2", 8).attr("y1", top + 14).attr("y2", bottom - 30).style("stroke", "var(--fg)").attr("stroke-width", 2).attr("stroke-linecap", "round").style("opacity", 0.12);
  const val = jar.append("text").attr("class", "v").attr("x", jw / 2).attr("text-anchor", "middle").style("font-size", "12px").style("font-weight", 700);
  jar.append("text").attr("class", "lab").attr("x", jw / 2).attr("y", bottom + 18).attr("text-anchor", "middle").style("font-size", "11.5px").style("font-weight", (p) => (isHi(p) ? 700 : 500))
    .each(function (p) { const w = p.place.split(" "), t = d3.select(this); if (w.length > 1 && p.place.length > 8) { t.append("tspan").attr("x", jw / 2).text(w[0]); t.append("tspan").attr("x", jw / 2).attr("dy", 13).text(w.slice(1).join(" ")); } else t.text(p.place); });
  const yearT = g.append("text").attr("class", "big").attr("x", 0).attr("y", 34).style("font-size", "30px");
  const note = g.append("text").attr("class", "lab").attr("x", 0).attr("y", 52).style("font-size", "11px").style("fill", "var(--muted)");
  if (narrow) { note.append("tspan").attr("x", 0).text("the level of sand is each jar’s value that year;"); note.append("tspan").attr("x", 0).attr("dy", 15).text(`dashed lines at ${guides.map(f.short).join(", ")}`); }
  else note.text(`the level of sand is each jar’s value that year; dashed lines at ${guides.map(f.short).join(", ")}`);

  const share = (p: Place, i: number) => p.shares[i] ?? 0;
  const info = (p: Place, i: number) => { const a = p.shares.find((v) => v != null) ?? 0; return { label: `${p.place}, ${Y[i]}`, value: f(share(p, i)), note: `${f.short(a)} in ${Y[0]}` }; };
  let cur = last;
  const shownV = new Map<Place, number>();
  bind(ctx, jar, (p) => info(p, cur), (p) => D.places.indexOf(p));

  const set = (i: number, ms: number, fromEmpty = false) => {
    cur = i; yearT.text(`${Y[i]}`);
    const lvl = (p: Place) => y(share(p, i));
    fillR.transition().duration(ms).ease(d3.easeCubicOut).attr("y", lvl).attr("height", (p) => bottom - 4 - lvl(p));
    val.transition().duration(ms).attr("y", (p) => lvl(p) - 7).tween("text", function (p) { const el = this as SVGTextElement, a = shownV.get(p) ?? 0, b = share(p, i); shownV.set(p, b); return (t) => { el.textContent = f.short(a + (b - a) * t); }; });
    grains.each(function (q) { const show = q.y >= lvl(q.p) - 1, el = d3.select(this), was = !fromEmpty && el.style("opacity") !== "0";
      if (show && !was) el.interrupt().style("opacity", 1).attr("cy", top - 20).transition().delay(ms ? (q.row * 9 + rand() * 120) * tk : 0).duration(ms ? 420 * tk : 0).ease(d3.easeQuadIn).attr("cy", q.y);
      else if (!show) el.interrupt().transition().duration(ms ? 200 : 0).style("opacity", 0).attr("cy", q.y);
      else el.interrupt().attr("cy", q.y).style("opacity", 1); });
  };
  set(last, 0);
  ctx.play(Y.length, (i) => { set(i, dur(ctx, 600)); ctx.sound.tick(); const p = D.places[0]; ctx.detail(info(p, i)); }, Y.map(String));
  ctx.onEnter(() => { grains.style("opacity", 0); fillR.attr("y", bottom - 4).attr("height", 0); val.text(f.short(0)); shownV.clear(); ctx.sound.whoosh(); set(last, dur(ctx, 900), true); });
};
export default render;
