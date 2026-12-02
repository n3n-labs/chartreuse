// Your own data for a chart, pasted as CSV or JSON (the Studio): parsed and checked against the chart's fields
// (meta.fields) and the example's shape (data.json). Stays in the browser. The CLI's --data does the same in cli/render.mjs.
import { csvParse, tsvParse } from "d3";
import type { ChartMeta } from "./types";

export type Parsed = { data: unknown; rows: number; format: "csv" | "json"; errors: string[]; warnings: string[] };

const NUMERIC = new Set(["number", "year"]);
const shapeOf = (x: unknown) => (Array.isArray(x) ? "list" : x && typeof x === "object" ? "object" : typeof x);

/** Parse pasted text (CSV, TSV or JSON) for `meta`'s chart, whose example data is `example`. */
export function parseRows(text: string, meta: Pick<ChartMeta, "id" | "fields">, example: unknown): Parsed {
  const src = text.replace(/^﻿/, "").trim(), errors: string[] = [], warnings: string[] = [];
  if (!src) return { data: null, rows: 0, format: "csv", errors: ["Paste rows first: CSV with a header line, or JSON."], warnings };
  const types = Object.fromEntries(meta.fields.map((f) => [f.name, f.type]));
  const rowFields = Array.isArray(example) && example[0] && typeof example[0] === "object" ? Object.keys(types).filter((k) => k in (example[0] as object)) : [];
  if (/^[[{]/.test(src)) {
    let data: unknown;
    try { data = JSON.parse(src); } catch (e) { return { data: null, rows: 0, format: "json", errors: [`Not valid JSON: ${(e as Error).message}`], warnings }; }
    if (shapeOf(data) !== shapeOf(example)) errors.push(`${meta.id}'s data is a ${shapeOf(example)}${Array.isArray(example) ? " of rows" : ""}; this is a ${shapeOf(data)}.`);
    else if (Array.isArray(data)) checkRows(data as Record<string, unknown>[], rowFields, types, errors, warnings);
    else { const want = Object.keys(example as object).filter((k) => !(k in (data as object))); if (want.length) errors.push(`Missing key${want.length > 1 ? "s" : ""}: ${want.join(", ")} (see the example's data.json).`); }
    return { data: errors.length ? null : data, rows: Array.isArray(data) ? data.length : 1, format: "json", errors, warnings };
  }
  if (!Array.isArray(example)) return { data: null, rows: 0, format: "csv", errors: [`${meta.id}'s data isn't a flat list of rows, so CSV can't fill it. Paste JSON in the shape of its data.json.`], warnings };
  const parsed = (src.split("\n")[0].includes("\t") ? tsvParse : csvParse)(src);
  const missing = rowFields.filter((k) => !parsed.columns.includes(k));
  if (missing.length) errors.push(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. The columns are: ${rowFields.join(", ")}.`);
  const ex = example[0] as Record<string, unknown> | undefined;
  const rows = parsed.map((r) => { const o: Record<string, unknown> = {}; for (const k of parsed.columns) { const v = r[k] ?? "", t = types[k];
    o[k] = (NUMERIC.has(t) || typeof ex?.[k] === "number") && v !== "" && !Number.isNaN(+v) ? +v : v; } return o; });
  if (!missing.length) checkRows(rows, rowFields, types, errors, warnings);
  return { data: errors.length ? null : rows, rows: rows.length, format: "csv", errors, warnings };
}

function checkRows(rows: Record<string, unknown>[], fields: string[], types: Record<string, string>, errors: string[], warnings: string[]) {
  if (!rows.length) { errors.push("No rows."); return; }
  const bad: string[] = [];
  rows.forEach((r, i) => {
    if (!r || typeof r !== "object") { bad.push(`row ${i + 1} is not an object`); return; }
    for (const k of fields) {
      if (!(k in r) || r[k] === "" || r[k] == null) bad.push(`row ${i + 1}: ${k} is empty`);
      else if (NUMERIC.has(types[k]) && typeof r[k] !== "number") bad.push(`row ${i + 1}: ${k} should be a number, not "${r[k]}"`);
    }
  });
  if (bad.length) errors.push(...bad.slice(0, 5), ...(bad.length > 5 ? [`and ${bad.length - 5} more`] : []));
  if (rows.length > 500) warnings.push(`${rows.length} rows: the chart may get crowded.`);
}

/** Rows as CSV, to save next to look.json for `--data rows.csv`. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))], cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
