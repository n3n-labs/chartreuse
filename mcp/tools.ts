// The Chartreuse tools on Node (the stdio MCP server and the AI SDK export), reading the catalogue through mcp/source.ts.
// The definitions live in mcp/defs.ts so the remote server (functions/mcp.ts) can run the same ones on Cloudflare.
import * as source from "./source.ts";
import { makeTools, INSTRUCTIONS, ANNOTATIONS, type ToolDef, type Result } from "./defs.ts";
export { INSTRUCTIONS, ANNOTATIONS, type ToolDef, type Result };
export const TOOLS: ToolDef[] = makeTools(source);
