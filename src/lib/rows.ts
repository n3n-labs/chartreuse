// Your own data for a chart, pasted as CSV or JSON (the Studio): parsed and checked against the chart's fields
// (meta.fields) and the example's shape (data.json). Stays in the browser. The CLI's --data does the same in cli/render.mjs.
import { csvParse, tsvParse } from "d3";
import type { ChartMeta } from "./types";
import { adaptKeys } from "../../cli/fields.mjs";
import { checkData } from "../../cli/validate.mjs";

export type Parsed = { data: unknown; rows: number; format: "csv" | "json"; errors: string[]; warnings: string[] };

const NUMERIC = new Set(["number", "year"]);

/** Parse pasted text (CSV, TSV or JSON) for `meta`'s chart, whose example data is `example`. Keys may have any names: they
 * are matched to the chart's (cli/fields.mjs), then checked like `render --data` (cli/validate.mjs). */
export function parseRows(text: string, meta: Pick<ChartMeta, "id" | "fields">, example: unknown): Parsed {
  const src = text.replace(/^\uFEFF/, "").trim(), warnings: string[] = [];
  if (!src) return { data: null, rows: 0, format: "csv", errors: ["Paste rows first: CSV with a header line, or JSON."], warnings };
  let data: unknown, format: Parsed["format"] = "json";
  if (/^[[{]/.test(src)) {
    try { data = JSON.parse(src); } catch (e) { return { data: null, rows: 0, format, errors: [`Not valid JSON: ${(e as Error).message}`], warnings }; }
  } else {
    format = "csv";
    if (!Array.isArray(example)) return { data: null, rows: 0, format, errors: [`${meta.id}'s data isn't a flat list of rows, so CSV can't fill it. Paste JSON in the shape of its data.json.`], warnings };
    const parsed = (src.split("\n")[0].includes("\t") ? tsvParse : csvParse)(src), types = Object.fromEntries(meta.fields.map((f) => [f.name, f.type]));
    const num = (v: string) => v !== "" && !Number.isNaN(+v), ex = example[0] as Record<string, unknown> | undefined;
    // a column is numeric when the chart's same-named field is, or when every value in it is a number
    const numeric = new Set(parsed.columns.filter((k) => NUMERIC.has(types[k]) || typeof ex?.[k] === "number" || (parsed.some((r) => r[k]) && parsed.every((r) => !r[k] || num(r[k]!)))));
    data = parsed.map((r) => Object.fromEntries(parsed.columns.map((k) => { const v = r[k] ?? ""; return [k, numeric.has(k) && num(v) ? +v : v]; })));
  }
  const a = adaptKeys(data, example, meta);
  if (a.problems.length) return { data: null, rows: 0, format, errors: a.problems, warnings };
  if (a.renamed.length) warnings.push(`Matched your keys to the chart's: ${a.renamed.join(", ")}.`);
  const errors = checkData(a.data, example, meta as ChartMeta);
  const rows = Array.isArray(a.data) ? a.data.length : 1;
  if (rows > 500) warnings.push(`${rows} rows: the chart may get crowded.`);
  return { data: errors.length ? null : a.data, rows, format, errors, warnings };
}

/** Rows as CSV, to save next to look.json for `--data rows.csv`. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))], cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
