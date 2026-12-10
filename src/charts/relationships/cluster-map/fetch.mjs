// SAMPLE DATA, labelled as such in meta.json: 456 requests to an AI coding agent, placed on a 2D map the way an embedding
// plus UMAP would place them, and grouped into topic clusters. Written for this example with a seeded generator: no public
// dataset publishes per-request embeddings with topic labels. The topics and their rough order follow Anthropic's Clio
// write-up (web and mobile app development the largest, then education and business uses). Any points with x, y and a
// cluster fit the same shape: customer segments, document embeddings, survey answers, species measurements.
import { writeFileSync } from "node:fs";
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const C = [
  ["Build web and mobile apps", 120, [[-2.2, 1.0, 1.0, 0.7], [-1.0, 1.9, 0.6, 0.5]], ["Add a login page", "Fix a React state bug", "Make the layout work on phones", "Build a REST endpoint", "Add dark mode", "Set up a Next.js app"]],
  ["Debug and fix errors", 92, [[0.4, 0.2, 0.8, 0.6], [1.2, -0.6, 0.5, 0.5]], ["Why does this test fail", "Explain this stack trace", "Fix a memory leak", "Find an off-by-one error", "Make the build pass"]],
  ["Analyse data", 78, [[2.6, 2.0, 0.7, 0.8]], ["Clean a CSV", "Write a SQL query", "Plot sales by month", "Find outliers", "Join two tables in pandas"]],
  ["Write docs and tests", 66, [[-0.4, -2.3, 0.9, 0.5]], ["Write unit tests", "Document this API", "Write a README", "Add type hints", "Explain this module"]],
  ["Learn a concept", 58, [[-2.8, -1.4, 0.6, 0.7]], ["What is a closure", "Explain big O", "Teach me async and await", "How do hash maps work", "What is a monad"]],
  ["Set up cloud and CI", 42, [[2.9, -1.9, 0.5, 0.6]], ["Write a Dockerfile", "Fix the GitHub Actions run", "Deploy to a server", "Set up a cron job", "Configure Terraform"]],
];
const points = [];
for (const [cluster, n, blobs, words] of C) for (let i = 0; i < n; i++) {
  const [cx, cy, sx, sy] = blobs[i % blobs.length];
  points.push({ x: +(cx + gauss() * sx * 0.55).toFixed(3), y: +(cy + gauss() * sy * 0.55).toFixed(3), cluster, label: words[Math.floor(rnd() * words.length)] });
}
const row = (o) => JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "');
writeFileSync(new URL("./data.json", import.meta.url), `{\n "sample": true,\n "points": [\n  ${points.map(row).join(",\n  ")}\n ]\n}\n`);
console.log(points.length);
