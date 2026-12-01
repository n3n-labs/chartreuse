// 1950 had no final: its decisive match of the final group is listed instead, flagged decisiveMatch.
// Every men's FIFA World Cup final: winner, runner-up and score, from Wikipedia's "List of FIFA World Cup finals".
import { writeFileSync } from "node:fs";
const s = (await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=List_of_FIFA_World_Cup_finals&prop=wikitext&format=json&formatversion=2")).json()).parse.wikitext;
const NAME = { URU: "Uruguay", ARG: "Argentina", ITA: "Italy", TCH: "Czechoslovakia", HUN: "Hungary", BRA: "Brazil", FRG: "West Germany", GER: "Germany", SWE: "Sweden", ENG: "England", NED: "Netherlands", FRA: "France", ESP: "Spain", CRO: "Croatia" };
const table = s.slice(s.indexOf("|+List of FIFA World Cup finals"), s.indexOf("|}", s.indexOf("|+List of FIFA World Cup finals")));
const out = [];
for (const row of table.split(/\n\|-\s*\n/)) {
  const y = row.match(/\[\[(\d{4}) FIFA World Cup\|\d{4}\]\]/); if (!y) continue;
  const w = row.match(/\{\{fb-rt\|([A-Z]{3})/), r = row.match(/\n\|(?:align=left\|)?\s*(?:\{\{sort\|[^|]*\|)?\{\{fb\|([A-Z]{3})/), sc = row.match(/align=center[^|]*\|\s*\[\[[^|\]]+\|([^\]]+)\]\]/);
  if (!w || !r || !sc) { console.error("skip", y[1]); continue; }
  const pens = row.match(/won (\d+–\d+) on penalties/);
  out.push({ year: +y[1], winner: NAME[w[1]] || w[1], runnerUp: NAME[r[1]] || r[1], score: sc[1].replace(/\{\{.*?\}\}/g, "").trim(), extraTime: /dagger/.test(row) || !!pens, penalties: pens ? pens[1] : null, decisiveMatch: +y[1] === 1950 });
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out.map((o) => `${o.year} ${o.winner} ${o.score} ${o.runnerUp}${o.extraTime ? " aet" : ""}${o.penalties ? " pens " + o.penalties : ""}`).join("\n"));
