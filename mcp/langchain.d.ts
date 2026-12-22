// Types for `chartreuse/langchain` (mcp/langchain.ts, bundled to dist-node/langchain.mjs).
import type { StructuredToolInterface } from "@langchain/core/tools";
export type ChartreuseToolName = "suggest_charts" | "get_chart" | "get_code" | "get_example_data" | "data_spec" | "profile_data" | "list_families";
/** Every Chartreuse tool as a LangChain tool, named as over MCP; `only` keeps a subset. */
export function chartreuseTools(opts?: { only?: ChartreuseToolName[] }): StructuredToolInterface[];
/** A system-prompt line on how to use the tools. */
export const chartreuseInstructions: string;
export const suggestCharts: StructuredToolInterface;
export const getChart: StructuredToolInterface;
export const getCode: StructuredToolInterface;
