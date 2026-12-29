// The Chartreuse tools, defined once for any catalogue source (mcp/source.ts on Node, the site's own files in the
// remote server functions/mcp.ts): the MCP server (mcp/server.ts) registers them over stdio, and the AI SDK export
// (mcp/ai-sdk.ts, `chartreuse/ai-sdk`) hands the same ones to generateText/streamText. Each `run` returns a string or an
// object; the hosts turn it into their own result shape.
import { z } from "zod";
import { suggest } from "../src/lib/search.ts";
import type { ChartMeta } from "../src/lib/types.ts";
import { profile } from "./profile.ts";

export type Result = string | object;
export type ToolDef = { name: string; title: string; description: string; shape: z.ZodRawShape; run: (args: any) => Promise<Result> };
// Human titles for each tool. Every tool is read-only: it reads the public catalogue and changes nothing.
export const TITLES: Record<string, string> = { list_families: "List chart data types", suggest_charts: "Suggest charts for your data",
  profile_data: "Profile a data sample", get_chart: "Get a chart's page", get_code: "Get a chart's source code",
  data_spec: "Get the data shape a chart needs", get_example_data: "Get a chart's example data" };
export const ANNOTATIONS = (name: string) => ({ title: TITLES[name] ?? name, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false });
const text = (o: Result) => o; // each tool body below returns text(...); the host formats it

export const INSTRUCTIONS = "Chartreuse is a chart library with motion and sound. To pick a chart: call suggest_charts with what the reader should take away (and a data sample if you have one), read the top results' use/avoid lists with get_chart, then install it (`npx chartreuse@0.1.6 add <id>`) or fetch its source with get_code. Never invent data for a real chart; example data is for showing the form only.";

// Where the tools read the catalogue: mcp/source.ts (files or the site, on Node) or the Pages Function's own assets.
export type Source = { SITE: string; catalog: () => Promise<any>; manifest: (id: string) => Promise<any>; chartMarkdown: (id: string) => Promise<string | null>;
  exampleData: (id: string) => Promise<string | null>; registryItem: (id: string) => Promise<string> };

