// Any chart's data as plain tables, for the Table view (ChartFrame, mount()) and the static pages agents read.
// Built from data.json alone (meta.fields only for names), so it works for all 200 shapes:
//   rows of records ........................ one row each; nested lists of records are spread out, the parent's
//                                            values repeated ({year, parts:[{country, objects}]} → year, country, objects)
//   a list of numbers inside each record ... laid against the matching top-level list (years, months, sources):
//                                            columns when there are up to 16, otherwise one row per step
//   trees ({name, children}) ............... one row per node, with its group path
//   matrices next to label lists ........... a labelled grid (chord, adjacency)
//   loose numbers at the top level ......... the "context" line above the table (year 2023 · world 8.1 billion)
// No DOM and no runtime imports: tests and scripts/pages.ts use it in Node.
import type { ChartMeta } from "./types";

export type Col = { key: string; label: string; num: boolean; year: boolean };
export type Table = { name: string; cols: Col[]; rows: unknown[][]; total: number };
export type Tables = { tables: Table[]; context: { label: string; value: unknown; year: boolean }[] };
type Row = Record<string, unknown>;
type Fmt = (v: number, unit?: string) => string;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isScalar = (v: unknown) => v == null || typeof v === "string" || typeof v === "number" || typeof v === "boolean";
const some = <T>(a: T[]) => (a.length > 60 ? a.slice(0, 60) : a);
const isRecArr = (v: unknown): v is Row[] => Array.isArray(v) && v.length > 0 && some(v).every(isObj);
const isScalarArr = (v: unknown): v is (string | number)[] => Array.isArray(v) && v.length > 0 && some(v).every(isScalar);
const isMatrix = (v: unknown): v is unknown[][] => Array.isArray(v) && v.length > 0 && some(v).every((r) => isScalarArr(r));
const isForest = (v: unknown): boolean => isRecArr(v) && v.some((n) => Array.isArray(n.children) && (n.children as unknown[]).length > 0);
const isTree = (v: unknown): v is Row => isObj(v) && Array.isArray(v.children);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARISH = /^(year|decade|cycle|start year|end year|first year|last year)$/i;
const W = "\u00a7"; // marks a step column ("§1990") so number-like keys keep their place; dropped from the label

/** "perPerson" → "Per person", "countries" → "Countries", "y2024" stays. */
export function human(k: string) {
  if (/^y\d{4}$/.test(k)) return k.slice(1); // y1950 → 1950
  const s = k.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();
  if (!s) return k;
  const words = s.split(" ").map((w, i) => (/^[A-Z0-9]{2,}$/.test(w) ? w : i ? w.toLowerCase() : w));
  return words.join(" ").replace(/^./, (c) => c.toUpperCase());
}
const singular = (k: string) => human(k.replace(/ies$/, "y").replace(/(ss|ch|sh|x)es$/, "$1").replace(/([^s])s$/, "$1"));

type Ax = Record<string, (string | number)[]>; // top-level label lists, used to name the steps of nested number lists

function axisFor(axes: Ax, len: number, used: Set<string>): [string, (string | number)[]] | null {
  const hits = Object.entries(axes).filter(([, a]) => a.length === len);
  if (!hits.length) return null;
  const best = hits.find(([k]) => /year|month|date|decade|day|week|time/i.test(k)) ?? hits[0];
  used.add(best[0]);
  return best;
}

// one record's own values: scalars as they are, small objects one level down, lists of words joined
function own(r: Row, prefix = ""): Row {
  const o: Row = {};
  for (const [k, v] of Object.entries(r)) {
    const key = prefix ? `${prefix} ${k}` : k;
    if (isScalar(v)) o[key] = v;
    else if (isObj(v) && !isTree(v)) { for (const [k2, v2] of Object.entries(v)) o[`${key} ${k2}`] = isScalar(v2) ? v2 : Array.isArray(v2) && v2.every(isScalar) ? v2.join(", ") : JSON.stringify(v2); }
    else if (Array.isArray(v) && v.length && v.every((x) => typeof x === "string")) o[key] = v.join(", ");
    else if (Array.isArray(v) && !v.length) o[key] = "";
  }
  return o;
}

