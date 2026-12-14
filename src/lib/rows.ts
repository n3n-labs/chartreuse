// Your own data for a chart (the Studio), pasted or read from a file as CSV, TSV, JSON or a Markdown table: parsed and checked
// against the chart's fields (meta.fields) and the example's shape (data.json). Stays in the browser. The CLI's --data does
// the same in cli/render.mjs. `errors` keep the CLI's wording; `issues` say the same in plain words for the Studio, with a
// one-click fix where one is obvious (rename a close column, drop empty rows).
import { csvParseRows, dsvFormat, tsvParseRows } from "d3";
import type { ChartMeta } from "./types";
import { adaptKeys } from "../../cli/fields.mjs";
import { checkData } from "../../cli/validate.mjs";

export type Format = "csv" | "tsv" | "ssv" | "markdown" | "json"; // ssv: semicolon-separated
export type Fix = { label: string; kind: "rename"; from: string; to: string } | { label: string; kind: "drop-empty" };
export type Issue = { text: string; fix?: Fix };
// columns: for flat rows, each chart field your rows fill -> your own column name (for the Studio's labels, src/lib/ownlabels.ts)
export type Parsed = { data: unknown; rows: number; format: Format; errors: string[]; warnings: string[]; issues: Issue[]; columns?: Record<string, string> };
type Meta = Pick<ChartMeta, "id" | "fields">;
type Table = { columns: string[]; rows: string[][] };

