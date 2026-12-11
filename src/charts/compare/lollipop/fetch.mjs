// Refresh data.json: Nobel Prize laureates (people) by country of birth, using today's country names (Nobel Prize API v2.1).
import { writeFileSync } from "node:fs";
const save = (o) => { writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(o, null, 1)); console.log(JSON.stringify(o).slice(0, 2500)); };
const j = { laureates: [] };
for (let off = 0; ; off += 500) { const p = await (await fetch(`https://api.nobelprize.org/2.1/laureates?limit=500&offset=${off}`)).json(); j.laureates.push(...p.laureates); if (p.laureates.length < 500) break; }
const n = new Map(); let people = 0;
for (const l of j.laureates) { if (!l.birth) continue; people++; const c = l.birth?.place?.countryNow?.en; if (c) n.set(c, (n.get(c) || 0) + (l.nobelPrizes?.length || 1)); }
const tidy = { USA: "United States", "the Netherlands": "Netherlands" };
const rows = [...n].map(([c, v]) => ({ country: tidy[c] || c, prizes: v })).sort((a, b) => b.prizes - a.prizes).slice(0, 12);
save({ people, rows });
