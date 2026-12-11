// Wikipedia, "Hubble's law": the table of published Hubble constant measurements with their uncertainties.
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=Hubble%27s_law&prop=wikitext&format=json&formatversion=2", { headers: { "User-Agent": "chart-data-fetch/0.1" } })).json();
const w = j.parse.wikitext, i = w.indexOf("! Date published"), t = w.slice(i, w.indexOf("\n|}", i));
const plain = (s) => s.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''?/g, "").replace(/<[^>]+>/g, "").replace(/\{\{[^}]*\}\}/g, "").trim();
const rows = [];
for (const blk of t.split(/\n\|-\s*\n/).slice(1)) {
  const cells = blk.split(/\n\|/).map((c) => c.replace(/^\|/, ""));
  const v = cells[1]?.match(/\{\{val\|([\d.]+)\|([^}]*)\}\}/); if (!v) continue;
  const errs = v[2].split("|").filter((x) => /^[+-]?[\d.]+$/.test(x));
  const plus = +errs[0].replace("+", ""), minus = errs[1] ? +errs[1].replace("-", "") : plus;
  rows.push({ date: cells[0].trim().slice(0, 10), value: +v[1], lo: +(+v[1] - minus).toFixed(2), hi: +(+v[1] + plus).toFixed(2), observer: plain(cells[2] || ""), method: plain(cells[4] || "").slice(0, 160) });
}
// group by method: the early universe (CMB, BAO) vs the local distance ladder vs everything else
const group = (r) => { const s = r.observer + " " + r.method;
  if (/voids/.test(s)) return "Other methods";
  if (/Planck|WMAP|SPT-3G|BOSS|Dark Energy Survey|Ryan/.test(s)) return "Early universe";
  if (/lens|Gravitational|LIGO|gravitational|Megamaser|Fermi|merger|neutron|voids|Sunyaev|STRIDES|H0LiCOW|SHARP|Dutta|Baxter/i.test(s)) return "Other methods";
  return "Distance ladder"; };
const out = rows.filter((r) => /^\d{4}/.test(r.date) && +r.date.slice(0, 4) >= 2013).map(({ method, ...r }) => ({ ...r, group: group({ ...r, method }) }));
writeFileSync(new URL("data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out.map((r) => r.group + " " + r.observer).join("\n"));
console.log(rows.length); console.log(rows.map((r) => `${r.date} ${r.value} [${r.lo},${r.hi}] ${r.observer} | ${r.method.slice(0, 70)}`).join("\n"));