export function makeTools({ SITE, catalog, manifest, chartMarkdown, exampleData, registryItem }: Source): ToolDef[] {
const TOOLS: ToolDef[] = [];
const allManifests = async (): Promise<ChartMeta[]> => (await catalog()).charts as ChartMeta[]; // catalog rows carry every field search reads

const server = { tool: (name: string, description: string, shape: z.ZodRawShape, run: (a: any) => Promise<Result>) => { TOOLS.push({ name, title: TITLES[name] ?? name, description, shape, run }); } };

server.tool("list_families", "The data types Chartreuse groups its charts by, with how many charts each has.", {}, async () => {
  const c = await catalog(); return text(Object.entries(c.families).map(([id, name]) => ({ id, name, charts: c.charts.filter((x: any) => x.family === id).length })));
});

server.tool("suggest_charts", "Rank charts for what you want to show, in plain words, optionally with a sample of your data (CSV or JSON rows). Returns the best fits with why, mobile (works | adapts | desktop: whether it reads on a phone), ratios and best_ratio (the video formats it passes at), and the data profile.",
  { need: z.string().describe("what the reader should see or take away, e.g. 'how each region's life expectancy changed between two years'"),
    data_sample: z.string().optional().describe("a few rows of your data as CSV or a JSON array"), limit: z.number().int().min(1).max(20).optional(),
    verbose: z.boolean().optional().describe("include use/avoid lists and fields (default: compact id, name, why, summary)"),
    mobile_only: z.boolean().optional().describe("only charts that work on a phone (mobile: works or adapts): for mobile posts and phone video"),
    ratio: z.enum(["16:9", "1:1", "4:5", "9:16"]).optional().describe("only charts that pass at this video or image format, e.g. 9:16 for reels") },
  async ({ need, data_sample, limit = 6, verbose = false, mobile_only = false, ratio }) => {
    const all = await allManifests();
    let { hits, profile: prof } = suggest(need, data_sample, all);
    if (mobile_only) hits = hits.filter((h) => h.meta.mobile === "works" || h.meta.mobile === "adapts");
    if (ratio) hits = hits.filter((h) => h.meta.ratios?.includes(ratio));
    const top = hits.slice(0, limit);
    if (!verbose) return text({ ...(prof ? { profile_families: prof.families } : {}), suggestions: top.map((h) => ({ id: h.meta.id, name: h.meta.name, why: h.why, summary: h.meta.summary, mobile_ok: h.meta.mobile === "works" || h.meta.mobile === "adapts", mobile: h.meta.mobile, ratios: h.meta.ratios, best_ratio: h.meta.bestRatio,
      shape: h.meta.fields.map((f) => `${f.name}:${f.type}`).join(", ") })), next: "get_chart {id} for use/avoid, fields and an example; or call again with verbose:true" });
    return text({ profile: prof, suggestions: top.map((h) => ({ id: h.meta.id, name: h.meta.name, family: h.meta.family, mobile_ok: h.meta.mobile === "works" || h.meta.mobile === "adapts", mobile: h.meta.mobile, mobile_note: h.meta.mobileNote, ratios: h.meta.ratios, best_ratio: h.meta.bestRatio, summary: h.meta.summary, why: h.why,
      useWhen: h.meta.useWhen, avoidWhen: h.meta.avoidWhen, fields: h.meta.fields, live: `${SITE}/charts/${h.meta.id}`, markdown: `${SITE}/charts/${h.meta.id}.md` })) });
  });

server.tool("profile_data", "Describe a data sample: each field's type (number, category, year, date, place, text), how many distinct values, whether numbers look like shares of a whole, and which data types fit.",
  { data_sample: z.string().describe("CSV or a JSON array of rows") }, async ({ data_sample }) => text(profile(data_sample)));

server.tool("get_chart", "One chart's full page as Markdown (use/avoid, fields, interactions, motion, sound, physics settings, add-ons: its default callout and title underline, example spec, source) plus its manifest.",
  { id: z.string() }, async ({ id }) => { const m = await manifest(id); if (!m) return text(`No chart "${id}". Call suggest_charts or list_families first.`);
    // physics charts: the settings a look or `render --physics key=value` can change (docs/look-format.md)
    const phys = m.physics?.length ? `\n\n## Physics settings\nSupported keys: ${m.physics.join(", ")}. gravity, size and count multiply the chart's own (gravity 0.2-3, size 0.5-2, count 0.25-2); restitution, friction and drag are 0-1; seed is a whole number (the same seed gives the same video). Set them in a look's \`physics\` or with \`npx chartreuse@0.1.6 render ${id} --physics gravity=2 --physics restitution=0.8\`.` : "";
    const ad = addonsOf(m), adds = `\n\n## Add-ons\n${ad.length ? `Default: \`${JSON.stringify(ad)}\`.` : "No default add-ons."} ${ADDON_HOW}`;
    return text(`${await chartMarkdown(id)}${phys}${adds}\n\n## Manifest\n\`\`\`json\n${JSON.stringify(m, null, 2)}\n\`\`\`\n\nLive: ${SITE}/charts/${id}`); });

server.tool("get_code", "A chart's source to drop into a project (shadcn registry-item JSON: files with target paths, npm dependencies, and the core it needs). Every chart is free and MIT.",
  { id: z.string() }, async ({ id }) => { const m = await manifest(id); if (!m) return text(`No chart "${id}".`);
    return text(await registryItem(id)); });

// Add-ons (src/lib/addons.ts): the chart's default callout and title underline, and how to set your own
const ADDON_HOW = "A callout's `at` names a point: a mark's label, a data value (\"2024\", \"India\") or a row index; `text` may quote the mark with {label} and {value}. An underline's `words` must appear in the title; `ink` 0-5 is a theme colour. Write notes from the data and title, never invented facts. Set them in meta.annotations (entries with `type`), a look's `addons` (null: the chart's own, []: none), or `npx chartreuse@0.1.6 render <id> --callout \"at=text\" --underline \"words=ink\"` (none removes).";
const addonsOf = (m: { annotations?: unknown[] }) => (m.annotations ?? []).filter((a) => !!a && typeof a === "object" && ["callout", "underline"].includes((a as { type?: string }).type ?? ""));

// The label every generated (made-up) dataset must carry, on the chart and in exports. Kept identical everywhere.
const ILLUSTRATIVE = "Illustrative data, generated by AI, not real";
// A compact description of a value's shape: what an agent needs to generate rows that fit (types, keys, list lengths).
function shape(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return v.length ? { list_of: shape(v[0], depth + 1), example_length: v.length } : { list_of: "unknown", example_length: 0 };
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).slice(0, 30).map(([k, x]) => [k, depth > 4 ? typeof x : shape(x, depth + 1)]));
  return typeof v;
}
function trim(v: unknown, n = 3): unknown {
  if (Array.isArray(v)) return v.slice(0, n).map((x) => trim(x, n));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, trim(x, n)]));
  return v;
}

