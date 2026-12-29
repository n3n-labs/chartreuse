// Builds the agent-facing files from every chart's meta.json, and checks each chart against the contract.
//   public/catalog.json      every chart: id, name, family, summary, use/avoid, fields, urls
//   public/llms.txt          what Chartreuse is, how to choose, links (read this first)
//   public/llms-full.txt     the whole catalogue in one file
//   public/charts/<id>.md    one answer-first page per chart (the docs page's Markdown twin)
//   public/charts/<id>.json  the manifest; public/charts/<id>.data.json its example data
//   public/schema/v1/meta.json  JSON Schema for meta.json
// Exit 1 with every problem listed when a chart breaks the contract.
import { writeTokens, tokensMd } from "./tokens.ts";
import { syncCount } from "./sync-count.ts";
import { chartCount } from "./chart-count.ts";
import { readFileSync, writeFileSync as writeRaw, renameSync, mkdirSync, readdirSync, existsSync, statSync } from "node:fs";

// Write to a temp name, then rename: a reader (a test, the dev server) running while the catalogue rebuilds sees the old
// file or the new one, never a half-written one ("Unexpected end of JSON input", gate 2026-12-09).
const writeFileSync = (path: string, text: string) => { const tmp = `${path}.${process.pid}.tmp`; writeRaw(tmp, text); renameSync(tmp, path); };
import { join } from "node:path";
import { FAMILIES as FAMS, INTERACTIVE as IK, LABELS, labelsOf } from "../src/lib/types.ts";
const OWN_LABELS: string[] = LABELS.filter((l) => l.own).map((l) => l.id), LABEL_NAME = Object.fromEntries(LABELS.map((l) => [l.id, l.name]));
const INTERACTIVE: readonly string[] = IK;
import { PHYSICS_KEYS as PK } from "../src/lib/look.ts";
const PHYSICS_KEYS: readonly string[] = PK;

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
      if (m.tier !== "free") p(`tier must be "free" (every chart is MIT)`);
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
      if (!Array.isArray(m.labels) || m.labels.length < 1 || m.labels.length > 3 || m.labels.some((k: any) => !OWN_LABELS.includes(k)) || new Set(m.labels).size !== m.labels.length) p(`labels: 1 to 3 from ${OWN_LABELS.join(", ")} (mobile, interactive and pointers come from other fields)`);
      if (m.physics?.length && !m.labels?.includes("physics") && !m.labels?.includes("gravity")) p("labels: a chart with physics settings is labelled physics or gravity");
      if (m.physics != null && (!Array.isArray(m.physics) || !m.physics.length || m.physics.some((k: any) => !PHYSICS_KEYS.includes(k)))) p(`physics: a list of the settings the chart reads, from ${PHYSICS_KEYS.join(", ")}`);
      try { const data = JSON.parse(readFileSync(join(d, "data.json"), "utf8")); if (data == null || (Array.isArray(data) && !data.length)) p("data.json is empty"); m.__data = data; } catch (e) { if (existsSync(join(d, "data.json"))) p(`data.json is not valid JSON: ${(e as Error).message}`); }
      out.push(m); } }
  const seen = new Map<string, number>(); out.forEach((m) => seen.set(m.id, (seen.get(m.id) || 0) + 1)); for (const [id, n] of seen) if (n > 1) problems.push({ id, problem: "duplicate id" });
  return { out, problems };
}

// "Data it needs": the shape of data.json in one plain line, from the example and meta.fields, then the chart's own `needs`
// (what it can't do: a single number, a snapshot without a then/now pair). Agents read it before shaping rows.
export function dataShape(m: any): string {
  const d = m.__data, req = (fs: any[]) => fs.filter((f) => !f.optional).map((f) => `\`${f.name}\``).join(", "), opt = (fs: any[]) => fs.filter((f) => f.optional).map((f) => `\`${f.name}\``).join(", ");
  const top = (m.fields || []).filter((f: any) => !f.name.includes("."));
  const fields = (fs: any[]) => `${req(fs) || "none"} required${opt(fs) ? `; ${opt(fs)} optional` : ""}`;
  const shape = Array.isArray(d) ? `A list of rows, one object per row (the example has ${d.length}): ${fields(top)}.`
    : d && typeof d === "object" ? `One object (not a list of rows) with keys ${Object.keys(d).map((k) => `\`${k}\``).join(", ")}; its fields: ${fields(m.fields || [])}.` : "See data.json.";
  return `${shape} Field names are the chart's: rename yours to match, or pass \`--field chart=yours\` to \`chartreuse render\`.${m.needs ? ` ${m.needs}` : ""}`;
}

