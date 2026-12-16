// Tell Bing, Yandex, Seznam, Naver and Yep (IndexNow) that every page in dist/sitemap.xml changed. Free, no sign-in.
// Run after a production deploy: node scripts/indexnow.mjs. The key file is public/<key>.txt, served at the site root.
// Google doesn't use IndexNow; it reads the sitemap (submitted in Search Console). chartreuse-hq seo.md.
import { readFileSync, readdirSync } from "node:fs";
const HOST = "chartreuse.dev";
const keyFile = readdirSync("public").find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) { console.error("indexnow: no public/<32 hex>.txt key file"); process.exit(1); }
const key = keyFile.slice(0, -4);
const urlList = [...readFileSync("dist/sitemap.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => new URL(u).host === HOST);
const res = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList }) });
console.log(`indexnow: ${urlList.length} URLs, HTTP ${res.status}`);
if (res.status >= 400) process.exit(1);
