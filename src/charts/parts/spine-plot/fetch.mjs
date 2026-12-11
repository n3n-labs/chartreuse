// node src/charts/parts/spine-plot/fetch.mjs: who survived the Titanic, by class and sex (British Board of Trade inquiry, 1912; R datasets via Rdatasets).
import { writeFileSync } from "node:fs";
const rows = (await (await fetch("https://vincentarelbundock.github.io/Rdatasets/csv/datasets/Titanic.csv")).text()).trim().split("\n").slice(1).map((l) => l.replace(/"/g, "").split(","));
const out = [];
for (const cls of ["1st", "2nd", "3rd", "Crew"]) for (const sex of ["Female", "Male"]) {
  const m = rows.filter((r) => r[1] === cls && r[2] === sex);
  out.push({ class: cls, sex, survived: m.filter((r) => r[4] === "Yes").reduce((s, r) => s + +r[5], 0), died: m.filter((r) => r[4] === "No").reduce((s, r) => s + +r[5], 0) });
}
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(out, null, 1));
console.log(out);
