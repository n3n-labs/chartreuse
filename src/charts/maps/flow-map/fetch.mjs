// The ten busiest domestic and ten busiest international flight routes of 2025, by scheduled seats both ways.
// Seats: OAG via Wikipedia "List of busiest passenger flight routes". Airport positions: each airport's coordinates (rounded).
import { writeFileSync } from "node:fs";
const AP = { "Jeju": [126.49, 33.51], "Seoul–Gimpo": [126.79, 37.56], "Sapporo–Chitose": [141.69, 42.78], "Tokyo–Haneda": [139.78, 35.55], "Fukuoka": [130.45, 33.59], "Hanoi": [105.81, 21.22],
  "Ho Chi Minh City": [106.66, 10.82], "Jeddah": [39.16, 21.68], "Riyadh": [46.70, 24.96], "Sydney": [151.18, -33.95], "Melbourne": [144.84, -37.67], "Naha": [127.65, 26.2], "Mumbai": [72.87, 19.09],
  "Delhi": [77.1, 28.56], "Beijing–Capital": [116.6, 40.08], "Shanghai–Hongqiao": [121.34, 31.2], "Shenzhen": [113.81, 22.64], "Hong Kong": [113.92, 22.31], "Taipei-Taoyuan": [121.23, 25.08],
  "Cairo": [31.41, 30.12], "Kuala Lumpur": [101.71, 2.75], "Singapore": [103.99, 1.36], "Seoul-Incheon": [126.44, 37.46], "Tokyo-Narita": [140.39, 35.77], "Osaka-Kansai": [135.24, 34.43],
  "Jakarta": [106.66, -6.13], "Dubai": [55.36, 25.25], "Bangkok-Suvarnabhumi": [100.75, 13.69], "London–Heathrow": [-0.45, 51.47], "New York–JFK": [-73.78, 40.64] };
const t = (await (await fetch("https://en.wikipedia.org/w/api.php?action=parse&page=List_of_busiest_passenger_flight_routes&prop=wikitext&format=json&formatversion=2")).json()).parse.wikitext;
const table = (head, kind) => { const i = t.indexOf(head), s = t.slice(i, t.indexOf("\n|}", i));
  return s.split("\n|-").slice(1).map((r) => r.replace(/<ref[^>]*\/>|<ref.*?<\/ref>/gs, "")).map((r) => { const rank = r.match(/^\s*\n?\|\s*(?:align="center"\s*\|)?\s*(?:\[\[[^|\]]+\|)?(\d+)/), names = [...r.matchAll(/\[\[[^|\]]+ (?:International )?(?:Airport|airport)[^|\]]*\|([^\]]+)\]\]|\[\[(?:Changi Airport|Haneda Airport|Heathrow Airport|Narita International Airport|Kansai International Airport)\|([^\]]+)\]\]/g)].map((m) => (m[1] || m[2]).trim()),
    seats = [...r.matchAll(/\|\s*([\d,]{7,})/g)].map((m) => +m[1].replace(/,/g, ""));
    return rank && +rank[1] <= 10 && names.length === 2 && seats.length ? { kind, rank: +rank[1], a: names[0], b: names[1], seats: seats[0] } : null; }).filter(Boolean); };
const routes = [...table("==== Top 10 flight routes by available seats", "domestic"), ...table("== International flight routes (airport pairs) by available seats", "international")];
for (const r of routes) { if (!AP[r.a] || !AP[r.b]) throw new Error("no position for " + r.a + " or " + r.b); }
writeFileSync(new URL("./data.json", import.meta.url), JSON.stringify({ airports: AP, routes }, null, 1));
console.log(routes);
