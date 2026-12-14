// Your data's key names don't have to be the chart's. Before anything checks or draws, adaptKeys() renames your keys to the
// ones the chart reads (its example's, data.json), level by level: keys with the same name stay; the rest pair up by kind
// (number, text, list, object; a year-like number for a year field, a date for a date field), in order. When a pairing is
// a guess between several of your keys, it asks for --field chart=yours instead. Used by `chartreuse render --data` and the
// Studio's pasted data (src/lib/rows.ts).
//
// Series fields (meta.fields[].series): a chart that draws one series per key (stacked-area: coal, gas, …) takes any number
// of keys with any names there; those keys are never renamed.
import { shapeFor } from "./validate.mjs";
const SIMPLE = /^[A-Za-z_$][\w$]*(\[\])?(\.[A-Za-z_$][\w$]*(\[\])?)*$/;
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const yearLike = (v) => Number.isInteger(v) && v >= 1000 && v <= 2999;
const dateLike = (v) => typeof v === "string" && /^\d{4}(-\d{2}(-\d{2}([T ][\d:.]+Z?)?)?)?$/.test(v);
const kindOf = (v) => (v === null || v === undefined ? null : Array.isArray(v) ? (v.length && isObj(v[0]) ? "rows" : "list") : isObj(v) ? "object" : typeof v);

// objects at a level path ("" = the rows or the root object; "countries[]" = each country)
function objectsAt(root, level) {
  let cur = Array.isArray(root) ? root.filter(isObj) : isObj(root) ? [root] : [];
  if (!level) return cur;
  for (const seg of level.split(".")) { const list = seg.endsWith("[]"), k = list ? seg.slice(0, -2) : seg;
    // "*[]": the rows under every series key ({Japan: [...], Nigeria: [...]}: one level for all of them)
    cur = k === "*" ? cur.flatMap((o) => Object.values(o).flatMap((v) => (Array.isArray(v) ? v.filter(isObj) : [])))
      : cur.flatMap((o) => { const v = o[k]; return list ? (Array.isArray(v) ? v.filter(isObj) : []) : isObj(v) ? [v] : []; }); }
  return cur;
}
// a key's kind across objects (first value that isn't null), with year/date refinements
function profile(objs, key) {
  let kind = null, years = 0, dates = 0, n = 0, el = null;
  for (const o of objs) { const v = o[key]; if (v === null || v === undefined) continue; kind ??= kindOf(v); n++; if (yearLike(v)) years++; if (dateLike(v)) dates++;
    if (Array.isArray(v) && el == null) el = v.find((x) => x !== null && x !== undefined) ?? null; if (n >= 50) break; }
  return { kind, year: n > 0 && years === n, date: n > 0 && dates === n, el };
}
// what a key holds, for pairing: year, date, number, string, rows, object, or list:<what its items are>
function tagOf(p) {
  if (p.kind === "list") return `list:${p.el === null ? "?" : Array.isArray(p.el) ? "list" : typeof p.el}`;
  if (p.kind === "number") return p.year ? "year" : "number";
  if (p.kind === "string") return p.date ? "date" : "string";
  return p.kind;
}
const keysOf = (objs) => { const s = []; for (const o of objs.slice(0, 200)) for (const k of Object.keys(o)) if (!s.includes(k)) s.push(k); return s; };

/** Parse --field values ("gw=capacity", "countries[].mt=emissions", "countries=nations") into [chartPath, yourKey]. */
export function parseFieldFlags(list = []) {
  return list.map((s) => { const m = String(s).match(/^([^=]+)=(.+)$/); if (!m) throw new Error(`--field takes chart=yours, e.g. --field value=emissions (got "${s}")`); return [m[1].trim(), m[2].trim()]; });
}

/**
 * Rename your keys to the chart's. Returns { data, renamed: ["capacity → gw", …], problems: [...] } (problems: pairings it
 * couldn't settle; pass --field), keys: { chartKey: yourKey } for the top-level keys it renamed. `explicit`: [[chartPath, yourKey]] from --field. Never changes your object.
 */