function records(rows: Row[], axes: Ax, used: Set<string>, meta?: ChartMeta): Row[] {
  if (isForest(rows)) return forest(rows, meta);
  const out: Row[] = [];
  for (const r of rows) {
    const base = own(r);
    const nested = Object.entries(r).filter(([, v]) => isRecArr(v));
    const series = Object.entries(r).filter(([, v]) => Array.isArray(v) && v.length > 0 && some(v as unknown[]).every((x) => typeof x === "number" || x == null)) as [string, number[]][];
    const objs = Object.entries(r).filter(([, v]) => Array.isArray(v) && v.length > 0 && !isRecArr(v) && some(v as unknown[]).every((x) => isScalarArr(x)));
    if (nested.length) {
      // spread the first nested list of records; parent values repeat on each child row
      const [k, kids] = nested[0];
      for (const c of records(kids as Row[], axes, used, meta)) {
        const row: Row = { ...base };
        for (const [ck, cv] of Object.entries(c)) row[ck in base ? `${k} ${ck}` : ck] = cv;
        out.push(row);
      }
      continue;
    }
    if (series.length) {
      const len = series[0][1].length, same = series.filter(([, v]) => v.length === len);
      const ax = axisFor(axes, len, used);
      const labels: (string | number)[] = ax ? ax[1] : len === 12 && same.some(([k]) => /month/i.test(k + " " + fieldText(meta, k))) ? MONTHS : Array.from({ length: len }, (_, i) => i + 1);
      const axLabel = ax ? singular(ax[0]) : len === 12 && labels === MONTHS ? "Month" : same.length === 1 ? singular(same[0][0]) : "Step";
      if (same.length === 1 && len <= 16) { // wide: one column per step
        const row: Row = { ...base }; const [k, v] = same[0];
        labels.forEach((l, i) => (row[Object.keys(base).length ? W + l : `${human(k)} ${l}`] = v[i]));
        out.push(row);
      } else { // long: one row per step
        for (let i = 0; i < len; i++) { const row: Row = { ...base, [axLabel]: labels[i] }; for (const [k, v] of same) row[k === axLabel.toLowerCase() ? `${k} value` : k] = v[i]; out.push(row); }
      }
      continue;
    }
    if (objs.length) { const [k, v] = objs[0]; (v as unknown[][]).forEach((x) => out.push({ ...base, [k]: x.join(", ") })); continue; }
    out.push(base);
  }
  return out;
}

function forest(nodes: Row[], meta?: ChartMeta, path: string[] = [], out: Row[] = []): Row[] {
  for (const n of nodes) {
    const name = n.name ?? n.id ?? n.label;
    if (name != null) { const { children: _c, name: _n, ...rest } = n;
      for (const o of records([rest], {}, new Set(), meta)) out.push({ Group: path.join(" › "), Name: name, ...o }); }
    if (Array.isArray(n.children)) forest(n.children as Row[], meta, name != null ? [...path, String(name)] : path, out);
  }
  return out;
}

function fieldText(meta: ChartMeta | undefined, key: string) {
  const f = meta?.fields?.find((x) => x.name === key || x.name.endsWith(`.${key}`) || x.name.endsWith(`[].${key}`));
  return f ? `${f.name} ${f.description}` : "";
}

// names for the columns of a list of lists: a sibling list of names (cols, columns), meta.fields ("rows[0]", "sentences[][1] words"), or "Column n"
function colNames(meta: ChartMeta | undefined, key: string, n: number, sib: Ax): string[] {
  const names = Object.entries(sib).find(([k, a]) => /^(cols|columns|headers|fields)$/i.test(k) && a.length === n);
  if (names) return names[1].map(String);
  const f = meta?.fields?.find((x) => x.name === key), list = f?.description.match(/\[([^\]]+)\]/)?.[1].split(",").map((x) => x.split(/\s\d|=/)[0].trim()).filter(Boolean);
  if (list && list.length === n) return list.map(human);
  if (n === 12 && /month/i.test(key + " " + (f?.description ?? ""))) return MONTHS;
  return Array.from({ length: n }, (_, i) => {
    const f = meta?.fields?.find((x) => x.name.includes(`[${i}]`) && (x.name.startsWith(key) || x.name.startsWith("[")));
    if (!f) return `Column ${i + 1}`;
    const after = f.name.split(`[${i}]`)[1]?.trim(); if (after) return human(after);
    const d = f.description.split(/[,;(:]/)[0].trim().split(" ").slice(0, 3).join(" ");
    return d.length > 2 ? human(d) : `Column ${i + 1}`;
  });
}

