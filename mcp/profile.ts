// Profile a data sample so an agent (or the matcher) knows its shape: field types, cardinality, whether it sums to a whole.
export type Profile = { rows: number; fields: { name: string; type: string; distinct: number; min?: number; max?: number }[]; sumsToWhole: boolean; families: string[]; cues: string[] };

function parse(sample: string): Record<string, unknown>[] {
  const s = sample.trim();
  if (s.startsWith("[") || s.startsWith("{")) { const j = JSON.parse(s); return Array.isArray(j) ? j : Array.isArray(j.rows) ? j.rows : [j]; }
  const lines = s.split(/\r?\n/).filter(Boolean), head = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((l) => Object.fromEntries(l.split(",").map((v, i) => [head[i], v.trim()])));
}
const PLACES = /^(afghanistan|albania|algeria|argentina|australia|austria|bangladesh|belgium|brazil|canada|chile|china|colombia|denmark|egypt|ethiopia|finland|france|germany|ghana|greece|india|indonesia|iran|iraq|ireland|israel|italy|japan|kenya|mexico|morocco|netherlands|new zealand|nigeria|norway|pakistan|peru|philippines|poland|portugal|russia|saudi arabia|south africa|south korea|spain|sweden|switzerland|thailand|turkey|uganda|ukraine|united kingdom|united states|vietnam|world|africa|asia|europe|oceania|[a-z]{3})$/i;

export function profile(sample: string): Profile {
  const rows = parse(sample); const names = Object.keys(rows[0] ?? {});
  const fields = names.map((name) => {
    const vals = rows.map((r) => r[name]).filter((v) => v !== "" && v != null), nums = vals.map(Number).filter((n) => !Number.isNaN(n));
    const distinct = new Set(vals.map(String)).size; let type = "category";
    if (/^(year|yr)$/i.test(name) || (nums.length === vals.length && nums.every((n) => Number.isInteger(n) && n > 1700 && n < 2200))) type = "year";
    else if (vals.every((v) => /^\d{4}-\d{2}(-\d{2})?/.test(String(v)))) type = "date";
    else if (nums.length === vals.length && vals.length) type = "number";
    else if (/country|region|state|city|place|entity/i.test(name) || vals.filter((v) => PLACES.test(String(v))).length > vals.length / 2) type = "place";
    else if (vals.some((v) => String(v).split(" ").length > 6)) type = "text";
    return { name, type, distinct, ...(type === "number" ? { min: Math.min(...nums), max: Math.max(...nums) } : {}) };
  });
  const numF = fields.filter((f) => f.type === "number"), cats = fields.filter((f) => f.type === "category" || f.type === "place"), time = fields.some((f) => f.type === "year" || f.type === "date");
  const total = numF.length === 1 ? rows.reduce((s, r) => s + Number(r[numF[0].name] || 0), 0) : 0, sumsToWhole = numF.length === 1 && (Math.abs(total - 100) < 1.5 || Math.abs(total - 1) < 0.02);
  const families: string[] = [], cues: string[] = [];
  if (time) { families.push("time"); cues.push("over time"); }
  if (sumsToWhole) { families.push("parts"); cues.push("share of a whole"); }
  if (fields.some((f) => f.type === "place")) { families.push("maps"); cues.push("countries map"); }
  if (numF.length >= 2 && !time) { families.push("relationships"); cues.push("relationship between measures"); }
  if (numF.length === 2 && cats.length >= 1) { families.push("compare"); cues.push("before and after"); }
  if (numF.length >= 1 && cats.length >= 1) { families.push("compare"); cues.push("compare values"); }
  if (numF.length === 1 && cats.length === 0 && !time && rows.length > 20) { families.push("spread"); cues.push("distribution"); }
  if (fields.some((f) => f.type === "text")) { families.push("text"); cues.push("words text"); }
  if (/from|source/i.test(names.join()) && /to|target/i.test(names.join())) { families.push("flow"); cues.push("flow from to"); }
  if (numF.some((f) => (f.max ?? 0) / Math.max(1e-9, Math.abs(f.min ?? 1)) > 1000)) { families.push("scale"); cues.push("scale orders of magnitude"); }
  return { rows: rows.length, fields, sumsToWhole, families: [...new Set(families)], cues };
}
