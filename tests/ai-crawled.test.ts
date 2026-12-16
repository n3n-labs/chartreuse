// AI crawler counting (functions/_middleware.js): which user agents count, what the event holds, and that nothing else does.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-ignore: a plain-JS Pages Function, no types (a .d.ts in functions/ would be read as a route)
import { botOf, kindOfPath, event, onRequest } from "../functions/_middleware.js";

const req = (path: string, ua: string, method = "GET") => new Request(`https://chartreuse.dev${path}`, { method, headers: { "user-agent": ua } });

test("known AI user agents are named, people and plain scripts are not", () => {
  assert.deepEqual(botOf("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)"), { name: "ClaudeBot", operator: "Anthropic", kind: "crawler" });
  assert.equal(botOf("Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)")?.kind, "assistant");
  assert.equal(botOf("Mozilla/5.0 AppleWebKit/537.36; compatible; ChatGPT-User/1.0; +https://openai.com/bot")?.name, "ChatGPT-User");
  assert.equal(botOf("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)")?.name, "GPTBot");
  assert.equal(botOf("Mozilla/5.0 (compatible; PerplexityBot/1.0)")?.operator, "Perplexity");
  assert.equal(botOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15"), null);
  assert.equal(botOf("curl/8.5.0"), null);
  assert.equal(botOf(""), null);
  assert.equal(botOf(null as unknown as string), null);
});

test("paths group into what an agent read", () => {
  assert.equal(kindOfPath("/llms.txt"), "llms_txt");
  assert.equal(kindOfPath("/docs/llms-full.txt"), "llms_txt");
  assert.equal(kindOfPath("/charts/sankey.md"), "markdown");
  assert.equal(kindOfPath("/r/sankey.json"), "registry");
  assert.equal(kindOfPath("/catalog.json"), "json");
  assert.equal(kindOfPath("/docs/agents/mcp/"), "docs");
  assert.equal(kindOfPath("/charts/sankey"), "chart_page");
  assert.equal(kindOfPath("/guides/animated-charts-for-video/"), "answer_page");
  assert.equal(kindOfPath("/"), "home");
});

test("the event is anonymous and only for GETs by AI agents", () => {
  const e = event(req("/llms.txt", "GPTBot/1.2"), 200, "phc_test");
  assert.equal(e?.event, "ai.crawled");
  assert.equal(e?.api_key, "phc_test");
  assert.deepEqual(Object.keys(e!.properties).sort(), ["$process_person_profile", "bot", "bot_kind", "operator", "path", "path_kind", "status"]);
  assert.equal(e!.properties.$process_person_profile, false);
  assert.equal(event(req("/llms.txt", "GPTBot/1.2", "POST"), 200), null);
  assert.equal(event(req("/llms.txt", "Mozilla/5.0 Chrome/131"), 200), null);
});

test("the response is served unchanged, and a failing send never breaks it", async () => {
  const sent: unknown[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  try {
    const res = new Response("ok", { status: 200 });
    const out = await onRequest({ request: req("/", "ClaudeBot/1.0"), env: {}, next: async () => res, waitUntil: (p: Promise<unknown>) => sent.push(p) });
    assert.equal(out, res);
    assert.equal(sent.length, 1);
    await Promise.all(sent);
    const human = await onRequest({ request: req("/", "Mozilla/5.0 Safari"), env: {}, next: async () => res, waitUntil: (p: Promise<unknown>) => sent.push(p) });
    assert.equal(human, res);
    assert.equal(sent.length, 1, "people are never sent");
  } finally { globalThis.fetch = realFetch; }
});

test("static assets never run the functions", () => {
  const routes = JSON.parse(readFileSync(new URL("../public/_routes.json", import.meta.url), "utf8"));
  assert.ok(routes.exclude.includes("/assets/*"));
  assert.ok(routes.include.length + routes.exclude.length <= 100, "Pages allows at most 100 rules");
});
