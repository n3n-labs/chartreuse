// Profile a data sample so an agent, the matcher or the /charts search box knows its shape: field types, cardinality,
// whether it sums to a whole. Runs anywhere (MCP server and browser): no Node or DOM APIs.
export type Profile = { rows: number; fields: { name: string; type: string; distinct: number; min?: number; max?: number; step?: "month" | "day" }[]; sumsToWhole: boolean; families: string[]; cues: string[] };

const MONTHS = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?( \d{2,4})?$/i;
// "1,200", "$40", "35%" read as numbers; a blank does not
const num = (v: unknown) => { const s = String(v).trim().replace(/^[$£€¥]|%$/g, "").replace(/(\d),(?=\d{3}\b)/g, "$1"); return s === "" ? NaN : Number(s); };
const NUM_LIST = /^[\s$£€¥]*-?[\d.,]+%?(?:[\s,;]+[$£€¥]?-?[\d.,]+%?)+\s*$/;
const isNumList = (s: string) => NUM_LIST.test(s) && !/[a-z]/i.test(s);

function parse(sample: string): Record<string, unknown>[] {
  const s = sample.trim();
  if (s.startsWith("[") || s.startsWith("{")) { const j = JSON.parse(s); const rows = Array.isArray(j) ? j : Array.isArray(j.rows) ? j.rows : [j]; return rows.map((r: unknown) => (r && typeof r === "object" ? r : { value: r })) as Record<string, unknown>[]; }
  // a bare list of numbers, on one line or one per line: one "value" field
  if (isNumList(s)) return (/[\s;]/.test(s) ? s.split(/[\s;]+/) : s.split(",")).map((v) => v.replace(/^,|,$/g, "")).filter(Boolean).map((v) => ({ value: v }));
  const lines = s.split(/\r?\n/).filter((l) => l.trim()), sep = lines[0].includes("\t") ? "\t" : lines[0].includes(";") && !lines[0].includes(",") ? ";" : ",";
  const head = lines[0].split(sep).map((h) => h.trim());
  return lines.slice(1).map((l) => Object.fromEntries(l.split(sep).map((v, i) => [head[i] ?? `col${i + 1}`, v.trim()])));
}

