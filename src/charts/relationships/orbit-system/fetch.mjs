// The seven planets of TRAPPIST-1. NASA Exoplanet Archive, Planetary Systems table (default parameter set), public.
import { writeFileSync } from "node:fs";
const q = "select pl_name,pl_orbsmax,pl_rade,pl_orbper,pl_insol from ps where hostname='TRAPPIST-1' and default_flag=1 order by pl_orbsmax";
const j = await (await fetch("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=" + encodeURIComponent(q))).json();
const out = j.map((p) => ({ planet: p.pl_name.replace("TRAPPIST-1 ", ""), au: p.pl_orbsmax, radius: p.pl_rade, days: p.pl_orbper, insolation: p.pl_insol }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out);
