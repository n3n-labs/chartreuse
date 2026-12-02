// Number formatting shared by charts (ctx.fmt), the Table view and the static pages (Node). Only d3 as a dependency.
import * as d3 from "d3";

export function fmt(v: number, unit = "") {
  if (v == null || Number.isNaN(v)) return "–";
  if (unit === "year") return String(Math.round(v));
  const a = Math.abs(v);
  const s = a >= 1e12 ? d3.format(".3~s")(v).replace("T", " trillion") : a >= 1e9 ? (v / 1e9).toFixed(a >= 1e10 ? 0 : 1) + " billion" : a >= 1e6 ? (v / 1e6).toFixed(a >= 1e7 ? 0 : 1) + " million"
    : a >= 1000 ? d3.format(",.0f")(v) : a >= 100 ? d3.format(".0f")(v) : a >= 10 ? d3.format(".3~g")(v) : d3.format(".3~g")(v);
  if (unit === "%") return s + "%";
  if (unit === "$") return "$" + s;
  return unit && unit !== "count" ? `${s} ${unit}` : s;
}