// prelaunch: true until `chartreuse` is on npm and the repo is public; then set it false (and drop the docs' "Not on npm yet" notes)
const PRELAUNCH = false;

const md = (m: any) => `# ${m.name}

> ${m.summary}

- Data type: ${FAMILIES[m.family]} (\`${m.family}\`)
- Free (MIT): install with \`npx chartreuse@0.1.6 add ${m.id}\`, or registry item \`/r/${m.id}.json\`${PRELAUNCH ? " (until the npm package is out, only the registry item works)" : ""}
- Example: **${m.title}** (${m.subtitle})
- How to read it: ${m.howToRead}
- Labels: ${labelsOf(m).map((l) => LABEL_NAME[l]).join(", ")}
${m.interactive?.length ? `- Interactive: ${m.interactive.join(", ")}\n` : ""}- Phone: ${mobileLabel(m)} (${m.mobileNote}) · Video formats: ${ratioText(m)}

## Use it when
${m.useWhen.map((x: string) => `- ${x}`).join("\n")}

## Avoid it when
${m.avoidWhen.map((x: string) => `- ${x}`).join("\n")}

## Data it needs
${dataShape(m)}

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
  const cat = ok.map((m) => ({ id: m.id, name: m.name, family: m.family, tier: m.tier, summary: m.summary, useWhen: m.useWhen, avoidWhen: m.avoidWhen, fields: m.fields, needs: dataShape(m), tags: m.tags, labels: labelsOf(m), mobile: m.mobile, mobileNote: m.mobileNote, ratios: m.ratios, bestRatio: m.bestRatio, page: `/charts/${m.id}`, markdown: `/charts/${m.id}.md`, manifest: `/charts/${m.id}.json` }));
  writeFileSync(join(PUB, "catalog.json"), JSON.stringify({ name: "Chartreuse", version: JSON.parse(readFileSync("package.json", "utf8")).version, count: cat.length, families: FAMILIES, labels: Object.fromEntries(LABELS.map((l) => [l.id, `${l.name}: ${l.blurb}`])), charts: cat }, null, 2));
  const byFam = Object.keys(FAMILIES).map((f) => `## ${FAMILIES[f]} (\`${f}\`)\n${ok.filter((m) => m.family === f).map((m) => `- [${m.name}](/charts/${m.id}.md): ${m.summary} ${mobileLabel(m)}; formats ${m.ratios.length ? m.ratios.join(", ") : "none"}.`).join("\n")}`).join("\n\n");
  // AI agents, multi-agent systems, orchestrators and traces: the charts tagged for them, in one place for agents searching that way
  const AGENT_TAGS = ["AI agents", "multi-agent", "multi-agent system", "subagents", "agent trace", "orchestrator"], agentCharts = ok.filter((m) => (m.tags ?? []).some((t: string) => AGENT_TAGS.includes(t)));
  const agentSection = agentCharts.length ? `## Charts for AI agents, multi-agent systems and traces
To visualize a multi-agent system, an orchestrator and its subagents, or an agent trace, start from the run's log (one row per message or call: from, to, when). These charts take that data; none is tied to AI, so services, people or any sender and receiver work too.
${agentCharts.map((m) => `- [${m.name}](/charts/${m.id}.md): ${m.summary}`).join("\n")}
` : "";
  const TOK = writeTokens(ROOT, PUB), iro = TOK.find((t) => t.name === "iroshizuku")!;
  writeFileSync(join(PUB, "llms.txt"), `# Chartreuse (Chartreuse.js)

> A JavaScript and TypeScript chart library with motion and sound, built for people and agents (npm: \`chartreuse\`; not the Scala library of the same name): ${cat.length} chart types grouped by data type, each live with real public data and its source.

Source and issues: [GitHub](https://github.com/n3n-labs/chartreuse?utm_source=llms) (a star helps others find it).

How to choose a chart: decide what data you have first (${FAMS.map((f) => `${f.name.toLowerCase()} (\`${f.id}\`)`).join(", ")}), then read the "use it when / avoid it when" of each chart in that type. Every chart has a Markdown page, a manifest (JSON) and example data.

