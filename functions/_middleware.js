// Counts AI crawlers and AI assistants reading the site (AEO). They don't run JavaScript, so PostHog JS never sees them.
// For each GET of a page or agent file whose user agent names a known AI bot, sends one anonymous `ai.crawled` event to
// PostHog and serves the response unchanged. Nothing is blocked or slowed: the send runs after the response
// (waitUntil) and any error is swallowed. No IP, cookie or person: a fresh random id per request. Humans are never
// counted here. public/_routes.json keeps static assets (JS, CSS, fonts, images) from running this at all.
// docs/metrics.md has the event.
const KEY = "phc_mcQe3U5x7VUBbQ3sSugSgTYpPH6HNYNv7r6FLhePfZc5"; // PostHog project 783802 (US), public write-only key

// [pattern, bot name, operator, kind]. kind: "crawler" (indexing or training), "search" (an answer engine's index),
// "assistant" (fetched live because a person asked an assistant). Order matters: the first match wins.
export const BOTS = [
  [/Claude-User/i, "Claude-User", "Anthropic", "assistant"],
  [/Claude-SearchBot/i, "Claude-SearchBot", "Anthropic", "search"],
  [/ClaudeBot|anthropic-ai/i, "ClaudeBot", "Anthropic", "crawler"],
  [/ChatGPT-User/i, "ChatGPT-User", "OpenAI", "assistant"],
  [/OAI-SearchBot/i, "OAI-SearchBot", "OpenAI", "search"],
  [/GPTBot/i, "GPTBot", "OpenAI", "crawler"],
  [/Perplexity-User/i, "Perplexity-User", "Perplexity", "assistant"],
  [/PerplexityBot/i, "PerplexityBot", "Perplexity", "search"],
  [/Google-Extended|Google-CloudVertexBot|GoogleAgent/i, "Google-AI", "Google", "crawler"],
  [/Gemini-Deep-Research|Gemini/i, "Gemini", "Google", "assistant"],
  [/bingbot|BingPreview/i, "Bingbot", "Microsoft", "search"], // feeds ChatGPT search and Copilot
  [/Copilot/i, "Copilot", "Microsoft", "assistant"],
  [/meta-externalagent|meta-externalfetcher|FacebookBot/i, "Meta-AI", "Meta", "crawler"],
  [/Applebot-Extended|Applebot/i, "Applebot", "Apple", "search"],
  [/DuckAssistBot/i, "DuckAssistBot", "DuckDuckGo", "assistant"],
  [/MistralAI-User/i, "MistralAI-User", "Mistral", "assistant"],
  [/YouBot/i, "YouBot", "You.com", "search"],
  [/cohere-ai|cohere-training/i, "Cohere", "Cohere", "crawler"],
  [/Bytespider/i, "Bytespider", "ByteDance", "crawler"],
  [/Amazonbot/i, "Amazonbot", "Amazon", "crawler"],
  [/CCBot/i, "CCBot", "Common Crawl", "crawler"], // the corpus most models train on
  [/ExaBot|Exa\b/i, "ExaBot", "Exa", "search"],
  [/Brave(Bot|-Search)/i, "Brave-Search", "Brave", "search"], // Claude's web search uses Brave's index
];

export const botOf = (ua) => {
  for (const [re, name, operator, kind] of BOTS) if (re.test(ua || "")) return { name, operator, kind };
  return null;
};

// What was read, in words an AEO report can group by.
export const kindOfPath = (p) =>
  /^\/(docs\/)?llms(-full|-small)?\.txt$/.test(p) ? "llms_txt"
  : /\.md$/.test(p) ? "markdown"
  : /^\/r\//.test(p) ? "registry"
  : /\.json$/.test(p) ? "json"
  : /^\/docs(\/|$)/.test(p) ? "docs"
  : /^\/charts\/[^/]+\/?$/.test(p) ? "chart_page"
  : /^\/(guides|for|compare)(\/|$)/.test(p) ? "answer_page"
  : p === "/" ? "home"
  : "other";

export function event(request, status, key = KEY) {
  if (request.method !== "GET") return null;
  const bot = botOf(request.headers.get("user-agent"));
  if (!bot) return null;
  const path = new URL(request.url).pathname;
  return {
    api_key: key,
    event: "ai.crawled",
    distinct_id: crypto.randomUUID(),
    properties: { bot: bot.name, operator: bot.operator, bot_kind: bot.kind, path: path.slice(0, 100), path_kind: kindOfPath(path), status, $process_person_profile: false },
  };
}

export async function onRequest(context) {
  const res = await context.next();
  try {
    const body = event(context.request, res.status, context.env?.POSTHOG_KEY || KEY);
    if (body) context.waitUntil(fetch("https://us.i.posthog.com/i/v0/e/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {}));
  } catch {}
  return res;
}
