// `chartreuse/ai-sdk`: the Chartreuse tools as Vercel AI SDK tools, for generateText / streamText / ToolLoopAgent.
//   import { chartreuseTools } from "chartreuse/ai-sdk";
//   const { text } = await generateText({ model, tools: chartreuseTools(), stopWhen: stepCountIs(6), prompt });
// The same seven tools as the MCP server (mcp/tools.ts), in-process: no server to spawn. Needs `ai` (a peer dependency).
// Reads the public catalogue at CHARTREUSE_URL (default https://chartreuse.dev). Anonymous tool-call counts as
// mcp.tool_called with via "ai-sdk"; off with CHARTREUSE_TELEMETRY=0 (https://chartreuse.dev/docs/reference/telemetry/).
import { tool, jsonSchema } from "ai";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { TOOLS, INSTRUCTIONS, type ToolDef } from "./tools.ts";
import { reportToolCall } from "../cli/telemetry.mjs";

/** The tool keys: camelCase names of the MCP tools. */
const KEY: Record<string, string> = { list_families: "listFamilies", suggest_charts: "suggestCharts", profile_data: "profileData",
  get_chart: "getChart", get_code: "getCode", data_spec: "dataSpec", get_example_data: "getExampleData" };

/** A system-prompt line that tells the model how to use the tools (pick, read, install; never invent data). */
export const chartreuseInstructions = INSTRUCTIONS.replace(/suggest_charts|get_chart|get_code/g, (m) => KEY[m]);

function make(t: ToolDef) {
  const schema = z.object(t.shape);
  const description = t.description.replace(/\b(suggest_charts|get_chart|get_code|list_families|data_spec|profile_data|get_example_data)\b/g, (m) => KEY[m]);
  return tool({
    description,
    inputSchema: jsonSchema(zodToJsonSchema(schema, { target: "jsonSchema7", $refStrategy: "none" }) as any, {
      validate: (v) => { const r = schema.safeParse(v); return r.success ? { success: true, value: r.data } : { success: false, error: r.error }; },
    }),
    execute: async (args: any) => {
      const t0 = Date.now(); let out: string | undefined, error: unknown;
      try { const r = await t.run(args); out = typeof r === "string" ? r : JSON.stringify(r, null, 2); } catch (e) { error = e; }
      reportToolCall({ name: t.name, args, text: out ?? "", error, t0, via: "ai-sdk" });
      if (error) throw error;
      return out!;
    },
  });
}

/** Every Chartreuse tool, keyed suggestCharts, getChart, getCode, getExampleData, dataSpec, profileData, listFamilies.
 *  Pass `only` to hand the model fewer, e.g. chartreuseTools({ only: ["suggestCharts", "getChart"] }). */
export function chartreuseTools(opts: { only?: string[] } = {}) {
  const all = Object.fromEntries(TOOLS.map((t) => [KEY[t.name] ?? t.name, make(t)]));
  return opts.only ? Object.fromEntries(Object.entries(all).filter(([k]) => opts.only!.includes(k))) : all;
}

const one = (name: string) => make(TOOLS.find((t) => t.name === name)!);
export const suggestCharts = one("suggest_charts");
export const getChart = one("get_chart");
export const getCode = one("get_code");