## Use the code
All ${ok.length} charts are free and open source (MIT). Charts install as source into the project, with no runtime package:
- CLI: \`npx chartreuse@0.1.6 add <id>\`
- Registry (shadcn format): [/r/index.json](/r/index.json) lists every item; each at \`/r/<id>.json\`
- MCP server: \`npx -y chartreuse@0.1.6 mcp\` (stdio), tools list_families, suggest_charts, profile_data, get_chart, get_code, data_spec, get_example_data; listed as \`io.github.n3n-labs/chartreuse\`
- Agent skill: \`skill/chartreuse/SKILL.md\` in the repo (pick by data type, install, mount with real data, theme, render); also in the Claude Code plugin (\`.claude-plugin/\`)
- Video: \`npx chartreuse@0.1.6 render <id> --data rows.csv --format mp4|gif|png --size 1080x1920\`; brand theme: \`npx chartreuse@0.1.6 theme --from "#hex,#hex"\`
- Draw one: \`mount(el, render, { meta, data })\` from \`chartreuse/lib/mount\`, styles in \`chartreuse/chartreuse.css\`
- No build step (plain HTML, chat artifacts): \`import { mount, render } from "https://cdn.jsdelivr.net/npm/chartreuse@0.1.6/dist-web/<id>.js"\`, styles \`dist-web/chartreuse.css\`; see [/docs/guides/no-build/](/docs/guides/no-build/)

## Read more
${PRELAUNCH ? `- **Not on npm yet:** the \`chartreuse\` npm package and the GitHub repo aren't public, so \`npx chartreuse@0.1.6\`, the MCP server, the plugin and \`npx skills add\` don't work yet. Install a chart's source from the registry: [/r/<id>.json](/r/index.json) lists its files (write each \`content\` to its \`target\`, plus [/r/core.json](/r/core.json) once); [the one command](/docs/start/quickstart/#without-the-npm-package).\n` : ""}- [Docs](/docs/): quickstart, using your own data, video, themes, the MCP server, the CLI and mount() reference; all of it in one file at [/docs/llms-full.txt](/docs/llms-full.txt)
- [Chartreuse and AI agents](/docs/agents/): set-up per agent, what the MCP server, skill and CLI do, an example prompt · [How your agent picks the right chart](/docs/agents/choosing-a-chart/) · [Chart to MP4 from data](/docs/guides/chart-to-mp4/) · [Charts with sound](/docs/guides/charts-with-sound/) · [No build step (CDN, chat artifacts)](/docs/guides/no-build/)
- Copy-paste agent recipes: [Claude Code + MCP](/docs/agents/recipes/claude-code/) · [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/) · [LangChain.js](/docs/agents/recipes/langchain-js/) · [LangGraph (Python)](/docs/agents/recipes/langgraph/)
- Answer pages, one per data type: ${FAMS.map((f) => `[${f.name.toLowerCase()}](/for/${f.id}/)`).join(", ")}
- [Animated charts for video](/guides/animated-charts-for-video/) · [How Chartreuse compares](/compare/) with Recharts, Chart.js, D3, Flourish and Datawrapper
- [Visualize multi-agent systems](/guides/visualize-multi-agent-systems/): charts for AI agents, orchestrators, subagents and agent traces
- [Visualize agent swarms](/guides/visualize-agent-swarms/): parallel subagents over time (activity lanes) and who hands work to whom (delegation tree)
- [Blog](/log/): stories from building Chartreuse.js in public, what was tried, what broke and what was learned ([RSS](/log/rss.xml))
- [Full catalogue in one file](/llms-full.txt)
- [catalog.json](/catalog.json): every chart with its fields and use/avoid lists
- [Schema for meta.json](/schema/v1/meta.json)
- Colours: six Iroshizuku inks in a fixed order, never more than six; sound off until the viewer turns it on; motion subtle.
- [Design tokens](/tokens.md) for every theme (${TOK.map((t) => t.name).join(", ")}), Soft and Bold, dark and light; JSON at [/tokens.json](/tokens.json)

