import { useEffect, useRef, useState } from "react";
import { mount } from "../lib/mount";
import type { ChartMeta, ChartRender } from "../lib/types";
import users from "../charts/compare/headline-card/data.json";

// The annotation kit (ctx.note) on one card, for /design: every piece once, in the current theme and tone.
// The numbers are the headline card's real data (people online, Our World in Data).
const rows = users as { year: number; users: number }[];
const last = rows[rows.length - 1], prev = rows[rows.length - 2];

const draw: ChartRender = (ctx) => {
  const n = ctx.width < 520, W = n ? 360 : 600, H = n ? 430 : 300, g = ctx.svg(W, H).style("min-width", n ? "0" : "");
  ctx.note.eyebrow("Annotation kit", { in: g, x: 20, y: 26 });
  const head = g.append("text").attr("class", "big").attr("x", 20).attr("y", 62).style("font-size", n ? "24px" : "28px").style("letter-spacing", "-0.02em").text("One word carries the claim");
  ctx.note.underline(head, { word: "claim", ink: 0, delay: 200 });
  const line = g.append("text").attr("class", "lab").attr("x", 20).attr("y", 100).style("font-size", n ? "14px" : "15px").style("fill", "var(--fg)").text("A highlighter marks at most one phrase.");
  ctx.note.highlight(line, { word: "one phrase", ink: 2, delay: 600 });
  ctx.note.badge(ctx.fmt(last.users), `people online in ${last.year}`, { arrow: "up", x: n ? 130 : 140, y: 132, delay: 900 });
  ctx.note.badge(`+${ctx.fmt(last.users - prev.users)}`, `on ${prev.year}`, { arrow: "up", layout: "row", x: n ? 20 : 290, y: n ? 262 : 152, anchor: "start", size: 14, delay: 1100, sound: false });
  const mark = g.append("circle").attr("cx", W - 40).attr("cy", H - 50).attr("r", 7).style("fill", ctx.ink(1));
  ctx.note.callout(["a short note,", "pointing at a mark"], n ? [20, H - 90] : [300, H - 62], { to: [+mark.attr("cx") - 12, +mark.attr("cy")], delay: 1300 });
};
const meta = { id: "annotations-demo", name: "Annotations", title: "The annotation kit", howToRead: "", tier: "free" } as unknown as ChartMeta;

export function AnnotationsDemo() {
  const el = useRef<HTMLDivElement>(null), [run, setRun] = useState(0);
  useEffect(() => (el.current ? mount(el.current, draw, { meta, data: null, title: false }) : undefined), [run]);
  return (
    <div className="cr-ann-demo" style={{ display: "grid", gap: 8, justifyItems: "start", margin: "12px 0 20px" }}>
      <div ref={el} style={{ width: "100%" }} />
      <button type="button" className="cr-chip" onClick={() => setRun((n) => n + 1)}>Replay</button>
    </div>
  );
}
