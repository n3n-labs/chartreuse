// Counts registry installs: every fetch of a chart's registry item (chartreuse.dev/r/<id>.json), which is what
// `npx shadcn add <url>` and agents do without running our CLI. Sends one anonymous PostHog event per fetch and
// serves the file unchanged. No IP, cookie or person: a fresh random id per fetch. docs/metrics.md has the event.
const KEY = "phc_mcQe3U5x7VUBbQ3sSugSgTYpPH6HNYNv7r6FLhePfZc5"; // PostHog project 783802 (US), public write-only key, as in cli/telemetry.mjs
const SKIP = new Set(["index", "core"]); // the catalogue and the shared runtime are not a chart

const clientOf = (ua) =>
  /chartreuse-selftest/i.test(ua) ? "internal"
  : /shadcn/i.test(ua) ? "shadcn"
  : /claude|anthropic|openai|gpt|codex|gemini|cursor|perplexity/i.test(ua) ? "ai_agent"
  : /node|undici|bun|deno/i.test(ua) ? "node"
  : /curl|wget|python|go-http|httpie|axios/i.test(ua) ? "script"
  : /mozilla|safari|chrome/i.test(ua) ? "browser"
  : "other";

export async function onRequest(context) {
  const res = await context.next();
  try {
    const { request, env } = context;
    const m = new URL(request.url).pathname.match(/^\/r\/([a-z0-9-]+)\.json$/);
    if (request.method === "GET" && res.status === 200 && m && !SKIP.has(m[1])) {
      const body = {
        api_key: env.POSTHOG_KEY || KEY,
        event: "registry.fetched",
        distinct_id: crypto.randomUUID(),
        properties: { item: m[1], client: clientOf(request.headers.get("user-agent") || ""), $process_person_profile: false },
      };
      context.waitUntil(fetch("https://us.i.posthog.com/i/v0/e/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {}));
    }
  } catch {}
  return res;
}
