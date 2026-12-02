// Chartreuse MCP server (stdio): how agents find and use charts without scraping the site.
//   node --experimental-strip-types mcp/server.ts        (reads public/catalog.json; run `npm run catalog` first)
// Tools: list_families, suggest_charts, profile_data, get_chart, get_example_data, get_code.
// Env: CHARTREUSE_URL (the site), GITHUB_TOKEN (a GitHub login with access to the Pro repo, for Pro charts' code).
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { search } from "../src/lib/search.ts";
import { profile } from "./profile.ts";

const ROOT = new URL("..", import.meta.url).pathname, PUB = join(ROOT, "public");
const SITE = process.env.CHARTREUSE_URL || "http://127.0.0.1:5274";
const catalog = () => JSON.parse(readFileSync(join(PUB, "catalog.json"), "utf8"));
const manifest = (id: string) => { const f = join(PUB, "charts", `${id}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null; };
const text = (o: unknown) => ({ content: [{ type: "text" as const, text: typeof o === "string" ? o : JSON.stringify(o, null, 2) }] });

const server = new McpServer({ name: "chartreuse", version: "0.1.0" }, {
  instructions: "Chartreuse is a chart library with motion and sound. To pick a chart: call suggest_charts with what the reader should take away (and a data sample if you have one), read the top results' use/avoid lists with get_chart, then point to the live page or use the manifest's fields to shape your data. Never invent data for a real chart; example data is for showing the form only.",
});

server.tool("list_families", "The data types Chartreuse groups its charts by, with how many charts each has.", {}, async () => {
  const c = catalog(); return text(Object.entries(c.families).map(([id, name]) => ({ id, name, charts: c.charts.filter((x: any) => x.family === id).length })));
});

server.tool("suggest_charts", "Rank charts for what you want to show, in plain words, optionally with a sample of your data (CSV or JSON rows). Returns the best fits with why, and the data profile.",
  { need: z.string().describe("what the reader should see or take away, e.g. 'how each region's life expectancy changed between two years'"),
    data_sample: z.string().optional().describe("a few rows of your data as CSV or a JSON array"), limit: z.number().int().min(1).max(20).optional(),
    verbose: z.boolean().optional().describe("include use/avoid lists and fields (default: compact id, name, why, summary)") },
  async ({ need, data_sample, limit = 6, verbose = false }) => {
    const all = catalog().charts.map((m: any) => manifest(m.id)).filter(Boolean);
    const prof = data_sample ? profile(data_sample) : null;
    const q = [need, ...(prof?.cues ?? [])].join(" ");
    let hits = search(q, all);
    if (prof) hits = hits.map((h) => ({ ...h, score: h.score + (prof.families.includes(h.meta.family) ? 4 : 0) })).sort((a, b) => b.score - a.score);
    const top = hits.slice(0, limit);
    if (!verbose) return text({ ...(prof ? { profile_families: prof.families } : {}), suggestions: top.map((h) => ({ id: h.meta.id, name: h.meta.name, why: h.why, summary: h.meta.summary, tier: h.meta.tier,
      shape: h.meta.fields.map((f) => `${f.name}:${f.type}`).join(", ") })), next: "get_chart {id} for use/avoid, fields and an example; or call again with verbose:true" });
    return text({ profile: prof, suggestions: top.map((h) => ({ id: h.meta.id, name: h.meta.name, family: h.meta.family, summary: h.meta.summary, why: h.why,
      useWhen: h.meta.useWhen, avoidWhen: h.meta.avoidWhen, fields: h.meta.fields, live: `${SITE}/charts/${h.meta.id}`, markdown: `${SITE}/charts/${h.meta.id}.md` })) });
  });

server.tool("profile_data", "Describe a data sample: each field's type (number, category, year, date, place, text), how many distinct values, whether numbers look like shares of a whole, and which data types fit.",
  { data_sample: z.string().describe("CSV or a JSON array of rows") }, async ({ data_sample }) => text(profile(data_sample)));

server.tool("get_chart", "One chart's full page as Markdown (use/avoid, fields, interactions, motion, sound, example spec, source) plus its manifest.",
  { id: z.string() }, async ({ id }) => { const m = manifest(id); if (!m) return text(`No chart "${id}". Call suggest_charts or list_families first.`);
    return text(`${readFileSync(join(PUB, "charts", `${id}.md`), "utf8")}\n\n## Manifest\n\`\`\`json\n${JSON.stringify(m, null, 2)}\n\`\`\`\n\nLive: ${SITE}/charts/${id}`); });

server.tool("get_code", "A chart's source to drop into a project (shadcn registry-item JSON: files with target paths, npm dependencies, and the core it needs). Free charts are MIT; Pro charts need a GitHub login with Pro access (GITHUB_TOKEN).",
  { id: z.string() }, async ({ id }) => { const m = manifest(id); if (!m) return text(`No chart "${id}".`);
    const local = join(PUB, "r", `${id}.json`);
    if (m.tier !== "pro") return text(existsSync(local) ? readFileSync(local, "utf8") : await (await fetch(`${SITE}/r/${id}.json`)).text());
    const tok = process.env.GITHUB_TOKEN, repo = process.env.CHARTREUSE_PRO_REPO || "neha-nupoor/chartreuse-pro";
    const offer = `"${id}" is a Pro chart ($49 once, ${SITE}/pricing; MIT once bought). Its page, use/avoid lists and example data are open (get_chart, get_example_data). Without Pro, suggest a free chart of the same data type (suggest_charts).`;
    if (!tok) return text(offer);
    const r = await fetch(`https://api.github.com/repos/${repo}/contents/r/${id}.json`, { headers: { authorization: `Bearer ${tok}`, accept: "application/vnd.github.raw+json", "user-agent": "chartreuse-mcp" } });
    return text(r.ok ? await r.text() : `This GitHub login has no access to the Pro repo. ${offer}`); });

server.tool("get_example_data", "The real public data a chart's example uses, so you can see the exact shape its fields expect.",
  { id: z.string() }, async ({ id }) => { const f = join(PUB, "charts", `${id}.data.json`); return text(existsSync(f) ? readFileSync(f, "utf8") : `No chart "${id}".`); });

await server.connect(new StdioServerTransport());
