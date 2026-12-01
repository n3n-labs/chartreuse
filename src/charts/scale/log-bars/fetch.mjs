// Fetches the source and writes data.json next to this file.
import { writeFileSync } from "node:fs";
const owid = async (slug) => { const t = await (await fetch(`https://ourworldindata.org/grapher/${slug}.csv?v=1&csvType=full&useColumnShortNames=true`)).text();
  const [h, ...rows] = t.trim().split("\n"); const cols = h.split(",");
  return rows.map((r) => { const c = r.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((s) => s.replace(/,$/, "").replace(/^"|"$/g, "")); return Object.fromEntries(cols.map((k, i) => [k, c[i]])); }); };
const out = (d) => writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(d, null, 1));
// Training compute of fifteen landmark AI systems, 1950-2026, in FLOP (Epoch AI via OWID).
const pick = ["Theseus", "Perceptron Mark I", "ADALINE", "NetTalk (dictionary)", "TD-Gammon", "LeNet-5", "AlexNet", "Word2Vec (large)", "AlphaGo Lee", "Transformer (2017)", "GPT-2 (1.5B)", "GPT-3 175B (davinci)", "GPT-4 (Mar 2023)", "GPT-4.5", "GPT-6 Astra"];
const rows = await owid("artificial-intelligence-training-computation");
out(pick.map((p) => { const r = rows.find((x) => x.entity === p); return { system: p.replace(/ \((dictionary|large|2017|1\.5B|Mar 2023)\)| 175B \(davinci\)/, ""), date: r.day, flop: +r.training_compute_flop }; }));
