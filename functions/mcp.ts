// Remote Chartreuse MCP server: https://chartreuse.dev/mcp (Streamable HTTP, stateless, no login).
// The same seven read-only tools as `npx -y chartreuse mcp` (mcp/defs.ts), reading the site's own files through the Pages
// asset binding, so it costs nothing to run and never touches a user's machine. This is the URL the Claude connectors
// directory and other remote-only hosts (ChatGPT plugins, Hermes) take.
// Each tool call sends one anonymous `mcp.tool_called` event to PostHog (tool, chart_id, success, duration_ms, via "remote"); never
// the need text, data sample or any client detail. docs/metrics.md has the event.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { makeTools, INSTRUCTIONS, ANNOTATIONS, type Source } from "../mcp/defs.ts";
import pkg from "../package.json";

const KEY = "phc_mcQe3U5x7VUBbQ3sSugSgTYpPH6HNYNv7r6FLhePfZc5"; // PostHog project 783802 (US), public write-only key
const safe = (id: string) => /^[a-z0-9-]+$/.test(id);

type Ctx = { request: Request; env: { ASSETS: { fetch: (r: Request | string) => Promise<Response> } }; waitUntil: (p: Promise<unknown>) => void };

// The catalogue from this deployment's own static files (public/ at build time).
function siteSource(ctx: Ctx): Source {
  const origin = new URL(ctx.request.url).origin, SITE = "https://chartreuse.dev";
  const read = async (path: string): Promise<string | null> => {
    const r = await ctx.env.ASSETS.fetch(new Request(`${origin}/${path}`));
    if (!r.ok) return null;
    const body = await r.text();
    return /^\s*<!doctype html/i.test(body) ? null : body; // the single-page-app fallback answered: no such file
  };
  const json = async (path: string) => { const t = await read(path); return t == null ? null : JSON.parse(t); };
  return {
    SITE,
    catalog: async () => { const c = await json("catalog.json"); if (!c) throw new Error("No catalog.json on this deployment"); return c; },
    manifest: async (id) => (safe(id) ? json(`charts/${id}.json`) : null),
    chartMarkdown: async (id) => (safe(id) ? read(`charts/${id}.md`) : null),
    exampleData: async (id) => (safe(id) ? read(`charts/${id}.data.json`) : null),
    registryItem: async (id) => (safe(id) ? (await read(`r/${id}.json`)) ?? `No registry item for "${id}".` : `No chart "${id}".`),
  };
}

const text = (o: unknown) => ({ content: [{ type: "text" as const, text: typeof o === "string" ? o : JSON.stringify(o, null, 2) }] });

function track(ctx: Ctx, props: Record<string, unknown>) {
  ctx.waitUntil(fetch("https://us.i.posthog.com/capture/", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ api_key: KEY, event: "mcp.tool_called", distinct_id: crypto.randomUUID(),
      properties: { ...props, via: "remote", version: pkg.version, $process_person_profile: false } }) }).catch(() => {}));
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, accept, mcp-session-id, mcp-protocol-version, last-event-id", "access-control-expose-headers": "mcp-session-id" };

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request } = ctx;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  // A browser opening the URL gets a short note instead of a protocol error.
  if (request.method === "GET" && !(request.headers.get("accept") ?? "").includes("text/event-stream"))
    return new Response(`Chartreuse MCP server (Streamable HTTP). Add ${new URL(request.url).origin}/mcp to your MCP client as a remote server; no key needed.\nDocs: https://chartreuse.dev/docs/agents/\n`, { headers: { "content-type": "text/plain; charset=utf-8", ...CORS } });

  const server = new McpServer({ name: "chartreuse", version: pkg.version }, { instructions: INSTRUCTIONS });
  for (const t of makeTools(siteSource(ctx))) server.registerTool(t.name, { title: t.title, description: t.description, inputSchema: t.shape, annotations: ANNOTATIONS(t.name) }, async (args: any) => {
    const t0 = Date.now();
    try { const out = await t.run(args); track(ctx, { tool: t.name, chart_id: typeof args?.id === "string" ? args.id : undefined, success: true, duration_ms: Date.now() - t0 }); return text(out); }
    catch (e) { track(ctx, { tool: t.name, success: false, error_class: (e as Error).name, duration_ms: Date.now() - t0 }); throw e; }
  });
  // Stateless: a fresh server and transport per request, JSON responses, no sessions to keep.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const res = await transport.handleRequest(request);
  const headers = new Headers(res.headers); for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
