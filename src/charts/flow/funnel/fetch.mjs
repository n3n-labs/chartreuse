// Kepler's planet funnel, from the NASA Exoplanet Archive's cumulative Kepler Objects of Interest (KOI) table, via its TAP service.
import { writeFileSync } from "node:fs";
const tap = async (q) => (await fetch(`https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=${encodeURIComponent(q)}`)).json();
const n = async (where) => (await tap(`select count(*) as n from cumulative${where ? " where " + where : ""}`))[0].n;
const small = "koi_disposition='CONFIRMED' and koi_prad < 1.5", temperate = `${small} and koi_insol between 0.25 and 2`;
const stages = [
  { stage: "Signals flagged", count: await n(""), detail: "dips in starlight Kepler flagged as possible planets (Kepler Objects of Interest)", lost: "" },
  { stage: "Passed vetting", count: await n("koi_pdisposition='CANDIDATE'"), detail: "not ruled out by Kepler's own checks", lost: "false alarms: eclipsing stars, glitches, noise" },
  { stage: "Confirmed planets", count: await n("koi_disposition='CONFIRMED'"), detail: "confirmed by follow-up or statistics", lost: "still unconfirmed, or later ruled out" },
  { stage: "Earth-sized", count: await n(small), detail: "confirmed, under 1.5 times Earth's radius", lost: "larger: super-Earths, Neptunes, giants" },
  { stage: "Earth-sized and temperate", count: await n(temperate), detail: "also getting 0.25 to 2 times the sunlight Earth gets", lost: "too hot or too cold" },
];
const planets = await tap(`select kepler_name, koi_prad, koi_insol, koi_period from cumulative where ${temperate} order by koi_insol`);
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ stages, planets: planets.map((p) => ({ name: p.kepler_name, radius: p.koi_prad, insolation: p.koi_insol, periodDays: Math.round(p.koi_period) })) }, null, 1));
console.log(stages.map((s) => `${s.stage}: ${s.count}`).join("\n"), planets.length);
