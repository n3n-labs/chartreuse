// Weldon's dice: 26,306 throws of 12 dice (1894), counting dice showing 5 or 6. From the vcd R package via Rdatasets (GPL-2). Writes data.json.
import { writeFileSync } from "node:fs";
const t = await (await fetch("https://vincentarelbundock.github.io/Rdatasets/csv/vcd/WeldonDice.csv")).text();
const rows = t.trim().split("\n").slice(1).map((l) => l.split(",")).map(([, n, f]) => ({ fives: +n.replace(/"/g, ""), throws: +f }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ dice: 12, throws: rows.reduce((s, r) => s + r.throws, 0), counts: rows }, null, 1));
console.log(rows);