const NUMERIC = new Set(["number", "year"]);
const SIMPLE = /^[A-Za-z_$][\w$]*$/;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// ---------- reading text into a table ----------
const SEP_CELL = /^\s*:?-{1,}:?\s*$/;
/** Split one Markdown table line into cells: optional pipes at the ends, `\|` is a pipe inside a cell. */
function mdCells(line: string): string[] {
  let s = line.trim(); if (s.startsWith("|")) s = s.slice(1); if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const out: string[] = []; let cur = "";
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (c === "\\" && s[i + 1] === "|") { cur += "|"; i++; } else if (c === "|") { out.push(cur); cur = ""; } else cur += c; }
  out.push(cur); return out;
}
// HTML tags only (a known name; attributes need "="), so "a<b and c>d" stays as it is
const TAG = /<\/?(?:a|b|i|u|s|em|strong|span|code|sup|sub|del|ins|mark|small|kbd|abbr|font|p|div)(?:\s+[\w:-]+=(?:"[^"]*"|'[^']*'|[^\s"'<>]*))*\s*\/?>/gi;
/** A cell's text: bold, italics, code and links stripped to their words (long cells are left as they are). */
function mdText(s: string): string {
  s = s.trim(); if (s.length > 2000) return s;
  return s.replace(/!?\[([^[\]]*)\]\(([^()]*)\)/g, "$1").replace(/<br\s*\/?>/gi, " ").replace(TAG, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/(^|[^\w*])\*([^*]+)\*(?!\w)/g, "$1$2").replace(/(^|[^\w_])_([^_]+)_(?!\w)/g, "$1$2")
    .replace(/~~([^~]+)~~/g, "$1").replace(/`([^`]*)`/g, "$1").trim();
}
const isSep = (line: string) => line.includes("-") && /^[\s|:-]+$/.test(line) && mdCells(line).every((c) => SEP_CELL.test(c));
const isRow = (line: string) => line.includes("|") && line.trim() !== "";

/** Every GFM pipe table in `text`, with the lines it spans (the separator line has as many cells as the header). */
export function markdownTables(text: string): (Table & { start: number; end: number })[] {
  const lines = text.split("\n"), out: (Table & { start: number; end: number })[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!isRow(lines[i]) || !isSep(lines[i + 1])) continue;
    const head = mdCells(lines[i]); if (mdCells(lines[i + 1]).length !== head.length) continue;
    const rows: string[][] = []; let j = i + 2;
    for (; j < lines.length && isRow(lines[j]) && !isSep(lines[j]); j++) rows.push(mdCells(lines[j]).map(mdText));
    out.push({ columns: head.map(mdText), rows, start: i, end: j }); i = j - 1;
  }
  return out;
}
/** The table to use: the one whose header matches most of the chart's fields, else the first. */
function pickTable<T extends Table>(tables: T[], meta: Meta): { table: T; index: number } {
  const want = new Set(meta.fields.map((f) => norm(f.name.split(".").pop()!.replace(/\[\]/g, ""))));
  let best = 0, score = -1;
  tables.forEach((t, i) => { const s = t.columns.filter((c) => want.has(norm(c))).length; if (s > score) { score = s; best = i; } });
  return { table: tables[best], index: best };
}
/** For a Markdown file: the lines of the table to use (so the box shows what was read), and which one it was. */
export function extractTable(text: string, meta: Meta): { text: string; index: number; count: number } | null {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), tables = markdownTables(clean);
  if (!tables.length) return null;
  const { table, index } = pickTable(tables, meta);
  return { text: clean.split("\n").slice(table.start, table.end).join("\n"), index, count: tables.length };
}

const firstLine = (src: string) => src.slice(0, src.indexOf("\n") < 0 ? src.length : src.indexOf("\n"));
function detect(src: string): Format {
  if (/^[[{]/.test(src)) { try { JSON.parse(src); return "json"; } catch { return markdownTables(src).length ? "markdown" : "json"; } }
  if (markdownTables(src).length) return "markdown";
  const l = firstLine(src);
  return l.includes("\t") ? "tsv" : !l.includes(",") && l.includes(";") ? "ssv" : "csv";
}
const SSV = dsvFormat(";");
function readTable(src: string, format: Format, meta: Meta): Table {
  if (format === "markdown") return pickTable(markdownTables(src), meta).table;
  const all = (format === "tsv" ? tsvParseRows : format === "ssv" ? SSV.parseRows : csvParseRows)(src);
  return { columns: (all[0] ?? []).map((c) => c.trim()), rows: all.slice(1) };
}
const emptyRow = (r: string[]) => r.every((c) => (c ?? "").trim() === "");

const PLAIN_NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
/** A number as written in a table: "12", "-3.5", "1e6"; with `tidy`, also "1,234", "45%" and a Unicode minus. Else null. */
export function toNumber(v: string, tidy = true): number | null {
  let s = v.trim().replace(/^\u2212/, "-");
  if (tidy) s = s.replace(/%$/, "").trim();
  if (!s) return null;
  const plain = PLAIN_NUM.test(s) ? s : tidy && /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : null;
  return plain == null || !Number.isFinite(+plain) ? null : +plain;
}

// ---------- writing a table back (after a fix) ----------
function writeTable(t: Table, format: Format): string {
  if (format === "markdown") { const cell = (s: string) => (s ?? "").replace(/\|/g, "\\|");
    return [t.columns, t.columns.map(() => "---"), ...t.rows].map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n") + "\n"; }
  const d = format === "tsv" ? "\t" : format === "ssv" ? ";" : ",", cell = (s: string) => { s = s ?? ""; return d !== "\t" && new RegExp(`["\\n${d}]`).test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [t.columns, ...t.rows].map((r) => r.map(cell).join(d)).join("\n") + "\n";
}
const isObj = (r: unknown): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r);
const emptyObj = (r: unknown) => isObj(r) && Object.values(r).every((v) => v == null || v === "");
/** Apply a one-click fix to the text in the box, in the text's own format. */
export function applyFix(text: string, fix: Fix, meta: Meta): string {
  const src = clean(text), format = detect(src);
  if (format === "json") {
    let data: unknown; try { data = JSON.parse(src); } catch { return text; }
    if (!Array.isArray(data)) return text;
    const out = fix.kind === "drop-empty" ? data.filter((r) => !emptyObj(r))
      : data.map((r) => (isObj(r) ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k === fix.from ? fix.to : k, v])) : r));
    return JSON.stringify(out, null, 2) + "\n";
  }
  const t = readTable(src, format, meta);
  if (fix.kind === "rename") t.columns = t.columns.map((c) => (c === fix.from ? fix.to : c));
  else t.rows = t.rows.filter((r) => !emptyRow(r));
  return writeTable(t, format);
}
const clean = (text: string) => text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();

