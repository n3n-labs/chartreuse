// --data checks, before anything renders: your data must have the example's shape (chartreuse/charts/<id>/data.json, described
// by meta.fields), every number must be a finite number, and a field marked `sign` must keep it. A chart drawn from bad data
// draws something wrong (NaN geometry, the example's data, bars for zeros), so a problem here stops the render with exit 1.
//
// Field paths (meta.fields[].name): "gw" is a key of each row when the data is a list of rows; "countries[].gdp" walks an
// object's list. Names in other notations ("[0]", "a, b", "<source>") aren't checked here.
const SIMPLE = /^[A-Za-z_$][\w$]*(\[\])?(\.[A-Za-z_$][\w$]*(\[\])?)*$/;
const kind = (v) => (v === null ? "null" : Array.isArray(v) ? "a list" : typeof v === "object" ? "an object" : typeof v);
const show = (v) => { const s = JSON.stringify(v); return s === undefined ? "nothing" : s.length > 40 ? s.slice(0, 37) + "…" : s; };

// every value at a path, with where it came from ("row 3", "countries[2]"); missing: where the path broke
function walk(root, path) {
  const segs = path.split(".");
  let cur = Array.isArray(root) ? root.map((v, i) => ({ v, at: `row ${i + 1}` })) : [{ v: root, at: "" }];
  const missing = [], empty = [];
  segs.forEach((seg, n) => {
    const list = seg.endsWith("[]"), key = list ? seg.slice(0, -2) : seg, last = n === segs.length - 1, next = [];
    for (const { v, at } of cur) {
      const here = at ? `${at}${at.startsWith("row") ? ", " : "."}${key}` : key;
      if (v === null || typeof v !== "object" || Array.isArray(v) || !(key in v)) { missing.push(here); continue; }
      const x = v[key];
      if (!list) { next.push({ v: x, at: here }); continue; }
      if (!Array.isArray(x)) { missing.push(`${here} (a list, got ${kind(x)})`); continue; }
      if (!x.length && !last) empty.push(here);
      x.forEach((y, i) => next.push({ v: y, at: `${here}[${i}]` }));
    }
    cur = next;
  });
  return { values: cur, missing, empty };
}

const nums = (v) => (Array.isArray(v) ? v.flatMap(nums) : [v]);

export function checkData(data, example, meta) {
  const problems = [], add = (s) => { if (problems.length < 6) problems.push(s); };
  if (data === null || data === undefined) return [`the file holds ${show(data)}; it needs ${Array.isArray(example) ? "a list of rows" : "an object"} like the example's`];
  if (Array.isArray(example) !== Array.isArray(data) || typeof data !== "object")
    return [`it is ${kind(data)}; ${meta.id}'s data is ${kind(example)} (see chartreuse/charts/${meta.id}/data.json)`];
  if (Array.isArray(data) && !data.length) return ["it has no rows; there is nothing to draw"];
  if (Array.isArray(data)) { const bad = data.findIndex((r) => kind(r) !== kind(example[0])); if (example.length && bad >= 0) return [`row ${bad + 1} is ${kind(data[bad])}; each row is ${kind(example[0])}`]; }
  for (const f of meta.fields || []) {
    if (!SIMPLE.test(f.name)) continue;
    const ex = walk(example, f.name); if (!ex.values.length || ex.missing.length) continue; // the example itself leaves it out somewhere: optional
    const got = walk(data, f.name);
    for (const m of got.missing.slice(0, 3)) add(`${m}: missing (field "${f.name}")`);
    for (const m of got.empty.slice(0, 2)) add(`${m}: an empty list; there is nothing to draw`);
    if (!got.missing.length && !got.values.length) { add(`"${f.name}": no values; there is nothing to draw`); continue; }
    if (f.type !== "number") continue;
    const exVals = ex.values.flatMap((e) => nums(e.v));
    if (!exVals.every((v) => typeof v === "number" || v === null)) continue; // the example keeps something else there
    const nullable = exVals.includes(null);
    const vals = got.values.flatMap(({ v, at }) => nums(v).map((x) => ({ x, at })));
    const bad = vals.filter(({ x }) => !(typeof x === "number" && Number.isFinite(x)) && !(nullable && x === null));
    for (const { x, at } of bad.slice(0, 3)) add(`${at}: "${f.name}" is ${show(x)}, not a number${nullable ? " (or null)" : ""}`);
    if (bad.length > 3) add(`… and ${bad.length - 3} more values of "${f.name}" that aren't numbers`);
    const real = vals.filter(({ x }) => typeof x === "number" && Number.isFinite(x));
    if (f.sign === "positive") { const neg = real.filter(({ x }) => x <= 0);
      if (neg.length) add(`${neg[0].at}: "${f.name}" is ${neg[0].x}${neg.length > 1 ? ` (and ${neg.length - 1} more at or below zero)` : ""}; ${meta.id} draws it on a log scale, so it must be above zero`); }
    if (f.sign === "non-negative") { const neg = real.filter(({ x }) => x < 0);
      if (neg.length) add(`${neg[0].at}: "${f.name}" is ${neg[0].x}${neg.length > 1 ? ` (and ${neg.length - 1} more below zero)` : ""}; ${meta.id} draws sizes from zero, so it can't show values below zero`);
      else if (real.length && real.every(({ x }) => x === 0)) add(`"${f.name}" is zero everywhere; ${meta.id} has nothing to size its marks by`); }
  }
  return problems;
}

export function dataError(file, problems, meta) {
  const neg = problems.some((p) => /below zero|above zero/.test(p));
  return `${file} doesn't fit ${meta.id}:\n  ${problems.join("\n  ")}\n` +
    `Its fields: ${(meta.fields || []).map((f) => `${f.name} (${f.type}${f.sign ? `, ${f.sign}` : ""})`).join(", ")}. The example's shape: chartreuse/charts/${meta.id}/data.json.` +
    (neg ? `\nFor values below zero, pick a chart that has a zero line (diverging-bars, deviation-dots, a line chart): npx chartreuse list` : "");
}
