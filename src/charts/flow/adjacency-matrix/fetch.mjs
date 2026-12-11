// Eurovision Song Contest 2026 grand final: every jury and televote point from each voting country to each finalist,
// from the "Detailed voting results" tables on Wikipedia (which cite the EBU's official results).
import { writeFileSync } from "node:fs";
const page = "Eurovision_Song_Contest_2026";
const secs = (await (await fetch(`https://en.wikipedia.org/w/api.php?action=parse&page=${page}&prop=sections&format=json&formatversion=2`)).json()).parse.sections;
const sec = secs.find((s, i) => s.line === "Final" && secs[i - 1]?.line === "12 points" || (s.line === "Final" && secs.slice(0, i).some((x) => x.line === "Detailed voting results")));
const w = (await (await fetch(`https://en.wikipedia.org/w/api.php?action=parse&page=${page}&prop=wikitext&section=${sec.index}&format=json&formatversion=2`)).json()).parse.wikitext;
const parse = (caption) => {
  const t = w.slice(w.indexOf(caption)); const body = t.slice(0, t.indexOf("\n|}"));
  const voters = [...body.slice(0, body.indexOf("Contestants")).matchAll(/vert header\|nb=y\|([^}]+)\}\}/g)].map((m) => m[1]).filter((v) => !/score/i.test(v));
  const rows = [];
  for (const blk of body.split(/\n\|-[^\n]*\n/)) { const name = blk.match(/! scope="row"[^|]*\| ([^\n]+)/); if (!name) continue;
    const lines = blk.split("\n").filter((l) => l.startsWith("|") && !l.startsWith("|-"));
    const nums = lines.slice(0, 3).map((l) => +l.split("|").pop().trim());
    const cells = lines.slice(3).map((l) => l.replace(/^\|/, "")).join("||").split("||").map((c) => c.split("|").pop().replace(/'''/g, "").trim()).map((v) => (/=/.test(v) ? "" : v));
    rows.push({ country: name[1].trim(), total: nums[0], jury: nums[1], tele: nums[2], cells: cells.slice(0, voters.length).map((c) => (c === "" ? 0 : +c)) }); }
  return { voters, rows };
};
const J = parse("Detailed jury voting results of the final"), T = parse("Detailed televoting results of the final");
const finalists = T.rows.map((r) => r.country);
const jv = J.voters, tv = T.voters;
const jury = jv.map((v, i) => finalists.map((f) => J.rows.find((r) => r.country === f).cells[i]));
const tele = tv.map((v, i) => finalists.map((f) => T.rows.find((r) => r.country === f).cells[i]));
// sanity: sums must match the published totals
for (const r of T.rows) { const sj = d3sum(jury.map((row) => row[finalists.indexOf(r.country)])), st = d3sum(tele.map((row) => row[finalists.indexOf(r.country)])); if (sj !== r.jury || st !== r.tele) console.error("mismatch", r.country, sj, r.jury, st, r.tele); }
function d3sum(a) { return a.reduce((s, x) => s + x, 0); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ year: 2026, finalists, totals: T.rows.map((r) => ({ country: r.country, jury: r.jury, tele: r.tele, total: r.total })), juryVoters: jv, televoters: tv, jury, tele }));
console.log(finalists.length, jv.length, tv.length, T.rows.slice(0, 3));
