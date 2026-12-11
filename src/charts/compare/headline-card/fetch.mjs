// Refresh data.json: people using the Internet worldwide, every year with a World figure (Our World in Data, from the
// International Telecommunication Union via the World Bank's World Development Indicators).
import { writeFileSync } from "node:fs";
const csv = await (await fetch("https://ourworldindata.org/grapher/number-of-internet-users.csv?v=1&csvType=full&useColumnShortNames=true")).text();
const rows = csv.trim().split("\n").slice(1).map((l) => l.split(",")).filter((c) => c[0] === "World").map((c) => ({ year: +c[2], users: Math.round(+c[3]) }));
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify(rows, null, 1) + "\n"); console.log(rows.length, rows[0], rows.at(-1));
