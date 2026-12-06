// Builds the agent-facing files from every chart's meta.json, and checks each chart against the contract.
//   public/catalog.json      every chart: id, name, family, summary, use/avoid, fields, urls
//   public/llms.txt          what Chartreuse is, how to choose, links (read this first)
//   public/llms-full.txt     the whole catalogue in one file
//   public/charts/<id>.md    one answer-first page per chart (the docs page's Markdown twin)
//   public/charts/<id>.json  the manifest; public/charts/<id>.data.json its example data
//   public/schema/v1/meta.json  JSON Schema for meta.json
// Exit 1 with every problem listed when a chart breaks the contract.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { FAMILIES as FAMS, INTERACTIVE as IK } from "../src/lib/types.ts";
const INTERACTIVE: readonly string[] = IK;
import { PHYSICS_KEYS as PK } from "../src/lib/look.ts";
const PHYSICS_KEYS: readonly string[] = PK;
import { PRO_ON_SALE, PRO_NOT_RELEASED, proNotReleased } from "../cli/offer.mjs"; // free first: no price or Buy wording until CHARTREUSE_PRO_SALE=1

const FAMILIES: Record<string, string> = Object.fromEntries(FAMS.map((f) => [f.id, f.name]));
const FIELD_TYPES = ["number", "category", "date", "year", "place", "text", "id"];
const NUM_FORMATS = ["percent", "count", "decimal", "currency", "compact"];
const ROOT = new URL("..", import.meta.url).pathname, CH = join(ROOT, "src/charts"), PUB = join(ROOT, "public");

