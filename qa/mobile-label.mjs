// Turns qa/mobile-audit.json (measurements + Jev) into each chart's labels and writes them into its meta.json as ONE line
// just above "source" (never reformats the file):  "mobile", "mobileNote", "mobileChecked", "ratios", "bestRatio". docs/mobile.md.
//   node qa/mobile-label.mjs [ids...]
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { space916 } from "./mobile-rule.mjs";
const ROOT = new URL("..", import.meta.url).pathname, CH = ROOT + "src/charts/";
const audit = JSON.parse(readFileSync(ROOT + "qa/mobile-audit.json", "utf8"));
const RATIOS = { "16:9": "r16x9", "9:16": "r9x16" }; // 1:1 and 4:5 render too (qa/ratio-shots.mjs); judged when there is budget
const SAY = { readable: "labels are hard to read or overlap", main: "the chart isn't the main thing on screen", cut: "something is cut off", marks: "marks are too small to see or tap" };
const MIN = 0.4, MEAN = 0.6; // a view passes Jev when no answer is under MIN and the answers average MEAN or more

// Jev's four answers for one view: { pass, mean, worst: question key }
// On the phone page the "cut off" question is left to the measurement: Jev reads the site's one-line source (an ellipsis
// by design) and the screenshot's crop as cut off (checked by eye on line-crosshair and donut, 2026-12-02).
export function view(jev, v) {
  const a = Object.entries(jev || {}).filter(([k]) => k.startsWith(v + ".") && !(v === "phone" && k.endsWith(".cut"))).map(([k, p]) => [k.split(".")[1], p]);
  if (!a.length) return null;
  const mean = a.reduce((s, [, p]) => s + p, 0) / a.length, [worst, low] = a.reduce((m, x) => (x[1] < m[1] ? x : m));
  return { pass: low >= MIN && mean >= MEAN, mean, worst, low };
}

export function label(id, r, hasLayout) {
  if (r.label) return r.label; // a person's decision after looking, kept in the audit file
  const ph = view(r.jev, "phone"), measured = r.ok, jevOk = ph ? ph.pass : true;
  const mobile = measured && jevOk ? (hasLayout ? "adapts" : "works") : "desktop";
  const mobileNote = mobile === "works" ? "Reads on a 390px phone as drawn" : mobile === "adapts" ? "Draws its own phone layout below 520px" :
    !measured ? r.reason : `On a phone ${SAY[ph.worst]} (checked by eye)`;
  const sp = space916(r.export); r.space916 = sp;
  const views = Object.entries(RATIOS).map(([k, v]) => [k, view(r.jev, v)]).filter(([, x]) => x).map(([k, x]) => [k, { ...x, pass: x.pass && (k !== "9:16" || sp.ok) }]);
  const ratios = views.filter(([, x]) => x.pass).map(([k]) => k);
  const best = views.slice().sort((a, b) => b[1].pass - a[1].pass || b[1].mean - a[1].mean)[0];
  return { mobile, mobileNote: mobileNote.slice(0, 140), ratios, bestRatio: best ? best[0] : "16:9" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2), counts = {};
  for (const fam of readdirSync(CH)) for (const id of readdirSync(CH + fam)) {
    const dir = `${CH}${fam}/${id}/`, f = dir + "meta.json"; if (!existsSync(f) || (only.length && !only.includes(id))) continue;
    const r = audit.charts[id]; if (!r) { console.error(`no audit for ${id}`); continue; }
    const L = label(id, r, readFileSync(dir + "index.ts", "utf8").includes("ctx.width < 520"));
    r.labels = L; counts[L.mobile] = (counts[L.mobile] || 0) + 1;
    const one = { mobile: L.mobile, mobileNote: L.mobileNote, mobileChecked: r.checked ?? audit.checked, ratios: L.ratios, bestRatio: L.bestRatio };
    const line = "  " + Object.entries(one).map(([k, v]) => `${JSON.stringify(k)}: ${Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(", ")}]` : JSON.stringify(v)}`).join(", ") + ",";
    const lines = readFileSync(f, "utf8").split("\n").filter((l) => !/^  "mobile": /.test(l));
    const at = lines.findIndex((l) => /^  "source": /.test(l)); if (at < 0) { console.error(`no "source" line in ${f}`); continue; }
    lines.splice(at, 0, line); writeFileSync(f, lines.join("\n"));
  }
  writeFileSync(ROOT + "qa/mobile-audit.json", JSON.stringify(audit, null, 1));
  console.log(JSON.stringify(counts));
}