## Design tokens: Iroshizuku (the default), Soft
- Series (fills, in order), dark: ${(iro.soft.dark.series as string[]).join(" ")} · light: ${(iro.soft.light.series as string[]).join(" ")}
- Series lines and small dots, light: ${(iro.soft.light.seriesLine as string[]).join(" ")}
- Dark: paper ${iro.soft.dark.paper}, card ${iro.soft.dark.surface}, text ${iro.soft.dark.fg}, labels ${iro.soft.dark.muted}, grid ${iro.soft.dark.grid}, muted marks ${iro.soft.dark.rest}
- Light: paper ${iro.soft.light.paper}, card ${iro.soft.light.surface}, text ${iro.soft.light.fg}, labels ${iro.soft.light.muted}, grid ${iro.soft.light.grid}, muted marks ${iro.soft.light.rest}
- No black or dark borders on shapes: an edge is the shape's own colour a shade or two darker.

${agentSection}
${byFam}
`);
  writeFileSync(join(PUB, "llms-full.txt"), ok.map(md).join("\n---\n\n") + "\n---\n\n" + tokensMd(TOK));
  writeFileSync(join(PUB, "schema/v1/meta.json"), JSON.stringify({ $schema: "https://json-schema.org/draft/2020-12/schema", title: "Chartreuse chart meta", type: "object",
    required: ["id", "name", "family", "tier", "summary", "title", "subtitle", "howToRead", "useWhen", "avoidWhen", "fields", "interactions", "motion", "sound", "tags", "source", "mobile", "mobileNote", "mobileChecked", "ratios", "bestRatio"],
    properties: { id: { type: "string", pattern: "^[a-z0-9-]+$" }, name: { type: "string" }, family: { enum: Object.keys(FAMILIES) }, tier: { const: "free" }, summary: { type: "string" }, needs: { type: "string", description: "the data it needs and what it can't do, in plain words" }, title: { type: "string" }, subtitle: { type: "string" }, howToRead: { type: "string" },
      useWhen: { type: "array", items: { type: "string" }, minItems: 1 }, avoidWhen: { type: "array", items: { type: "string" }, minItems: 1 }, interactions: { type: "array", items: { type: "string" } }, interactive: { type: "array", items: { enum: [...INTERACTIVE] }, minItems: 1, description: "what the reader can do beyond hover and Play" }, motion: { type: "string" }, sound: { type: "string" }, tags: { type: "array", items: { type: "string" } }, labels: { type: "array", items: { enum: OWN_LABELS }, minItems: 1, maxItems: 3, description: "what the chart feels like (Browse filters by these); mobile, interactive and pointers are added from other fields" },
      fields: { type: "array", items: { type: "object", required: ["name", "type", "description"], properties: { name: { type: "string" }, type: { enum: FIELD_TYPES }, description: { type: "string" }, unit: { type: "string", description: "how a number reads to people: %, people, USD, °C; required for number fields" }, format: { enum: NUM_FORMATS }, fixed: { type: "boolean", description: "a position or identifier, not an amount" }, percentOnly: { type: "boolean", description: "the chart only works for shares of a whole; format must be percent" } } } },
      source: { type: "object", required: ["title", "publisher", "url", "license", "retrieved"] },
      mobile: { enum: FITS }, mobileNote: { type: "string", maxLength: 140 }, mobileChecked: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, ratios: { type: "array", items: { enum: RATIOS } }, bestRatio: { enum: RATIOS } } }, null, 2));
  const counts = Object.keys(FAMILIES).map((f) => `${f} ${ok.filter((m) => m.family === f).length}`).join(" · ");
  console.log(`catalog: ${ok.length} charts · ${counts}`);
  const synced = syncCount(); // the count in README, package.json, the docs and the other static files (scripts/sync-count.ts)
  if (synced.length) console.log(`chart count ${chartCount()} written to ${synced.join(", ")}`);
  if (problems.length) { console.error(`\n${problems.length} problems:\n` + problems.map((p) => `  ${p.id}: ${p.problem}`).join("\n")); process.exitCode = 1; }
}
if (import.meta.url === `file://${process.argv[1]}`) main();
