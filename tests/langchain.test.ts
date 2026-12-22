// chartreuse/langchain (mcp/langchain.ts): the MCP tools as LangChain JS tools, same names, same answers
import test from "node:test";
import assert from "node:assert/strict";
import { ToolMessage } from "@langchain/core/messages";
import { chartreuseTools, chartreuseInstructions, suggestCharts, getChart } from "../mcp/langchain.ts";
import { TOOLS } from "../mcp/tools.ts";

test("every MCP tool is a LangChain tool, with the MCP name and description", () => {
  const t = chartreuseTools();
  assert.deepEqual(t.map((x) => x.name).sort(), TOOLS.map((x) => x.name).sort());
  for (const x of t) assert.equal(x.description, TOOLS.find((m) => m.name === x.name)!.description);
  assert.deepEqual(chartreuseTools({ only: ["suggest_charts", "get_chart"] }).map((x) => x.name).sort(), ["get_chart", "suggest_charts"]);
  assert.match(chartreuseInstructions, /suggest_charts/);
});

test("suggest_charts answers like the MCP tool", async () => {
  const out = await suggestCharts.invoke({ need: "how each country changed between 2000 and 2020", limit: 3 });
  const j = JSON.parse(out as string);
  assert.equal(j.suggestions.length, 3);
  assert.ok(j.suggestions.every((s: any) => typeof s.id === "string"));
});

test("an agent's tool call comes back as a ToolMessage with the call's id", async () => {
  const msg: any = await getChart.invoke({ type: "tool_call", id: "call_1", name: "get_chart", args: { id: "dumbbell" } });
  assert.ok(msg instanceof ToolMessage);
  assert.equal(msg.tool_call_id, "call_1");
  assert.match(String(msg.content), /dumbbell/i);
});

test("a malformed call is refused before the tool runs", async () => {
  await assert.rejects(suggestCharts.invoke({ limit: "three" } as any));
});

test("bindTools sees each tool's JSON Schema (what a chat model is sent)", async () => {
  const { convertToOpenAITool } = await import("@langchain/core/utils/function_calling");
  const f = convertToOpenAITool(suggestCharts).function as any;
  assert.equal(f.name, "suggest_charts");
  assert.equal(f.parameters.type, "object");
  assert.ok(f.parameters.properties.need);
  assert.ok(f.parameters.required.includes("need"));
});
