// The units audit's data transforms: every number field that is an amount (not `fixed`, not `percentOnly`) is rescaled, and its
// unit and format replaced, so a chart that still assumes its example's units or ranges shows it. Used by qa/units/page.ts.
import type { ChartMeta, Field } from "../../src/lib/types";

export type Variant = { id: string; factor: number; unit: string; format: NonNullable<Field["format"]> };
export const VARIANTS: Variant[] = [
  { id: "x37", factor: 37, unit: "orders", format: "count" },
  { id: "tiny", factor: 0.001, unit: "orders", format: "decimal" },
];

type Tok = { key: string; each: boolean; index?: number; keys?: string[] };
/** Parse a field name like "countries[].tonnes", "rows.t", "[month][].extent", "sentences[][1] words", "tele, jury". */
export function pathOf(name: string): Tok[] {
  const clean = name.replace(/\s+[a-z ]+$/i, (m) => (name.includes("]") ? "" : m)); // "sentences[][1] words" → "sentences[][1]"
  if (/,/.test(clean) && !/[.[]/.test(clean)) return [{ key: "", each: false, keys: clean.split(/,\s*/) }];
  const out: Tok[] = [];
  for (const part of clean.split(".")) {
    const m = part.match(/^([^[]*)((?:\[[^\]]*\])*)$/); if (!m) { out.push({ key: part, each: false }); continue; }
    if (m[1]) out.push({ key: m[1], each: false });
    for (const b of m[2].match(/\[[^\]]*\]/g) || []) { const inner = b.slice(1, -1);
      if (/^\d+$/.test(inner)) out.push({ key: "", each: false, index: +inner }); else out.push({ key: "", each: true }); }
  }
  return out;
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
function mapAll(v: unknown, fn: (n: number) => number): unknown {
  if (typeof v === "number") return fn(v);
  if (Array.isArray(v)) return v.map((x) => mapAll(x, fn));
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapAll(x, fn)])); // a leaf that is an object of amounts ({ a: 812, b: 140 })
  return v;
}
export function mapField(node: unknown, toks: Tok[], fn: (n: number) => number, keyName = ""): unknown {
  if (!toks.length) return mapAll(node, fn);
  const [t, ...rest] = toks;
  if (t.keys) { if (!isObj(node)) return node; const o = { ...node }; for (const k of t.keys) if (k in o) o[k] = mapField(o[k], rest, fn); return o; }
  if (t.each) return Array.isArray(node) ? node.map((x) => mapField(x, rest, fn)) : isObj(node) ? Object.fromEntries(Object.entries(node).map(([k, x]) => [k, mapField(x, rest, fn)])) : node;
  if (t.index != null) { if (!Array.isArray(node)) return node; const a = node.slice(); if (t.index < a.length) a[t.index] = mapField(a[t.index], rest, fn); return a; }
  if (/^<.*>$|^\*$/.test(t.key)) return isObj(node) ? Object.fromEntries(Object.entries(node).map(([k, x]) => [k, mapField(x, rest, fn)])) : node;
  if (Array.isArray(node)) return node.map((x) => mapField(x, toks, fn));
  if (isObj(node)) {
    if (t.key in node) return { ...node, [t.key]: mapField(node[t.key], rest, fn) };
    // implicit level: rows keyed by name ({ China: { t: 1 } }) or wrapper objects
    return Object.fromEntries(Object.entries(node).map(([k, x]) => [k, isObj(x) || Array.isArray(x) ? mapField(x, toks, fn) : x]));
  }
  return node;
}
/** Fields this variant rescales. */
export const scaled = (meta: ChartMeta) => meta.fields.filter((f) => f.type === "number" && !f.fixed && !f.percentOnly);
export function transform(meta: ChartMeta, data: unknown, v: Variant, skip: (f: Field, n: number) => boolean = () => false) {
  let d = structuredClone(data);
  for (const f of scaled(meta)) d = mapField(d, pathOf(f.name), (n) => (skip(f, n) ? n : +(n * v.factor).toPrecision(6)));
  const fields = meta.fields.map((f) => (f.type === "number" && !f.fixed && !f.percentOnly ? { ...f, unit: v.unit, format: v.format } : f));
  return { meta: { ...meta, fields }, data: d };
}
