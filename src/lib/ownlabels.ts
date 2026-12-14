// Your rows get your words. In the Studio, once your own rows are in use, the example's copy (its title, how-to-read line,
// subtitle, note, eyebrow, title underline and callouts, and each field's unit, format and axis words) is replaced with
// plain text from your rows: the title from your column names ("Sold by fruit"), each number's unit from its column's own
// header (only what the header says: "Share (%)" or "share %" reads as a percent, "Price ($)" as dollars, "sold" has no
// unit), and each field's axis words are its column's header as you wrote it. Nothing here is per chart: it reads the
// chart's fields and your rows. The example's own hints (meta.hints) are dropped too, as `render --data` does.
import type { ChartMeta, Field } from "./types";

// the parts of a meta.json drawn as words with the chart: the frame's title and how-to-read line, the subtitle and note
// (pages and tables) and the eyebrow; annotations (title underlines, callouts at the example's points) go too
export const COPY_KEYS = ["title", "subtitle", "howToRead", "note", "eyebrow"] as const;
const LABEL_TYPES = new Set(["category", "text", "place", "date", "year", "id"]);
const SIMPLE = /^[A-Za-z_$][\w$]*$/;
const isObj = (r: unknown): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r);

/** The unit a column's header names, as written: a trailing "(kg)" or "[kg]", or a "%" / "percent" anywhere. "" when none. */
export function unitOf(header: string): string {
  const h = header.trim(), m = h.match(/[([]\s*([^()[\]]{1,16}?)\s*[)\]]\s*$/);
  if (m) return /^(%|percent|pct)$/i.test(m[1]) ? "%" : m[1];
  return /%|\bper ?cent\b|\bpct\b/i.test(h) ? "%" : "";
}

const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : xs.length <= 3 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);
const cap = (s: string) => s.replace(/^\s*\S/, (c) => c.toUpperCase());

/** A title from your column names: the number columns "by" the first label column ("Sold by fruit"); "Your data" when the
 * rows say nothing. `columns`: the chart's key -> your column name; `rows`: your rows (after their keys are matched). */
export function titleFor(meta: Pick<ChartMeta, "fields">, columns: Record<string, string>, rows: unknown): string {
  const first = Array.isArray(rows) ? rows.find(isObj) : undefined;
  const values: string[] = [], labels: string[] = [];
  for (const [k, header] of Object.entries(columns)) {
    if (!header.trim()) continue;
    const f = meta.fields.find((x) => x.name === k), v = first?.[k];
    (f ? LABEL_TYPES.has(f.type) : typeof v !== "number") ? labels.push(header.trim()) : values.push(header.trim());
  }
  const t = values.length ? `${list(values)}${labels.length ? ` by ${labels[0]}` : ""}` : labels[0] ?? "";
  return t ? cap(t) : "Your data";
}

/** A field with your column's words: its header as the axis words, its unit from the header (none if it names none). */
function relabel(f: Field, header: string, rows: unknown): Field {
  const out: Field = { ...f, description: header };
  const num = f.type === "number" || (Array.isArray(rows) && rows.some((r) => isObj(r) && typeof r[f.name] === "number"));
  if (!num || f.fixed) return out; // a position (latitude, rank) keeps its own unit
  const unit = unitOf(header);
  out.unit = f.percentOnly ? "%" : unit;
  if (f.percentOnly || unit === "%") out.format = "percent"; else delete out.format;
  return out;
}

/** What the Studio draws your rows with, over the chart's meta: your words in place of the example's (see the top). `columns`
 * (from parseRows) maps each chart key your rows fill to your column; without it (JSON in the chart's own nested shape) the
 * copy is cleared and the title is "Your data". */
export function ownLabels(meta: ChartMeta, rows: unknown, columns?: Record<string, string> | null): Partial<ChartMeta> {
  const out: Record<string, unknown> = {};
  for (const k of COPY_KEYS) if (k in meta) out[k] = k === "title" || k === "subtitle" || k === "howToRead" ? "" : undefined;
  out.title = columns ? titleFor(meta, columns, rows) : "Your data";
  out.annotations = []; out.hints = {};
  if (columns) out.fields = meta.fields.map((f) => (SIMPLE.test(f.name) && columns[f.name] ? relabel(f, columns[f.name], rows) : f));
  return out as Partial<ChartMeta>;
}

/** The chart's meta with your words (ownLabels) over it. */
export const withOwnLabels = (meta: ChartMeta, rows: unknown, columns?: Record<string, string> | null): ChartMeta => ({ ...meta, ...ownLabels(meta, rows, columns) });