// Does this text look like data rather than words? JSON, three or more rows with a shared separator, or a list of numbers.
export function looksLikeData(text: string): boolean {
  const s = text.trim(); if (!s) return false;
  if (/^[[{]/.test(s)) { try { JSON.parse(s); return true; } catch { return false; } }
  if (isNumList(s)) return s.split(/[\s,;]+/).filter(Boolean).length >= 3;
  const lines = s.split(/\r?\n/).filter((l) => l.trim()); if (lines.length < 3) return false;
  return ["\t", ",", ";"].some((sep) => { const n = lines[0].split(sep).length; return n >= 2 && lines.every((l) => l.split(sep).length === n); });
}

const PLACES = /^(afghanistan|albania|algeria|argentina|australia|austria|bangladesh|belgium|brazil|canada|chile|china|colombia|denmark|egypt|ethiopia|finland|france|germany|ghana|greece|india|indonesia|iran|iraq|ireland|israel|italy|japan|kenya|mexico|morocco|netherlands|new zealand|nigeria|norway|pakistan|peru|philippines|poland|portugal|russia|saudi arabia|south africa|south korea|spain|sweden|switzerland|thailand|turkey|uganda|ukraine|united kingdom|united states|vietnam|world|africa|asia|europe|oceania|[a-z]{3})$/i;

export function profile(sample: string): Profile {
  const rows = parse(sample); const names = Object.keys(rows[0] ?? {});
  const fields = names.map((name) => {
    const vals = rows.map((r) => r[name]).filter((v) => v !== "" && v != null), nums = vals.map(num).filter((n) => !Number.isNaN(n));
    const distinct = new Set(vals.map(String)).size; let type = "category", step: "month" | "day" | undefined;
    if (/^(year|yr)$/i.test(name) || (nums.length === vals.length && nums.every((n) => Number.isInteger(n) && n > 1700 && n < 2200))) type = "year";
    else if (vals.length && vals.every((v) => /^\d{4}-\d{2}(-\d{2})?/.test(String(v)))) { type = "date"; step = vals.every((v) => /^\d{4}-\d{2}$/.test(String(v))) ? "month" : "day"; }
    else if (vals.length && vals.every((v) => MONTHS.test(String(v).trim()))) { type = "date"; step = "month"; }
    else if (nums.length === vals.length && vals.length) type = "number";
    else if (/country|region|state|city|place|entity/i.test(name) || vals.filter((v) => PLACES.test(String(v))).length > vals.length / 2) type = "place";
    else if (vals.some((v) => String(v).split(" ").length > 6)) type = "text";
    return { name, type, distinct, ...(step ? { step } : {}), ...(type === "number" ? { min: Math.min(...nums), max: Math.max(...nums) } : {}) };
  });
  const numF = fields.filter((f) => f.type === "number"), cats = fields.filter((f) => f.type === "category" || f.type === "place"), time = fields.some((f) => f.type === "year" || f.type === "date");
  const total = numF.length === 1 ? rows.reduce((s, r) => s + (num(r[numF[0].name]) || 0), 0) : 0, sumsToWhole = numF.length === 1 && !time && (Math.abs(total - 100) < 1.5 || Math.abs(total - 1) < 0.02);
  const families: string[] = [], cues: string[] = [];
  if (time) { families.push("time"); cues.push("over time"); }
  if (sumsToWhole) { families.push("parts"); cues.push("share of a whole"); }
  if (fields.some((f) => f.type === "place")) { families.push("maps"); cues.push("countries map"); }
  if (numF.length >= 2 && !time) { families.push("relationships"); cues.push("relationship between measures"); }
  if (numF.length === 2 && cats.length >= 1) { families.push("compare"); cues.push("before and after"); }
  if (numF.length >= 1 && cats.length >= 1) { families.push("compare"); cues.push("compare values"); }
  if (numF.length === 1 && cats.length === 0 && !time && rows.length > 20) { families.push("spread"); cues.push("distribution"); }
  if (numF.length === 1 && cats.length === 0 && !time && !sumsToWhole && rows.length <= 20) { families.push("compare"); cues.push("compare values"); }
  if (fields.some((f) => f.type === "text")) { families.push("text"); cues.push("words text"); }
  if (/from|source/i.test(names.join()) && /to|target/i.test(names.join())) { families.push("flow"); cues.push("flow from to"); }
  if (numF.some((f) => (f.max ?? 0) / Math.max(1e-9, Math.abs(f.min ?? 1)) > 1000)) { families.push("scale"); cues.push("scale orders of magnitude"); }
  return { rows: rows.length, fields, sumsToWhole, families: [...new Set(families)], cues };
}

// The profile in everyday words, for the line above the results: "amounts for 12 items over 5 years".
export function describe(p: Profile): string {
  const numF = p.fields.filter((f) => f.type === "number"), t = p.fields.find((f) => f.type === "year" || f.type === "date");
  const place = p.fields.find((f) => f.type === "place"), cat = p.fields.find((f) => f.type === "category");
  const what = numF.length === 1 && numF[0].name !== "value" ? numF[0].name.toLowerCase() : numF.length > 1 ? `${numF.length} measures` : "amounts";
  const unit = t ? (t.type === "year" ? "year" : t.step === "month" ? "month" : "date") : "", n = t?.distinct ?? 0;
  const span = t ? ` over ${n} ${unit}${n === 1 ? "" : "s"}` : "";
  if (p.fields.some((f) => f.type === "text")) return `${p.rows} pieces of text`;
  if (p.sumsToWhole) return `${p.rows} shares that add up to a whole`;
  if (place) return `${what} for ${place.distinct} places${span}`;
  if (cat) return `${what} for ${cat.distinct} items${span}`;
  if (t) return `${what}${span}`;
  return numF.length ? `${p.rows} numbers` : `${p.rows} rows`;
}