server.tool("data_spec", `What to generate when the user has no data but wants to see a chart: the exact data shape a chart expects (fields with types and meaning, each number field's unit and format and whether you can change it, the structure, a short real example), and the label generated data must carry. Generate only when the user asks for a made-up or example dataset; never present it as real. Pass the label as mount's \`source\` option, or \`chartreuse render --data rows.json --illustrative\`.`,
  { id: z.string(), need: z.string().optional().describe("what the user wants the made-up data to be about, e.g. 'monthly signups for a coffee app'") },
  async ({ id, need }) => {
    const m = await manifest(id); if (!m) return text(`No chart "${id}". Call suggest_charts first.`);
    const raw = await exampleData(id); let ex: unknown = null; try { ex = raw ? JSON.parse(raw) : null; } catch { /* keep null */ }
    return text({ chart: id, name: m.name, need: need ?? null,
      fields: m.fields, structure: shape(ex), example: trim(ex), example_source: m.source,
      units: Object.fromEntries(m.fields.filter((f: any) => f.type === "number").map((f: any) => [f.name, { unit: f.unit ?? null, format: f.format ?? null,
        can_change: !f.fixed && !f.percentOnly, ...(f.percentOnly ? { why: "this chart only works for shares of a whole (0–100)" } : f.fixed ? { why: "a position or identifier, not an amount" } : {}) }])),
      label: ILLUSTRATIVE,
      addons: { default: addonsOf(m), how: ADDON_HOW, with_your_data: "The defaults name the example's points and words. With your data and title, pass your own (or [] for none): a callout at your key point, an underline under your title's key word." },
      rules: [
        "Match the structure and field types exactly; keep the example's size range so the chart reads well.",
        "Numbers can be in any unit and range that fits the topic: scales, ticks and labels follow the data. Set each number field's unit (as readers see it: \"orders\", \"people\", \"USD\") and format (count, decimal, percent, currency, compact) in `units` → pass them as meta.fields in mount (mount(el, render, { meta: { ...meta, fields: meta.fields.map((f) => f.name === \"share\" ? { ...f, unit: \"orders\", format: \"count\" } : f) }, data })) or `chartreuse render --unit share=orders --format share=count`.",
        "Fields with can_change false keep their unit: percentOnly fields must stay percentages 0–100 (pick another chart for other units); fixed fields are positions (latitude, rank) in the example's terms.",
        "Make the numbers plausible for the topic, with realistic variation (no straight lines, no round-number patterns), and keep units consistent.",
        `Label it: mount(el, render, { meta: { ...meta, title, subtitle }, data, source: "${ILLUSTRATIVE}" }) or render with --illustrative.`,
        "Say to the user, in your reply, that the numbers are made up for illustration.",
        "If the user has real data, use theirs instead; if the topic needs real figures (health, finance, elections, a named company or person), ask for a source rather than inventing.",
      ] });
  });

server.tool("get_example_data", "The real public data a chart's example uses, so you can see the exact shape its fields expect.",
  { id: z.string() }, async ({ id }) => text((await exampleData(id)) ?? `No chart "${id}".`));
return TOOLS;
}
