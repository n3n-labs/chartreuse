// chartreuse/ai-sdk (mcp/ai-sdk.ts): the MCP tools as Vercel AI SDK tools, same names in camelCase, same answers
import test from "node:test";
import assert from "node:assert/strict";
import { chartreuseTools, chartreuseInstructions, suggestCharts } from "../mcp/ai-sdk.ts";
import { TOOLS } from "../mcp/tools.ts";

const opts = { toolCallId: "t", messages: [] } as any;

test("every MCP tool is an AI SDK tool", () => {
  const t = chartreuseTools();
  assert.deepEqual(Object.keys(t).sort(), ["dataSpec", "getChart", "getCode", "getExampleData", "listFamilies", "profileData", "suggestCharts"]);
  assert.equal(Object.keys(t).length, TOOLS.length);
  assert.deepEqual(Object.keys(chartreuseTools({ only: ["suggestCharts", "getChart"] })).sort(), ["getChart", "suggestCharts"]);
  assert.match(chartreuseInstructions, /suggestCharts/);
  assert.doesNotMatch(chartreuseInstructions, /suggest_charts/);
});

test("suggestCharts answers like the MCP tool", async () => {
  const out = await (suggestCharts as any).execute({ need: "how each country changed between 2000 and 2020", limit: 3 }, opts);
  const j = JSON.parse(out);
  assert.equal(j.suggestions.length, 3);
  assert.ok(j.suggestions.every((s: any) => typeof s.id === "string"));
});
