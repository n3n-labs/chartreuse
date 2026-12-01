// The winter hexagon constellations: stick figures and their stars. d3-celestial data (Olaf Frohn, BSD-3-Clause), from the Hipparcos and Yale Bright Star catalogues.
import { writeFileSync } from "node:fs";
const base = "https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/";
const get = async (f) => (await fetch(base + f)).json();
const [lines, stars, names] = await Promise.all([get("constellations.lines.json"), get("stars.6.json"), get("starnames.json")]);
const ids = ["Ori", "CMa", "CMi", "Tau", "Gem", "Aur"]; const out = { lines: [], stars: [] }; const used = new Map();
const near = (c) => { let best = null, bd = 1e9; for (const s of stars.features) { const [x, y] = s.geometry.coordinates; const d = Math.hypot(x - c[0], y - c[1]); if (d < bd) { bd = d; best = s; } } return bd < 0.05 ? best : null; };
for (const f of lines.features.filter((f) => ids.includes(f.id))) for (const seg of f.geometry.coordinates) {
  const ss = seg.map((c) => { const s = near(c); if (!s) throw new Error("no star at " + c); used.set(s.id, { ...s, con: s.con || f.id }); return s.id; }); out.lines.push({ con: f.id, stars: ss }); }
for (const [id, s] of used) { const n = names[id] || {}; out.stars.push({ hip: id, con: s.con, name: n.name || null, bayer: n.desig || n.bayer || null, ra: s.geometry.coordinates[0], dec: s.geometry.coordinates[1], mag: s.properties.mag, bv: +s.properties.bv }); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1)); console.log(out.stars, out.lines);
