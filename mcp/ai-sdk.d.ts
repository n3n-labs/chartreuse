// Types for `chartreuse/ai-sdk` (mcp/ai-sdk.ts, bundled to dist-node/ai-sdk.mjs).
import type { Tool } from "ai";
export type ChartreuseToolName = "suggestCharts" | "getChart" | "getCode" | "getExampleData" | "dataSpec" | "profileData" | "listFamilies";
/** Every Chartreuse tool as an AI SDK tool; `only` keeps a subset. */
export function chartreuseTools(opts?: { only?: ChartreuseToolName[] }): Record<ChartreuseToolName, Tool>;
/** A system-prompt line on how to use the tools. */
export const chartreuseInstructions: string;
export const suggestCharts: Tool;
export const getChart: Tool;
export const getCode: Tool;
