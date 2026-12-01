// Doomsday Clock settings since 1947. Wikipedia "Doomsday Clock" timeline (from the Bulletin of the Atomic Scientists), CC BY-SA 4.0.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://en.wikipedia.org/w/index.php?title=Doomsday_Clock&action=raw", { headers: { "user-agent": "chartreuse-data/0.1" } })).text();
const tab = t.slice(t.indexOf("|+ Timeline of the Doomsday Clock")); const body = tab.slice(0, tab.indexOf("\n|}"));
const clean = (x) => x.replace(/<ref[^>]*\/>/g, "").replace(/<ref[\s\S]*?<\/ref>/g, "").replace(/\{\{nowrap\|([^}]*)\}\}/g, "$1").replace(/\{\{[^{}]*\}\}/g, "").replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/''+/g, "").replace(/^.*?\|\s*(?=[^|]*$)/, "").trim();
const out = [];
for (const row of body.split(/\n\|-/).slice(1)) { const c = row.split("\n").filter((l) => l.startsWith("|")).map((l) => l.slice(1));
  if (c.length < 5) continue; const year = +clean(c[0]); const time = clean(c[2]); const [hh, mm, ss] = time.split(":").map(Number);
  const secs = (24 * 3600) - (hh * 3600 + mm * 60 + (ss || 0)); const reason = clean(c[4]).replace(/\s+/g, " ");
  if (year) out.push({ year, seconds: secs, reason: reason.length > 220 ? reason.slice(0, reason.lastIndexOf(" ", 217)) + "…" : reason }); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out.map((r) => [r.year, r.seconds, r.reason.slice(0, 50)]));