// ---------- plain-words issues ----------
function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
  return d[b.length];
}
/** Your column that is clearly meant as `field`: same letters ignoring case and spaces, or one or two letters off. */
function closeColumn(field: string, free: string[]): string | undefined {
  const f = norm(field), same = free.filter((c) => norm(c) === f); if (same.length === 1) return same[0];
  const near = free.filter((c) => { const n = norm(c); return n.length >= 2 && f.length >= 2 && n.length < 60 && lev(n, f) <= (f.length > 5 ? 2 : 1); });
  return near.length === 1 ? near[0] : undefined;
}
const cut = (s: string, n = 24) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const showVal = (v: unknown) => (typeof v === "string" ? `"${cut(v)}"` : cut(JSON.stringify(v) ?? String(v)));
/** The CLI's wording, made plain: "row 4, kg: "kg" is "n/a", not a number" → "Row 4, "kg": "n/a" is not a number". */
export function plain(e: string): string {
  let m = e.match(/^row (\d+), ([^:]+): "[^"]+" is (.+), not a number(.*)$/);
  if (m) return `Row ${m[1]}, "${m[2]}": ${m[3] === "nothing" || m[3] === '""' ? "empty" : m[3]} is not a number${m[4]}`;
  if ((m = e.match(/^row (\d+), ([^:]+): missing \(field "[^"]+"\)$/))) return `Row ${m[1]}, "${m[2]}" is missing`;
  if ((m = e.match(/^(.+): which (?:is which )?of your (.+?) keys (.+)\? Pass --field .*$/))) return `Can't tell which of your ${m[2]} columns ${m[3]} is ${m[1]}. Rename your column${m[1].includes(",") ? "s" : ""} to match.`;
  return e.replace(/^\S/, (c) => c.toUpperCase());
}
const MAX_CELL_ISSUES = 50;

/** Parse pasted text (CSV, TSV, semicolon CSV, a Markdown table or JSON) for `meta`'s chart, whose example data is `example`.
 * Keys may have any names: they are matched to the chart's (cli/fields.mjs), then checked like `render --data` (cli/validate.mjs). */
export function parseRows(text: string, meta: Meta, example: unknown): Parsed {
  try { return parse(text, meta, example); } catch (e) {
    const msg = e instanceof RangeError ? "These rows are nested too deeply to read." : `Couldn't read these rows: ${(e as Error)?.message ?? e}`;
    return { data: null, rows: 0, format: "csv", errors: [msg], warnings: [], issues: [{ text: msg }] }; }
}
function parse(text: string, meta: Meta, example: unknown): Parsed {
  const src = clean(text), warnings: string[] = [];
  const fail = (format: Format, errors: string[], issues: Issue[] = errors.map((e) => ({ text: plain(e) }))): Parsed => ({ data: null, rows: 0, format, errors, warnings, issues });
  if (!src) return fail("csv", ["Paste rows first: CSV with a header line, a Markdown table, or JSON."]);
  const format = detect(src), issues: Issue[] = [];
  const text_ = format === "csv" || format === "tsv" || format === "ssv" || format === "markdown";
  let data: unknown, columns: string[] = [], keep: number[] = []; // keep[i]: your row number of the i-th row kept
  const empties: number[] = [];
  if (format === "json") {
    try { data = JSON.parse(src); } catch (e) { return fail(format, [`Not valid JSON: ${(e as Error).message}`]); }
    if (Array.isArray(data)) {
      data.forEach((r, i) => (emptyObj(r) ? empties.push(i + 1) : keep.push(i + 1)));
      const cols = new Set<string>(); for (const r of data.slice(0, 1000)) if (isObj(r)) for (const k of Object.keys(r)) cols.add(k);
      columns = [...cols]; if (empties.length) data = data.filter((r) => !emptyObj(r)); }
  } else {
    const name = format === "markdown" ? "A Markdown table" : "CSV";
    if (!Array.isArray(example)) return fail(format, [`${meta.id}'s data isn't a flat list of rows, so ${name} can't fill it. Paste JSON in the shape of its data.json.`]);
    const t = readTable(src, format, meta); columns = t.columns;
    if (!columns.length || columns.every((c) => !c)) return fail(format, ["The first line needs the column names."]);
    const seen = new Set<string>(), dup = columns.find((c) => { if (c && seen.has(c)) return true; seen.add(c); return false; });
    if (dup) return fail(format, [`Column "${cut(dup, 40)}" is there twice.`]);
    const kept: string[][] = [];
    t.rows.forEach((r, i) => { if (emptyRow(r)) empties.push(i + 1); else { kept.push(r); keep.push(i + 1); } });
    // how each column reads: by the chart's field of that name (any case), else by the example's values, else by its own values
    const ex = example.filter(isObj), byNorm = new Map(meta.fields.map((f) => [norm(f.name), f]));
    const fieldOf = (k: string) => meta.fields.find((f) => f.name === k) ?? byNorm.get(norm(k));
    const exKey = (k: string) => (ex.some((r) => k in r) ? k : Object.keys(ex[0] ?? {}).find((x) => norm(x) === norm(k)));
    const kinds = columns.map((k, ci) => {
      const f = fieldOf(k), ek = exKey(k), vals = ek ? ex.map((r) => r[ek]) : [];
      const exKind = vals.find((v) => v != null) === undefined ? undefined : typeof vals.find((v) => v != null);
      const nullable = ek ? ex.some((r) => r[ek] === null) : false, absent = ek ? ex.some((r) => !(ek in r)) : false;
      const typed = (f && NUMERIC.has(f.type)) || exKind === "number";
      const textual = exKind === "string" || (f && !NUMERIC.has(f.type) && f.type !== "number");
      const kind: "number" | "boolean" | "text" = typed ? "number" : exKind === "boolean" ? "boolean" : textual ? "text"
        : kept.some((r) => (r[ci] ?? "").trim()) && kept.every((r) => !(r[ci] ?? "").trim() || toNumber(r[ci], false) != null) ? "number" : "text";
      return { kind, tidy: !!typed, nullable, absent };
    });
    let tidied = false;
    data = kept.map((r) => { const o: Record<string, unknown> = {};
      columns.forEach((k, ci) => { const v = (r[ci] ?? "").trim(), c = kinds[ci];
        if (v === "" && c.absent) return; // the example leaves this key out of some rows: so do yours
        if (v === "" && c.nullable) { o[k] = null; return; }
        if (c.kind === "number") { const n = toNumber(v, c.tidy); if (n != null && c.tidy && !PLAIN_NUM.test(v)) tidied = true; o[k] = n ?? v; }
        else if (c.kind === "boolean" && (v === "true" || v === "false")) o[k] = v === "true";
        else o[k] = v; });
      return o; });
    if (tidied) warnings.push("Read numbers like 1,234 and 45% as plain numbers (1234, 45).");
    if (format === "markdown") { const n = markdownTables(src).length; if (n > 1) warnings.push(`Used the table whose columns match best (${n} tables in the text).`); }
  }
  const rowNo = (i: number) => keep[i] ?? i + 1; // empty rows are skipped: keep your numbering
  if (empties.length) issues.push({ text: `${empties.length === 1 ? `Row ${empties[0]} is` : `Rows ${empties.slice(0, 4).join(", ")}${empties.length > 4 ? "…" : ""} are`} empty.`, fix: { kind: "drop-empty", label: empties.length === 1 ? "Remove it" : "Remove them" } });

  const a = adaptKeys(data, example, meta);
  const rowsOut = Array.isArray(a.data) ? (a.data as unknown[]) : [];
  const flat = Array.isArray(example) && Array.isArray(a.data) && columns.length > 0 && rowsOut.length > 0;
  // the chart's required columns, for a list of flat rows
  const required = flat ? meta.fields.filter((f) => SIMPLE.test(f.name) && !(f as { series?: boolean }).series && !(f as { optional?: boolean }).optional
    && (example as unknown[]).every((r) => isObj(r) && f.name in r)) : [];
  const have = new Set<string>(); if (flat) for (const r of rowsOut.slice(0, 1000)) if (isObj(r)) for (const k of Object.keys(r)) have.add(k);
  const missing = required.filter((f) => !have.has(f.name));
  if (missing.length) {
    const taken = new Set(required.map((f) => f.name)), free = columns.filter((c) => !taken.has(c) && have.has(c));
    const found = columns.filter(Boolean), list = found.slice(0, 8).map((c) => cut(c, 30)).join(", ") + (found.length > 8 ? `, and ${found.length - 8} more` : "");
    for (const f of missing) { const c = closeColumn(f.name, free);
      issues.push({ text: `Missing column "${f.name}" (found: ${list || "none"}).`, fix: c ? { kind: "rename", from: c, to: f.name, label: `Rename "${cut(c, 30)}" to "${f.name}"` } : undefined }); }
  }
  if (a.problems.length) { if (!missing.length) issues.push(...a.problems.map((e: string) => ({ text: plain(e) }))); return { data: null, rows: 0, format, errors: a.problems, warnings, issues }; }
  if (a.renamed.length) warnings.push(`Matched your columns to the chart's: ${a.renamed.join(", ")}.`);
  const errors: string[] = checkData(a.data, example, meta as ChartMeta);
  let cells = 0;
  if (text_ && flat && !missing.length) { // each cell that should be a number and isn't, by row and column (tables only: JSON is checked as the CLI does)
    const exRows = (example as unknown[]).filter(isObj);
    const nums = required.filter((f) => (NUMERIC.has(f.type) || exRows.some((r) => typeof r[f.name] === "number")) && exRows.every((r) => r[f.name] == null || typeof r[f.name] === "number"));
    const nullable = new Set(nums.filter((f) => exRows.some((r) => r[f.name] === null)).map((f) => f.name));
    rowsOut.forEach((r, i) => { if (!isObj(r)) return; for (const f of nums) { const v = r[f.name];
      if (typeof v === "number" && Number.isFinite(v)) continue; if (v === null && nullable.has(f.name)) continue;
      if (++cells <= MAX_CELL_ISSUES) issues.push({ text: `Row ${rowNo(i)}, "${f.name}": ${v === "" || v == null ? "empty, needs a number" : `${showVal(v)} is not a number`}.` }); } });
    if (cells > MAX_CELL_ISSUES) issues.push({ text: `${cells - MAX_CELL_ISSUES} more cells that aren't numbers.` });
  }
  for (const e of errors) { // the rest of the checks, in plain words (cells and columns are said above already)
    if (flat && ((cells && /not a number|aren't numbers/.test(e)) || (missing.length && /missing \(field/.test(e)))) continue;
    issues.push({ text: plain(e).replace(/^Row (\d+)/, (_, n) => `Row ${rowNo(+n - 1)}`) }); }
  const seenText = new Set<string>(), uniq = issues.filter((x) => (seenText.has(x.text) ? false : (seenText.add(x.text), true)));
  const rows = Array.isArray(a.data) ? a.data.length : 1;
  if (rows > 500) warnings.push(`${rows} rows: the chart may get crowded.`);
  const all = errors.length ? errors : uniq.map((x) => x.text);
  const named: Record<string, string> = {}; // the chart's key -> your column, for every top-level key of your rows
  if (flat) for (const k of have) named[k] = a.keys?.[k] ?? k;
  return { data: all.length ? null : a.data, rows, format, errors: all, warnings, issues: uniq, ...(flat ? { columns: named } : {}) };
}

/** The rows in the text as plain objects, whatever the chart (for chart suggestions): CSV, TSV, semicolon CSV, a Markdown
 * table or a JSON list of objects. null when there are no rows, a column has no name or a name is there twice. */
export function readAnyRows(text: string): Record<string, unknown>[] | null {
  const src = clean(text); if (!src) return null;
  try {
    const format = detect(src);
    if (format === "json") { const d = JSON.parse(src), a = Array.isArray(d) ? d : isObj(d) && Array.isArray(d.rows) ? d.rows : null;
      const rows = a ? (a as unknown[]).filter((r) => !emptyObj(r)) : []; return rows.length && rows.every(isObj) ? (rows as Record<string, unknown>[]) : null; }
    const t = readTable(src, format, { id: "", fields: [] });
    if (!t.columns.length || t.columns.some((c) => !c) || new Set(t.columns).size !== t.columns.length) return null;
    const rows = t.rows.filter((r) => !emptyRow(r)).map((r) => Object.fromEntries(t.columns.map((c, i) => [c, (r[i] ?? "").trim()])));
    return rows.length ? rows : null;
  } catch { return null; }
}

/** Text from a file's bytes: UTF-8, or UTF-16 when it starts with that byte-order mark. null when it isn't text. */
export function decodeText(buf: ArrayBuffer): string | null {
  const b = new Uint8Array(buf);
  const enc = b[0] === 0xff && b[1] === 0xfe ? "utf-16le" : b[0] === 0xfe && b[1] === 0xff ? "utf-16be" : "utf-8";
  let t: string; try { t = new TextDecoder(enc, { fatal: true }).decode(b); } catch { return null; }
  return t.includes("\u0000") ? null : t;
}

/** Rows as CSV, to save next to look.json for `--data rows.csv`. */
export function toCsv(rows: Record<string, unknown>[]): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))], cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