function toTable(name: string, rows: Row[], meta?: ChartMeta, max = Infinity): Table {
  const keys: string[] = []; const seen = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); keys.push(k); }
  const types = new Map((meta?.fields ?? []).map((f) => [f.name.replace(/.*[.\]]\s*/, "").trim(), f.type]));
  // codes and ids (004, AFG) go last, so the name and the values lead, on a phone too
  const idish = (k: string) => types.get(k) === "id" || /^(id|code|iso\d?|iso_?a\d|hip)$/i.test(k);
  const live = keys.filter((k) => rows.some((r) => r[k] != null && r[k] !== "")).sort((a, b) => +idish(a) - +idish(b));
  const cols: Col[] = live.map((k) => {
    const vals = rows.map((r) => r[k]).filter((v) => v != null && v !== "");
    const num = vals.length > 0 && vals.every((v) => typeof v === "number");
    const year = num && (YEARISH.test(k) || types.get(k) === "year" || (/year/i.test(k) && vals.every((v) => Number.isInteger(v) && (v as number) > 1000 && (v as number) < 3000)));
    const id = types.get(k) === "id";
    return { key: k, label: k.startsWith(W) ? k.slice(1) : /^[A-Z]/.test(k) ? k : human(k), num: num && !id, year };
  });
  return { name, cols, rows: rows.slice(0, max).map((r) => live.map((k) => r[k] ?? "")), total: rows.length };
}

/** The chart's data as tables. `max` caps the rows kept per table (the total stays in `total`). */
export function toTables(data: unknown, meta?: ChartMeta, max = 2000): Tables {
  const tables: Table[] = [], context: Tables["context"] = [], used = new Set<string>();
  const ctxAdd = (label: string, v: unknown) => { if (isScalar(v) && v !== "" && v != null) context.push({ label: human(label), value: v, year: typeof v === "number" && YEARISH.test(label) }); };
  const add = (name: string, rows: Row[]) => { if (rows.length) tables.push(toTable(name, rows, meta, max)); };

  if (Array.isArray(data)) {
    if (isRecArr(data)) add("", records(data, {}, used, meta));
    else if (isMatrix(data)) { const n = Math.max(...some(data).map((r) => r.length)), names = colNames(meta, "", n, {});
      add("", data.map((r) => Object.fromEntries(names.map((c, i) => [c, r[i]])))); }
    else if (data.every((g) => isRecArr(g))) { // list of lists of records (one list per month, say)
      const lab = meta?.fields?.[0]?.name.match(/^\[(\w+)\]/)?.[1];
      const lbl = lab ? human(lab) : "Group", labels = lab && /month/i.test(lab) && data.length === 12 ? MONTHS : null;
      add("", (data as Row[][]).flatMap((g, i) => records(g, {}, used, meta).map((r) => ({ [lbl]: labels ? labels[i] : i + 1, ...r })))); }
    else if (isScalarArr(data)) add("", data.map((v) => ({ Value: v })));
    return { tables, context };
  }
  if (!isObj(data)) return { tables, context };
  if (isTree(data)) {
    for (const [k, v] of Object.entries(data)) if (k !== "children" && k !== "name") ctxAdd(k, v);
    add("", forest(data.children as Row[], meta));
    return { tables, context };
  }
  // top-level label lists: years, sources, groups...
  const axes: Ax = {};
  for (const [k, v] of Object.entries(data)) if (isScalarArr(v)) axes[k] = v;

  const entries = Object.entries(data);
  // an object whose every value is a list of records with the same fields: one table with a group column
  if (entries.length > 1 && entries.every(([, v]) => isRecArr(v)) && new Set(entries.map(([, v]) => Object.keys((v as Row[])[0]).join())).size === 1) {
    add("", entries.flatMap(([g, v]) => records(v as Row[], axes, used, meta).map((r) => ({ Group: g, ...r }))));
    return { tables, context };
  }
  // {before: {name, text}, after: {name, text}}: one row each
  if (entries.length > 1 && entries.every(([, v]) => isObj(v) && !isTree(v) && Object.values(v).every(isScalar)) && new Set(entries.map(([, v]) => Object.keys(v as Row).join())).size === 1) {
    add("", entries.map(([g, v]) => ({ Group: human(g), ...(v as Row) })));
    return { tables, context };
  }
  for (const [k, v] of entries) {
    if (isForest(v)) add(k, forest(v as Row[], meta));
    else if (isRecArr(v)) add(k, records(v, axes, used, meta));
    else if (isTree(v)) add(k, forest([v], meta));
    else if (isMatrix(v)) {
      const n = Math.max(...some(v).map((r) => r.length));
      const rowLab = Object.entries(axes).find(([a, xs]) => a !== k && xs.length === v.length && typeof xs[0] === "string" && !used.has(a) && (n !== v.length || true));
      const colLab = Object.entries(axes).find(([a, xs]) => a !== k && xs.length === n && typeof xs[0] === "string" && (n === v.length ? true : a !== rowLab?.[0]));
      if (rowLab && colLab) { // a labelled grid
        used.add(rowLab[0]); used.add(colLab[0]);
        add(k, v.map((r, i) => ({ [singular(rowLab[0]) === singular(colLab[0]) ? "From" : singular(rowLab[0])]: rowLab[1][i], ...Object.fromEntries(colLab[1].map((c, j) => [String(c), r[j]])) })));
      } else { const names = colNames(meta, k, n, axes); for (const a of Object.keys(axes)) if (/^(cols|columns|headers|fields)$/i.test(a) && axes[a].length === n) used.add(a);
        add(k, v.map((r) => Object.fromEntries(names.map((c, i) => [c, r[i]])))); }
    } else if (isObj(v)) {
      const vals = Object.values(v);
      if (vals.length > 1 && vals.every((x) => isRecArr(x))) { // hits: {creature: [...], monster: [...]}
        const ph = meta?.fields?.map((f) => f.name.match(new RegExp(`^${k}\\.<(\\w+)>`))?.[1]).find(Boolean);
        const first = Object.keys((vals[0] as Row[])[0]), lbl = ph && !first.includes(ph) ? human(ph) : "Group";
        add(k, Object.entries(v).flatMap(([g, rows]) => records(rows as Row[], axes, used, meta).map((r) => ({ [lbl]: g, ...r }))));
      } else if (vals.length > 3 && vals.every((x) => isScalarArr(x))) { // {Jeju: [lon, lat], ...}
        const n = Math.max(...vals.map((x) => (x as unknown[]).length));
        add(k, Object.entries(v).map(([g, xs]) => ({ Name: g, ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`${singular(k)} ${i + 1}`, (xs as unknown[])[i]])) })));
      } else for (const [k2, v2] of Object.entries(own(v as Row, k))) ctxAdd(k2, v2);
    } else ctxAdd(k, v);
  }
  // label lists nobody used: short ones read as context, long ones (a list of readings) become their own table
  for (const [k, v] of Object.entries(axes)) {
    if (used.has(k)) continue;
    if (v.length <= 12 && !tables.length) ctxAdd(k, v.join(", "));
    else if (v.length <= 12) ctxAdd(k, v.join(", "));
    else add(k, v.map((x) => ({ [singular(k)]: x })));
  }
  return { tables, context };
}

