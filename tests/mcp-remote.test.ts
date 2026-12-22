// The remote MCP server (functions/mcp.ts): every tool call on chartreuse.dev sends one mcp.tool_called with source "remote"
// and the client's name; previews, local dev and our own tests send nothing (NEHA-127)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { onRequest } from "../functions/mcp.ts";

const ASSETS = { fetch: async (r: Request | string) => { const p = "public" + new URL(typeof r === "string" ? r : r.url).pathname;
  return existsSync(p) ? new Response(readFileSync(p)) : new Response("nope", { status: 404 }); } };
const call = (host: string, headers: Record<string, string> = {}) => new Request(`https://${host}/mcp`, { method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18", "user-agent": "Cursor/1.2 (darwin)", ...headers },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_chart", arguments: { id: "waffle" } } }) });

async function run(req: Request) {
  const sent: any[] = [], waits: Promise<unknown>[] = [], real = globalThis.fetch;
  globalThis.fetch = (async (url: any, init: any) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return new Response("{}"); }) as any;
  try { const res = await onRequest({ request: req, env: { ASSETS }, waitUntil: (p: Promise<unknown>) => { waits.push(p); } } as any); await Promise.all(waits); return { res, sent }; }
  finally { globalThis.fetch = real; }
}

test("a tool call on chartreuse.dev sends mcp.tool_called with source remote and the client", async () => {
  const { res, sent } = await run(call("chartreuse.dev"));
  assert.equal(res.status, 200);
  assert.equal(sent.length, 1);
  const p = sent[0].body.properties;
  assert.equal(sent[0].body.event, "mcp.tool_called");
  assert.equal(p.source, "remote"); assert.equal(p.tool, "get_chart"); assert.equal(p.chart_id, "waffle"); assert.equal(p.mcp_client, "cursor");
});

test("previews and our own tests send nothing", async () => {
  assert.equal((await run(call("abc123.chartreuse.pages.dev"))).sent.length, 0);
  assert.equal((await run(call("chartreuse.dev", { "x-chartreuse-internal": "1" }))).sent.length, 0);
});