export type Problem = { id: string; problem: string };
// meta.mobile, mobileNote, mobileChecked, ratios, bestRatio (docs/mobile.md): from the mobile audit. Returns the problems, empty when valid.
const FITS = ["works", "adapts", "desktop"], RATIOS = ["16:9", "1:1", "4:5", "9:16"];
export function checkMobile(m: any): string[] {
  const out: string[] = [];
  if (!FITS.includes(m?.mobile)) out.push(`mobile must be one of ${FITS.join(", ")} (run the mobile audit, docs/mobile.md)`);
  if (typeof m?.mobileNote !== "string" || !m.mobileNote.trim() || m.mobileNote.length > 140) out.push("mobileNote: one line, 1–140 characters, saying why");
  if (typeof m?.mobileChecked !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(m.mobileChecked)) out.push("mobileChecked must be a date, YYYY-MM-DD");
  if (!Array.isArray(m?.ratios) || m.ratios.some((r: any) => !RATIOS.includes(r))) out.push(`ratios: a list from ${RATIOS.join(", ")} (may be empty)`);
  if (!RATIOS.includes(m?.bestRatio)) out.push(`bestRatio must be one of ${RATIOS.join(", ")}`);
  return out;
}
export const mobileLabel = (m: any) => (m?.mobile === "works" ? "Works on mobile" : m?.mobile === "adapts" ? "Adapts to mobile" : "Not recommended for mobile");
const ratioText = (m: any) => (m.ratios?.length ? `${m.ratios.join(", ")} (best ${m.bestRatio})` : `none passed; closest ${m.bestRatio}`);
export function loadAll() {
  const out: any[] = [], problems: Problem[] = [];
  if (!existsSync(CH)) return { out, problems };
  for (const fam of readdirSync(CH)) { const fd = join(CH, fam); if (!statSync(fd).isDirectory()) continue;
    for (const id of readdirSync(fd)) { const d = join(fd, id); if (!statSync(d).isDirectory()) continue;
      const p = (s: string) => problems.push({ id: `${fam}/${id}`, problem: s });
      for (const f of ["meta.json", "data.json", "index.ts"]) if (!existsSync(join(d, f))) p(`missing ${f}`);
      if (!existsSync(join(d, "meta.json"))) continue;
      let m: any; try { m = JSON.parse(readFileSync(join(d, "meta.json"), "utf8")); } catch (e) { p(`meta.json is not valid JSON: ${(e as Error).message}`); continue; }
      if (m.id !== id) p(`meta.id "${m.id}" must equal the folder name "${id}"`);
      if (m.family !== fam) p(`meta.family "${m.family}" must equal the folder "${fam}"`);
      if (!FAMILIES[m.family]) p(`family must be one of ${Object.keys(FAMILIES).join(", ")}`);
      if (!["free", "pro"].includes(m.tier)) p(`tier must be "free" or "pro"`);
      for (const k of ["name", "summary", "title", "subtitle", "howToRead", "motion", "sound"]) if (typeof m[k] !== "string" || !m[k].trim()) p(`${k}: a non-empty string`);
      for (const k of ["useWhen", "avoidWhen", "interactions", "tags"]) if (!Array.isArray(m[k]) || !m[k].length) p(`${k}: a non-empty list`);
      if (!Array.isArray(m.fields) || !m.fields.length) p("fields: list the fields of data.json"); else m.fields.forEach((f: any, i: number) => { if (!f.name || !FIELD_TYPES.includes(f.type) || !f.description) p(`fields[${i}]: needs name, type (${FIELD_TYPES.join("|")}) and description`);
        if (f.type === "number" && (typeof f.unit !== "string" || !f.unit.trim())) p(`fields[${i}] "${f.name}": a number field needs its unit as readers see it ("%", "people", "USD", "°C")`);
        if (f.format != null && !NUM_FORMATS.includes(f.format)) p(`fields[${i}].format must be one of ${NUM_FORMATS.join(", ")}`);
        if (f.percentOnly && f.format !== "percent") p(`fields[${i}]: percentOnly fields must have format "percent"`); });
      const s = m.source || {}; for (const k of ["title", "publisher", "url", "license", "retrieved"]) if (!s[k]) p(`source.${k} is required (real public data, with its licence)`);
      if (s.url && !/^https:\/\//.test(s.url)) p("source.url must be an https link");
      if (/neha|n3n/i.test(JSON.stringify(s))) p("source must be public data, not Neha's own datasets");
      checkMobile(m).forEach(p);
      if (m.interactive != null && (!Array.isArray(m.interactive) || !m.interactive.length || m.interactive.some((k: any) => !INTERACTIVE.includes(k)))) p(`interactive: a list from ${INTERACTIVE.join(", ")} (hover doesn't count)`);
      if (m.physics != null && (!Array.isArray(m.physics) || !m.physics.length || m.physics.some((k: any) => !PHYSICS_KEYS.includes(k)))) p(`physics: a list of the settings the chart reads, from ${PHYSICS_KEYS.join(", ")}`);
      try { const data = JSON.parse(readFileSync(join(d, "data.json"), "utf8")); if (data == null || (Array.isArray(data) && !data.length)) p("data.json is empty"); m.__data = data; } catch (e) { if (existsSync(join(d, "data.json"))) p(`data.json is not valid JSON: ${(e as Error).message}`); }
      out.push(m); } }
  const seen = new Map<string, number>(); out.forEach((m) => seen.set(m.id, (seen.get(m.id) || 0) + 1)); for (const [id, n] of seen) if (n > 1) problems.push({ id, problem: "duplicate id" });
  return { out, problems };
}

const md = (m: any) => `# ${m.name}

> ${m.summary}

- Data type: ${FAMILIES[m.family]} (\`${m.family}\`)
- ${m.tier === "pro" && !PRO_ON_SALE ? `${PRO_NOT_RELEASED}: its code is not available; try it on its page, or use a free chart of the same data type (\`${m.family}\`)` : `${m.tier === "pro" ? "Pro ($49 once; the code comes from the private repo buyers get access to)" : "Free (MIT)"}: install with \`npx chartreuse add ${m.id}\`, or registry item \`/${m.tier === "pro" ? "api/" : ""}r/${m.id}.json\``}
- Example: **${m.title}** (${m.subtitle})
- How to read it: ${m.howToRead}
${m.interactive?.length ? `- Interactive: ${m.interactive.join(", ")}\n` : ""}- Phone: ${mobileLabel(m)} (${m.mobileNote}) · Video formats: ${ratioText(m)}

## Use it when
${m.useWhen.map((x: string) => `- ${x}`).join("\n")}

## Avoid it when
${m.avoidWhen.map((x: string) => `- ${x}`).join("\n")}

## Fields (data.json)
${m.fields.map((f: any) => `- \`${f.name}\` (${f.type}${f.unit ? `, unit "${f.unit}"${f.format ? `, format ${f.format}` : ""}${f.percentOnly ? ", must stay a percentage" : ""}` : ""}): ${f.description}`).join("\n")}${m.fields.some((f: any) => f.type === "number" && !f.fixed && !f.percentOnly) ? "\n\nUnits are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data." : ""}

## Interactions, motion, sound
${m.interactions.map((x: string) => `- ${x}`).join("\n")}
- Motion: ${m.motion}
- Sound: ${m.sound} (sound is off until the viewer turns it on)${m.physics?.length ? `\n- Physics settings: ${m.physics.join(", ")} (the Studio's Physics section, a look's \`physics\`, or \`render --physics key=value\`; docs/look-format.md)` : ""}

## Example spec
\`\`\`json
${JSON.stringify({ chart: m.id, title: m.title, subtitle: m.subtitle, data: `/charts/${m.id}.data.json` }, null, 2)}
\`\`\`

## Source
${m.source.title}, ${m.source.publisher} (${m.source.license}), retrieved ${m.source.retrieved}: ${m.source.url}${m.note ? `\n\nNote: ${m.note}` : ""}${m.reference ? `\n\nInspired by: [${m.reference.title}](${m.reference.url}), ${m.reference.author} (linked, not copied).` : ""}

Live: /charts/${m.id} · Manifest: /charts/${m.id}.json · Tags: ${m.tags.join(", ")}
`;

function main() {
  const { out, problems } = loadAll();
  mkdirSync(join(PUB, "charts"), { recursive: true }); mkdirSync(join(PUB, "schema/v1"), { recursive: true });
  const ok = out.filter((m) => !problems.some((p) => p.id.endsWith("/" + m.id)));
  const strip = (m: any) => { const { __data, ...r } = m; return r; };
  for (const m of ok) { writeFileSync(join(PUB, "charts", `${m.id}.md`), md(m)); writeFileSync(join(PUB, "charts", `${m.id}.json`), JSON.stringify(strip(m), null, 2)); writeFileSync(join(PUB, "charts", `${m.id}.data.json`), JSON.stringify(m.__data)); }
  const cat = ok.map((m) => ({ id: m.id, name: m.name, family: m.family, tier: m.tier, summary: m.summary, useWhen: m.useWhen, avoidWhen: m.avoidWhen, fields: m.fields, tags: m.tags, mobile: m.mobile, mobileNote: m.mobileNote, ratios: m.ratios, bestRatio: m.bestRatio, page: `/charts/${m.id}`, markdown: `/charts/${m.id}.md`, manifest: `/charts/${m.id}.json` }));
  writeFileSync(join(PUB, "catalog.json"), JSON.stringify({ name: "Chartreuse", version: "0.1.0", count: cat.length, families: FAMILIES, charts: cat }, null, 2));
  const byFam = Object.keys(FAMILIES).map((f) => `## ${FAMILIES[f]} (\`${f}\`)\n${ok.filter((m) => m.family === f).map((m) => `- [${m.name}](/charts/${m.id}.md)${m.tier === "pro" ? " (Pro)" : ""}: ${m.summary} ${mobileLabel(m)}; formats ${m.ratios.length ? m.ratios.join(", ") : "none"}.`).join("\n")}`).join("\n\n");
  writeFileSync(join(PUB, "llms.txt"), `# Chartreuse

> A chart library with motion and sound, built for people and agents: ${cat.length} chart types grouped by data type, each live with real public data and its source.

How to choose a chart: decide what data you have first (${FAMS.map((f) => `${f.name.toLowerCase()} (\`${f.id}\`)`).join(", ")}), then read the "use it when / avoid it when" of each chart in that type. Every chart has a Markdown page, a manifest (JSON) and example data.

## Use the code
${PRO_ON_SALE ? `${ok.filter((m) => m.tier === "free").length} charts are free (MIT); ${ok.filter((m) => m.tier === "pro").length} marked (Pro) come with Pro, $49 once ([pricing](/pricing)), which gives your GitHub account access to the private repo; Pro code is MIT once bought.`
  : `${ok.filter((m) => m.tier === "free").length} charts are free (MIT). ${proNotReleased(ok.filter((m) => m.tier === "pro").length)} Charts marked (Pro) have no code available yet; choose a free chart of the same data type.`} Charts install as source into the project, with no runtime package:
- CLI: \`npx chartreuse add <id>\` (Pro charts use your GitHub login: \`gh auth login\` or env \`GITHUB_TOKEN\`)
- Registry (shadcn format): [/r/index.json](/r/index.json) lists every item; free items at \`/r/<id>.json\`; Pro items in the private GitHub repo named in the index
- MCP server: \`npx -y chartreuse mcp\` (stdio), tools list_families, suggest_charts, profile_data, get_chart, get_example_data, get_code; listed as \`io.github.neha-nupoor/chartreuse\`
- Agent skill: \`skill/chartreuse/SKILL.md\` in the repo (pick by data type, install, mount with real data, theme, render); also in the Claude Code plugin (\`.claude-plugin/\`)
- Video: \`npx chartreuse render <id> --data rows.csv --format mp4|gif|png --size 1080x1920\`; brand theme: \`npx chartreuse theme --from "#hex,#hex"\`
- Draw one: \`mount(el, render, { meta, data })\` from \`chartreuse/lib/mount\`, styles in \`chartreuse/chartreuse.css\`

## Read more
- Answer pages, one per data type: ${FAMS.map((f) => `[${f.name.toLowerCase()}](/for/${f.id}/)`).join(", ")}
- [Animated charts for video](/guides/animated-charts-for-video/) · [How Chartreuse compares](/compare/) with Recharts, Chart.js, D3, Flourish and Datawrapper
- [Full catalogue in one file](/llms-full.txt)
- [catalog.json](/catalog.json): every chart with its fields and use/avoid lists
- [Schema for meta.json](/schema/v1/meta.json)
- Colours: six Iroshizuku inks in a fixed order, never more than six; sound off until the viewer turns it on; motion subtle.

${byFam}
`);
  writeFileSync(join(PUB, "llms-full.txt"), ok.map(md).join("\n---\n\n"));
  writeFileSync(join(PUB, "schema/v1/meta.json"), JSON.stringify({ $schema: "https://json-schema.org/draft/2020-12/schema", title: "Chartreuse chart meta", type: "object",
    required: ["id", "name", "family", "tier", "summary", "title", "subtitle", "howToRead", "useWhen", "avoidWhen", "fields", "interactions", "motion", "sound", "tags", "source", "mobile", "mobileNote", "mobileChecked", "ratios", "bestRatio"],
    properties: { id: { type: "string", pattern: "^[a-z0-9-]+$" }, name: { type: "string" }, family: { enum: Object.keys(FAMILIES) }, tier: { enum: ["free", "pro"] }, summary: { type: "string" }, title: { type: "string" }, subtitle: { type: "string" }, howToRead: { type: "string" },
      useWhen: { type: "array", items: { type: "string" }, minItems: 1 }, avoidWhen: { type: "array", items: { type: "string" }, minItems: 1 }, interactions: { type: "array", items: { type: "string" } }, interactive: { type: "array", items: { enum: [...INTERACTIVE] }, minItems: 1, description: "what the reader can do beyond hover and Play" }, motion: { type: "string" }, sound: { type: "string" }, tags: { type: "array", items: { type: "string" } },
      fields: { type: "array", items: { type: "object", required: ["name", "type", "description"], properties: { name: { type: "string" }, type: { enum: FIELD_TYPES }, description: { type: "string" }, unit: { type: "string", description: "how a number reads to people: %, people, USD, °C; required for number fields" }, format: { enum: NUM_FORMATS }, fixed: { type: "boolean", description: "a position or identifier, not an amount" }, percentOnly: { type: "boolean", description: "the chart only works for shares of a whole; format must be percent" } } } },
      source: { type: "object", required: ["title", "publisher", "url", "license", "retrieved"] },
      mobile: { enum: FITS }, mobileNote: { type: "string", maxLength: 140 }, mobileChecked: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, ratios: { type: "array", items: { enum: RATIOS } }, bestRatio: { enum: RATIOS } } }, null, 2));
  const counts = Object.keys(FAMILIES).map((f) => `${f} ${ok.filter((m) => m.family === f).length}`).join(" · ");
  console.log(`catalog: ${ok.length} charts · ${counts}`);
  if (problems.length) { console.error(`\n${problems.length} problems:\n` + problems.map((p) => `  ${p.id}: ${p.problem}`).join("\n")); process.exitCode = 1; }
}
if (import.meta.url === `file://${process.argv[1]}`) main();
