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

// ---- Units: every number field carries `unit` and optional `format` (ChartMeta.fields); charts print and scale from them,
// never from their example. fieldFmt(meta, "share") → (v) => "34%" | "142 orders" | "$1.2M" … ; niceDomain(values, field).
import type { NumberFormat } from "./types";
export type { NumberFormat };
type FieldLike = { name: string; type?: string; unit?: string; format?: NumberFormat };
type MetaLike = { fields?: FieldLike[] } | null | undefined;
export type NumFmt = ((v: number) => string) & {
  short: (v: number) => string;  // the number with its symbol (%, $) but no unit word: axis ticks, labels on marks
  unit: string;                  // the unit as readers see it ("orders", "%", "USD")
  word: string;                  // the unit as a word after a number, "" for symbols ("%", "$" units print in the number)
  format: NumberFormat | "";
  field?: FieldLike;
};
const CUR: Record<string, string> = { USD: "$", "$": "$", "US$": "$", EUR: "€", "€": "€", GBP: "£", "£": "£", JPY: "¥", "¥": "¥", INR: "₹", "₹": "₹" };

/** The field named `name` in meta.fields: exact, or by its last part ("share" finds "countries[].share"). */
export function fieldOf(meta: MetaLike, name: string): FieldLike | undefined {
  const fs = meta?.fields || [];
  const last = (n: string) => n.replace(/\[[^\]]*\]/g, "").split(".").pop()!.trim();
  return fs.find((f) => f.name === name) || fs.find((f) => last(f.name) === name) || fs.find((f) => last(f.name) === last(name));
}

const plain = (v: number) => fmt(v);
const compact = (v: number) => { const a = Math.abs(v); if (a < 1000) return plain(v);
  return d3.format(a >= 1e3 && a < 1e4 ? ".2~s" : ".3~s")(v).replace("G", "B"); };
const count = (v: number) => { const a = Math.abs(v); return a >= 1e6 ? plain(v) : a >= 10 ? d3.format(",.0f")(v) : d3.format(".2~f")(v); };
const decimal = (v: number) => { const a = Math.abs(v); if (a === 0) return "0"; if (a >= 1000) return plain(v);
  if (a >= 1) return d3.format(".3~g")(v); const s = d3.format(".2~r")(v); return /e/.test(s) ? d3.format(".2~e")(v) : s; };

/** A formatter for one field, honouring its unit and format (and a fallback unit/format when the meta has none). */
export function fieldFmt(meta: MetaLike, name: string, fallback: { unit?: string; format?: NumberFormat } = {}): NumFmt {
  const f = fieldOf(meta, name), unit = (f?.unit ?? fallback.unit ?? "").trim();
  let format: NumberFormat | "" = f?.format ?? (f?.unit != null ? "" : fallback.format ?? "");
  if (!format && unit === "%") format = "percent";
  if (!format && CUR[unit]) format = "currency";
  const sym = format === "currency" ? CUR[unit] ?? "" : "";
  const glued = (/^[°‰′″]/.test(unit) || unit === "%") && format !== "percent"; // symbol units print with the number: 1.2°C, and 79.2% when % comes with --format decimal
  const word = format === "percent" || unit === "%" || sym || glued ? "" : unit;
  const base = format === "decimal" ? decimal : format === "compact" || format === "currency" ? compact : format === "count" ? count : plain;
  const short = (v: number) => { if (v == null || !Number.isFinite(v)) return "–";
    if (format === "percent") return base(v) + "%";
    if (format === "currency") return (v < 0 ? "−" : "") + (sym || "") + base(Math.abs(v)) + (sym ? "" : unit ? " " + unit : "");
    return base(v) + (glued ? unit : ""); };
  const full = ((v: number) => { const s = short(v); if (s === "–" || !word || format === "currency") return s;
    return `${s} ${word}`; }) as NumFmt;
  full.short = short; full.unit = unit; full.word = word; full.format = format; full.field = f;
  return full;
}

/** A nice [lo, hi] for these values. zero (default true) keeps 0 in range. 0–100 only when `whole` is asked for, the field's
 *  format is percent, and every value fits; never assumed from the example. */
export function niceDomain(values: Iterable<number>, field?: FieldLike, { zero = true, whole = false, nice = true }: { zero?: boolean; whole?: boolean; nice?: boolean } = {}): [number, number] {
  const vs = [...values].filter((v) => v != null && Number.isFinite(+v)).map(Number);
  if (!vs.length) return [0, 1];
  let lo = d3.min(vs)!, hi = d3.max(vs)!;
  if (whole && field?.format === "percent" && lo >= 0 && hi <= 100) return [0, 100];
  if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (lo === hi) { const p = Math.abs(lo) || 1; lo -= zero && lo === 0 ? 0 : p * 0.1; hi += p * 0.1; }
  if (!nice) return [lo, hi];
  const d = d3.scaleLinear().domain([lo, hi]).nice().domain() as [number, number];
  return d;
}