export function adaptKeys(data, example, meta, explicit = []) {
  const renamed = [], problems = [], keys = {}; // keys: the chart's top-level key -> yours, where they differ
  if (shapeFor(data, example, meta)) return { data, renamed, problems, keys }; // the chart's second shape (meta.shapes): keys as given
  if (data === null || typeof data !== "object" || Array.isArray(data) !== Array.isArray(example)) return { data, renamed, problems, keys };
  const out = structuredClone(data);
  const fields = (meta.fields || []).filter((f) => SIMPLE.test(f.name));
  const types = Object.fromEntries(fields.map((f) => [f.name, f.type]));
  const series = new Set((meta.fields || []).filter((f) => f.series).map((f) => f.name)), optional = new Set(fields.filter((f) => f.optional).map((f) => f.name.replace(/\[\]/g, "")));
  // the levels the example has: "" and every list or object key under it, shallow first
  const levels = [""], seen = new Set([""]);
  for (let i = 0; i < levels.length && i < 40; i++) {
    const L = levels[i], objs = objectsAt(example, L);
    for (const k of keysOf(objs)) { const p = profile(objs, k), sk = series.has(L ? `${L}.${k}` : k), next = p.kind === "rows" ? `${L ? L + "." : ""}${sk ? "*" : k}[]` : p.kind === "object" && !series.has(L ? `${L}.${k}` : k) ? `${L ? L + "." : ""}${k}` : null;
      if (next && !seen.has(next)) { seen.add(next); levels.push(next); } }
  }
  for (const L of levels) {
    const exObjs = objectsAt(example, L), objs = objectsAt(out, L); if (!exObjs.length || !objs.length) continue;
    const path = (k) => (L ? `${L}.${k}` : k), mine = keysOf(objs), want = keysOf(exObjs).filter((k) => !series.has(path(k)));
    const map = new Map(); // chart key -> your key
    const bare = (s) => s.replace(/\[\]/g, "");
    for (const [c, y] of explicit) for (const k of want) // --field countries[].mt=… or mt=… (when only one level has mt)
      if ((bare(c) === bare(path(k)) || (!c.includes(".") && bare(c) === k)) && mine.includes(y)) map.set(k, y);
    const used = new Set([...map.values(), ...want.filter((k) => mine.includes(k) && !map.has(k))]);
    // the chart's keys you don't have, by what they hold; optional ones are absent from some example rows
    const groups = new Map();
    for (const k of want.filter((k) => !mine.includes(k) && !map.has(k))) {
      const tag = tagOf(profile(exObjs, k)), g = groups.get(tag) ?? groups.set(tag, { req: [], opt: [] }).get(tag);
      (exObjs.every((o) => k in o) && !optional.has(path(k).replace(/\[\]/g, "")) ? g.req : g.opt).push(k);
    }
    const free = mine.filter((k) => !used.has(k)), tags = new Map(free.map((k) => [k, tagOf(profile(objs, k))]));
    for (const [tag, { req, opt }] of groups) {
      // 1. names that contain one another pair first, whatever the counts (lo80 ↔ lo80_pct; disease ↔ my_disease, not
      //    my_diseaseRate). 2. Then as many of yours as the chart's (all, or the required ones) pair if only one of each is
      //    left. Never by order: two numbers with unrelated names could be either way round, so that asks for --field.
      //    More of yours than it needs: ask. Fewer: the check that follows names what's missing
      const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, "");
      let mineOf = free.filter((k) => tags.get(k) === tag && !used.has(k)), reqL = [...req], optL = [...opt];
      for (const k of [...req, ...opt]) { const close = (m) => Math.abs(norm(m).length - norm(k).length);
        let hits = mineOf.filter((m) => norm(m).includes(norm(k)) || norm(k).includes(norm(m))).sort((a, b) => close(a) - close(b));
        if (hits.length > 1 && close(hits[0]) < close(hits[1])) hits = [hits[0]];
        if (hits.length === 1) { map.set(k, hits[0]); used.add(hits[0]); mineOf = mineOf.filter((m) => m !== hits[0]); reqL = reqL.filter((x) => x !== k); optL = optL.filter((x) => x !== k); } }
      const ask = (ks, of) => problems.push((`${ks.map((k) => `"${path(k)}"`).join(", ")}: which ${ks.length > 1 ? "is which " : ""}of your ${tag === "rows" ? "lists of rows" : tag.replace("list:", "lists of ")} keys ${of.map((k) => `"${k}"`).join(", ")}? Pass --field ${path(ks[0])}=<your key>${ks.length > 1 ? " for each" : ""}`).replace(/\*\[\]\./g, "")); // rows under series keys: name the key alone
      // optional keys pair only by name (above): an extra column of yours must never land in one and vanish
      if (mineOf.length === reqL.length && reqL.length) { if (reqL.length === 1) { map.set(reqL[0], mineOf[0]); used.add(mineOf[0]); } else ask(reqL, mineOf); }
      else if (reqL.length && mineOf.length > reqL.length) ask(reqL, mineOf);
    }
    for (const [c, y] of map) if (c !== y) { if (!L) keys[c] = y; for (const o of objs) if (y in o) { o[c] = o[y]; delete o[y]; } renamed.push(`${L ? L.replace(/^\*\[\]$/, "each group's rows") + "." : ""}${y} → ${c}`); }
  }
  return { data: out, renamed, problems, keys };
}
