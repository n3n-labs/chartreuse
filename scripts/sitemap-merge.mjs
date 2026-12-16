// After the docs build: fold the docs URLs (dist/docs/sitemap-*.xml, written by Astro) into dist/sitemap.xml, so one
// sitemap lists every page. Google Search Console showed "Couldn't fetch" for /docs/sitemap-index.xml on 15 Dec although
// it served valid XML; the main sitemap read fine. The docs index stays too (robots.txt names both).
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const main = "dist/sitemap.xml", dir = "dist/docs";
if (!existsSync(main) || !existsSync(dir)) { console.log("sitemap-merge: nothing to merge (run pages and docs:build first)"); process.exit(0); }
let xml = readFileSync(main, "utf8");
const have = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
const add = [];
for (const f of readdirSync(dir).filter((f) => /^sitemap-\d+\.xml$/.test(f)))
  for (const m of readFileSync(`${dir}/${f}`, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)) if (!have.has(m[1])) { have.add(m[1]); add.push(m[1]); }
xml = xml.replace("</urlset>", add.map((u) => `  <url><loc>${u}</loc></url>\n`).join("") + "</urlset>");
writeFileSync(main, xml);
console.log(`sitemap-merge: added ${add.length} docs URLs to sitemap.xml`);
