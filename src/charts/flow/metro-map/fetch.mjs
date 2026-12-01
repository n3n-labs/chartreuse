// 2022 FIFA World Cup knockout matches. openfootball/worldcup.json (public domain, CC0).
import { writeFileSync } from "node:fs";
const j = await (await fetch("https://raw.githubusercontent.com/openfootball/worldcup.json/master/2022/worldcup.json")).json();
const ko = j.matches.filter((m) => !/Matchday/.test(m.round));
const out = ko.map((m) => { const s = m.score || {}; const ft = s.et || s.ft; const p = s.p;
  const winner = p ? (p[0] > p[1] ? m.team1 : m.team2) : ft[0] > ft[1] ? m.team1 : m.team2;
  return { round: m.round, date: m.date, team1: m.team1, team2: m.team2, score: ft.join("–"), pens: p ? p.join("–") : null, winner }; });
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
