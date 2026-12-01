// Planetary Fact Sheet (metric), NASA Goddard Space Flight Center (NSSDCA). US government work, public domain.
import { writeFileSync } from "node:fs";
const html = await (await fetch("https://nssdc.gsfc.nasa.gov/planetary/factsheet/")).text();
const lines = html.replace(/<sup>(.*?)<\/sup>/g, "^$1").replace(/<[^>]*>/g, "\n").replace(/&nbsp;/g, " ").split("\n").map((s) => s.trim()).filter(Boolean);
const bodies = ["MERCURY", "VENUS", "EARTH", "MOON", "MARS", "JUPITER", "SATURN", "URANUS", "NEPTUNE", "PLUTO"];
const row = (label) => { const i = lines.findIndex((l) => l.startsWith(label)); return lines.slice(i + 1, i + 16).map((v) => v.replace(/[,*]/g, "")).filter((v) => /^-?[\d.]+$/.test(v)).slice(0, 10).map(Number); };
const want = { mass: "Mass", diameter: "Diameter", density: "Density", gravity: "Gravity", dayHours: "Length of Day", distance: "Distance from Sun", yearDays: "Orbital Period", temp: "Mean Temperature", moons: "Number of Moons" };
const cols = Object.fromEntries(Object.entries(want).map(([k, l]) => [k, row(l)]));
const d = bodies.map((b, i) => ({ body: b[0] + b.slice(1).toLowerCase(), ...Object.fromEntries(Object.keys(want).map((k) => [k, cols[k][i]])) })).filter((r) => r.body !== "Moon");
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d)); console.log(d);