export const esc = (s: unknown) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function cell(v: unknown, c: Col, fmt: Fmt) {
  if (v == null || v === "") return "";
  if (typeof v === "number") return c.year ? String(v) : fmt(v);
  return String(v);
}

/** The tables as HTML: <table> with a caption, column headers, row headers when the first column names the row. */
export function tableHtml(t: Tables, caption: string, fmt: Fmt, opts: { more?: string } = {}) {
  const ctx = t.context.length ? `<p class="cr-table-note">${t.context.map((c) => `${esc(c.label)}: <span>${esc(typeof c.value === "number" ? (c.year ? String(c.value) : fmt(c.value)) : c.value)}</span>`).join(" · ")}</p>` : "";
  if (!t.tables.length) return `${ctx}<p class="cr-table-note">This chart's data has no rows to list.</p>`;
  return ctx + t.tables.map((tb) => {
    const rowHead = tb.cols.length > 1 && !tb.cols[0].num;
    const head = `<thead><tr>${tb.cols.map((c) => `<th scope="col"${c.num ? ` class="n"` : ""}>${esc(c.label)}</th>`).join("")}</tr></thead>`;
    const body = tb.rows.map((r) => `<tr>${r.map((v, i) => { const c = tb.cols[i], tag = i === 0 && rowHead ? `th scope="row"` : "td", end = i === 0 && rowHead ? "th" : "td";
      const x = cell(v, c, fmt); return `<${tag}${c.num ? ` class="n"` : x.length > 40 ? ` class="t"` : ""}>${esc(x)}</${end}>`; }).join("")}</tr>`).join("");
    const cut = tb.total > tb.rows.length ? `<p class="cr-table-note">The first ${fmt(tb.rows.length)} of ${fmt(tb.total)} rows.${opts.more ? ` <a href="${esc(opts.more)}">All the data</a>` : ""}</p>` : "";
    const cap = `${esc(caption)}${tb.name && t.tables.length > 1 ? ` <span>(${esc(human(tb.name))})</span>` : ""}`;
    return `<table><caption>${cap}</caption>${head}<tbody>${body}</tbody></table>${cut}`;
  }).join("");
}

/** "Our World in Data (Global Carbon Budget)" → "Our World in Data". */
export const shortPublisher = (p: string) => p.split(/\s[(]|[,;]\s/)[0].trim();
