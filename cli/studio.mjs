// `chartreuse studio <id> [--look look.json]`: prints the Studio link for a chart (and your look), to open in a browser.
// No server: the Studio is a page on the Chartreuse site (CHARTREUSE_URL), and the look travels in the link.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { SITE } from "./site.mjs";

export function studio(argv) {
  const id = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--look");
  const at = argv.indexOf("--look"), file = at >= 0 ? argv[at + 1] : argv.find((a) => a.startsWith("--look="))?.slice(7);
  if (!id || argv.includes("--help")) { console.log("chartreuse studio <id> [--look look.json]   the Studio link for a chart: set type, size and motion, then copy the render command"); return; }
  let q = "";
  if (file) {
    const p = resolve(file); if (!existsSync(p)) { console.error(`No look file at ${p}`); process.exit(1); }
    let json; try { json = JSON.parse(readFileSync(p, "utf8")); } catch (e) { console.error(`${file} is not valid JSON: ${e.message}`); process.exit(1); }
    q = `?look=${Buffer.from(JSON.stringify(json)).toString("base64url")}`; // the Studio checks it and says what it couldn't use
  }
  console.log(`${SITE}/studio/${encodeURIComponent(id)}${q}`);
}
