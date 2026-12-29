// After every HTML page is built: wrap each page's body in Cloudflare's <!--email_off--> ... <!--/email_off--> markers.
// Cloudflare's Email Address Obfuscation reads "chartreuse@0.1.6" (the pinned install line) as an email address and
// rewrites it to "[email protected]" in the raw HTML; browsers decode it, but agents and crawlers that read raw HTML
// saw a broken install command (29 Dec, after the pin). The site shows no email addresses that need hiding.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
export function emailOff(html) {
  if (html.includes("<!--email_off-->")) return html;
  const open = html.match(/<body[^>]*>/i); if (!open) return html;
  const i = open.index + open[0].length, j = html.lastIndexOf("</body>");
  if (j < i) return html;
  return html.slice(0, i) + "<!--email_off-->" + html.slice(i, j) + "<!--/email_off-->" + html.slice(j);
}
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") ? [p] : []; });
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] || "dist"; if (!existsSync(dir)) { console.log(`email-off: no ${dir}`); process.exit(0); }
  let n = 0; for (const f of walk(dir)) { const t = readFileSync(f, "utf8"), o = emailOff(t); if (o !== t) { writeFileSync(f, o); n++; } }
  console.log(`email-off: ${n} pages marked`);
}
