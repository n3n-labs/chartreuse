// Chartreuse MCP server (stdio): how agents find and use charts without scraping the site.
//   npx -y chartreuse@0.1.6 mcp                                 (the published package: reads the catalogue from CHARTREUSE_URL)
//   node --experimental-strip-types mcp/server.ts        (in this repo: reads public/catalog.json; run `npm run catalog` first)
// Tools: list_families, suggest_charts, profile_data, get_chart, get_code, data_spec, get_example_data.
// Env: CHARTREUSE_URL (the site; default https://chartreuse.dev). Every chart is free and MIT.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { TOOLS, INSTRUCTIONS, ANNOTATIONS } from "./tools.ts";
import pkg from "../package.json" with { type: "json" };
const PKG_VERSION: string = pkg.version;
import { instrumentMcp } from "../cli/telemetry.mjs"; // anonymous tool-call counts; off with CHARTREUSE_TELEMETRY=0

const text = (o: unknown) => ({ content: [{ type: "text" as const, text: typeof o === "string" ? o : JSON.stringify(o, null, 2) }] });

const server = new McpServer({ name: "chartreuse", version: PKG_VERSION }, { instructions: INSTRUCTIONS });
instrumentMcp(server); // every tool below reports mcp.tool_called (tool, chart id, success, duration; never the need text or data)
for (const t of TOOLS) server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.shape, annotations: ANNOTATIONS(t.name) }, async (args: any) => text(await t.run(args)));

await server.connect(new StdioServerTransport());
