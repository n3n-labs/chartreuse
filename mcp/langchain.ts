// `chartreuse/langchain`: the Chartreuse tools as LangChain JS tools, for createAgent, LangGraph's createReactAgent or
// any chat model's bindTools.
//   import { chartreuseTools, chartreuseInstructions } from "chartreuse/langchain";
//   const agent = createAgent({ model, tools: chartreuseTools(), systemPrompt: chartreuseInstructions });
// The same seven tools as the MCP server (mcp/tools.ts), with the same snake_case names, in-process: no server to spawn.
// Needs @langchain/core (a peer dependency). Reads the public catalogue at CHARTREUSE_URL (default https://chartreuse.dev).
// Anonymous tool-call counts as mcp.tool_called with source "langchain"; off with CHARTREUSE_TELEMETRY=0
// (https://chartreuse.dev/docs/reference/telemetry/).
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { TOOLS, INSTRUCTIONS, type ToolDef } from "./tools.ts";
import { reportToolCall } from "../cli/telemetry.mjs";

/** A system-prompt line that tells the model how to use the tools (pick, read, install; never invent data). */
export const chartreuseInstructions = INSTRUCTIONS;

// The schema goes to LangChain as plain JSON Schema (it works with whichever zod the app uses); our own zod checks the
// arguments again before the tool runs, so a model's malformed call gets the same error as over MCP.
function make(t: ToolDef) {
  const schema = z.object(t.shape);
  return tool(async (args: unknown) => {
    const t0 = Date.now(); let out: string | undefined, error: unknown;
    try {
      const r = schema.safeParse(args);
      if (!r.success) throw new Error(`Invalid arguments for ${t.name}: ${r.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ")}`);
      const v = await t.run(r.data); out = typeof v === "string" ? v : JSON.stringify(v, null, 2);
    } catch (e) { error = e; }
    reportToolCall({ name: t.name, args, text: out ?? "", error, t0, via: "langchain" });
    if (error) throw error;
    return out!;
  }, { name: t.name, description: t.description, schema: zodToJsonSchema(schema, { target: "jsonSchema7", $refStrategy: "none" }) as any });
}

/** Every Chartreuse tool, named as over MCP: suggest_charts, get_chart, get_code, get_example_data, data_spec,
 *  profile_data, list_families. Pass `only` to hand the model fewer, e.g. chartreuseTools({ only: ["suggest_charts", "get_chart"] }). */
export function chartreuseTools(opts: { only?: string[] } = {}) {
  const all = TOOLS.map(make);
  return opts.only ? all.filter((t) => opts.only!.includes(t.name)) : all;
}

const one = (name: string) => make(TOOLS.find((t) => t.name === name)!);
export const suggestCharts = one("suggest_charts");
export const getChart = one("get_chart");
export const getCode = one("get_code");
