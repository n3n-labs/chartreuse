// Chart suggestions for your own rows in the Studio: the rows' shape goes through the same ranking as the MCP's
// suggest_charts (suggest() in search.ts, via profile.ts), then each candidate is checked against the rows with the
// Studio's own check (parseRows), so a suggestion always opens with the rows loaded. All in the browser.
import type { ChartMeta } from "./types";
import { suggest } from "./search.ts";
import { describe } from "./profile.ts";
import { parseRows, readAnyRows } from "./rows.ts";

export type Suggestion = { id: string; name: string; family: string; why: string };
export const MAX_SUGGESTIONS = 5;
const FLAT_FIELD = /^[A-Za-z_$][\w$]*$/;
const SAMPLE_ROWS = 1000; // the profile reads this many rows at most (it counts rows: over 20 numbers reads as a spread)

/** What suggest_charts gets for these rows: no words (the rows say it all) and the rows as a JSON sample. null when the
 * text isn't a list of rows yet (fix it first). */
export function suggestInput(text: string): { need: string; sample: string; rows: number } | null {
  const rows = readAnyRows(text); if (!rows) return null;
  return { need: "", sample: JSON.stringify(rows.slice(0, SAMPLE_ROWS)), rows: rows.length };
}

/** The ranked charts for these rows, best first, without the chart already open; `about` says the rows in plain words. */
export function rankFor(text: string, all: ChartMeta[], current?: string): { about: string; hits: { meta: ChartMeta; why: string }[] } | null {
  const input = suggestInput(text); if (!input) return null;
  const { hits, profile } = suggest(input.need, input.sample, all);
  // flat rows (a table, or JSON with no lists inside) can only fill a chart whose fields are flat too (not series[].values)
  const flat = (JSON.parse(input.sample) as Record<string, unknown>[]).every((r) => Object.values(r).every((v) => v === null || typeof v !== "object"));
  const fits = (m: ChartMeta) => !flat || m.fields.every((f) => FLAT_FIELD.test(f.name));
  return { about: profile ? describe({ ...profile, rows: input.rows }) : "", hits: hits.filter((h) => h.meta.id !== current && fits(h.meta)).map((h) => ({ meta: h.meta, why: h.why })) };
}

// suggest()'s "Because it changes over time" as a card's line; a bare word match says nothing about the rows
const whyLine = (why: string) => (why.startsWith("Because ") ? "Fits because " + why.slice(8) + "." : "Fits the shape of your rows.");

/** Up to `max` charts that fit: ranked, then each checked with the chart's example (load) so the rows read without errors. */
export async function suggestionsFor(text: string, all: ChartMeta[], load: (id: string) => Promise<unknown>, current?: string, max = MAX_SUGGESTIONS, tries = 40):
  Promise<{ about: string; list: Suggestion[] } | null> {
  const ranked = rankFor(text, all, current); if (!ranked) return null;
  const list: Suggestion[] = [];
  for (const h of ranked.hits.slice(0, tries)) {
    if (list.length >= max) break;
    let ok = false; try { ok = parseRows(text, h.meta, await load(h.meta.id)).errors.length === 0; } catch { ok = false; }
    if (ok) list.push({ id: h.meta.id, name: h.meta.name, family: h.meta.family, why: whyLine(h.why) });
  }
  return { about: ranked.about, list };
}
