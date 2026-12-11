// node src/charts/parts/parliament/fetch.mjs: seats and votes in the 2024 UK general election (Wikipedia summary table, CC BY-SA).
import { writeFileSync } from "node:fs";
const raw = await (await fetch("https://en.wikipedia.org/w/index.php?title=2024_United_Kingdom_general_election&action=raw")).text();
const s = raw.slice(raw.indexOf("=== Summary of seats returned ==="));
const table = s.slice(0, s.indexOf("|}"));
const rows = table.split("\n|-").slice(1).map((r) => r.split("\n").filter((l) => l.startsWith("|")).map((l) => l.replace(/^\|/, "")));
const parsed = rows.map((cells) => {
  const after = (c) => { const i = (c || "").indexOf(" | "); return (i >= 0 ? c.slice(i + 3) : c || "").trim(); };
  const name = after(cells[1]).replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'/g, "").trim();
  const seats = parseInt(after(cells[3]).replace(/'/g, ""), 10);
  const votes = parseInt(after(cells[6]).replace(/,/g, ""), 10);
  return { name, seats, votes };
}).filter((r) => r.name && Number.isFinite(r.seats));
const keep = { "Labour Party": "Labour", "Conservative Party": "Conservative", "Liberal Democrats": "Liberal Democrats", "Reform UK": "Reform UK", "Green Party of England and Wales": "Green" };
const out = Object.entries(keep).map(([k, v]) => { const r = parsed.find((p) => p.name.startsWith(k)); return { party: v, seats: r.seats, votes: r.votes }; });
const others = parsed.filter((p) => !Object.keys(keep).some((k) => p.name.startsWith(k)) && !/^Total/i.test(p.name));
// votes cast (the infobox turnout); "Others" also holds the parties that won no seat
const cast = +raw.match(/turnout = ([\d,]+)/)[1].replace(/,/g, "");
out.push({ party: "Others", seats: 650 - out.reduce((a, r) => a + r.seats, 0), votes: cast - out.reduce((a, r) => a + r.votes, 0), members: others.map((o) => `${o.name} ${o.seats}`).join(", ") });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ votesCast: cast, parties: out }, null, 1));
console.log(parsed, out);
