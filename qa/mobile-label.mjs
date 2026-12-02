// Writes each chart's mobile verdict from qa/mobile-audit.json into its meta.json, as one line just above "source"
// (never reformats the file). docs/mobile.md.   node qa/mobile-label.mjs [ids...]
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname, CH = ROOT + "src/charts/";
const audit = JSON.parse(readFileSync(ROOT + "qa/mobile-audit.json", "utf8"));
const only = process.argv.slice(2);
let n = 0;
for (const fam of readdirSync(CH)) for (const id of readdirSync(CH + fam)) {
  const f = `${CH}${fam}/${id}/meta.json`; if (!existsSync(f) || (only.length && !only.includes(id))) continue;
  const r = audit.charts[id]; if (!r) { console.error(`no audit for ${id}`); continue; }
  const m = r.label || { ok: r.ok, note: r.reason }; // r.label: a person's override after looking (kept in the audit file)
  const line = `  "mobile": ${JSON.stringify({ ok: m.ok, note: m.note, checked: r.checked || audit.checked })},`;
  const lines = readFileSync(f, "utf8").split("\n").filter((l) => !/^  "mobile": /.test(l));
  const at = lines.findIndex((l) => /^  "source": /.test(l)); if (at < 0) { console.error(`no "source" line in ${f}`); continue; }
  lines.splice(at, 0, line.replace(/":/g, '": ').replace(/,"/g, ', "').replace(/\{"/, '{ "').replace(/\}(,?)$/, ' }$1'));
  writeFileSync(f, lines.join("\n")); n++;
}
console.log(`labelled ${n} charts`);
