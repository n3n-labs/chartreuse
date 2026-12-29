---
title: "Recipe: Vercel AI SDK"
description: A 30-line Node script that connects the Chartreuse MCP server to the Vercel AI SDK, picks the right chart for your CSV and installs it.
head:
  - tag: title
    content: "Pick and install a chart with the Vercel AI SDK and MCP (copy-paste recipe) | Chartreuse docs"
---

A Node script you can drop into any project: give it a CSV and a question, and a model picks the right chart through the Chartreuse MCP server, explains why, and installs the chart's source. Use the same client inside a route handler if you want this in your app.

## The short way: `chartreuse/ai-sdk`

From Chartreuse 0.1.4 the package exports the same seven tools as AI SDK tools, so there's no server process to start:

```bash
npm i chartreuse ai @ai-sdk/anthropic
```

```js
import { generateText, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { chartreuseTools, chartreuseInstructions } from "chartreuse/ai-sdk";

const { text } = await generateText({
  model: anthropic("claude-sonnet-5-5"),
  tools: chartreuseTools(), // suggestCharts, getChart, getCode, getExampleData, dataSpec, profileData, listFamilies
  stopWhen: stepCountIs(6),
  system: chartreuseInstructions,
  prompt: "Which chart shows how each plan's signups changed between January and June? Data: plan,month,signups ...",
});
```

`chartreuseTools({ only: ["suggestCharts", "getChart"] })` hands the model fewer tools. They read the public catalogue at chartreuse.dev (set `CHARTREUSE_URL` to point elsewhere) and work in a route handler or any Node server (not the Edge runtime: the catalogue read uses Node APIs). The rest of this page does the same through the MCP server, which also works with the clients you already use.

## 1. Install

```bash
npm i ai @ai-sdk/mcp @ai-sdk/anthropic
export ANTHROPIC_API_KEY=...   # or swap in any AI SDK provider
```

Tested with `ai` 7.1 and `@ai-sdk/mcp` 2.0. Needs Node 18.17 or later.

## 2. The script

Save as `pick-chart.mjs`:

```js
// node pick-chart.mjs data/signups.csv "which plan grew fastest in 2025"
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { generateText, stepCountIs } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { createMCPClient } from "@ai-sdk/mcp";
import { Experimental_StdioMCPTransport as StdioMCPTransport } from "@ai-sdk/mcp/mcp-stdio";

const [file, need] = process.argv.slice(2);
const sample = readFileSync(file, "utf8").split("\n").slice(0, 21).join("\n"); // header + 20 rows is plenty
const REF = { CHARTREUSE_REF: "recipe-vercel-ai-sdk" }; // tags anonymous usage counts with this recipe; optional

const chartreuse = await createMCPClient({
  transport: new StdioMCPTransport({ command: "npx", args: ["-y", "chartreuse@0.1.6", "mcp"], env: REF }),
});

try {
  const { text } = await generateText({
    model: anthropic("claude-sonnet-5-5"),
    tools: await chartreuse.tools(),
    stopWhen: stepCountIs(6),
    system:
      "Pick one Chartreuse chart for the user's data. Call suggest_charts with the need and the data sample, " +
      "read the top two with get_chart, then choose the one whose 'use it when' fits best. " +
      "Say why in two sentences, then end with a last line `CHART: <id>`.",
    prompt: `Need: ${need}\n\nData sample (CSV):\n${sample}`,
  });
  console.log(text);

  const id = text.match(/CHART:\s*([a-z0-9-]+)/)?.[1];
  if (id) execFileSync("npx", ["-y", "chartreuse@0.1.6", "add", id], { stdio: "inherit", env: { ...process.env, ...REF } });
} finally {
  await chartreuse.close();
}
```

Run it:

```bash
node pick-chart.mjs data/signups.csv "which plan grew fastest in 2025"
```

The model calls `suggest_charts` (ranked picks with reasons), then `get_chart` on the top two, and answers. The script then runs `npx chartreuse@0.1.6 add <id>`, which copies the chart's source into `src/charts/`.

## 3. Wire in your rows

Each chart's example data shows the field shape. Ask for it the same way, with the `get_example_data` tool, or read it at `https://chartreuse.dev/charts/<id>.data.json`. [Use your own data](/docs/guides/your-data/) covers the mapping, and `npx chartreuse@0.1.6 render <id> --data rows.json` turns the result into an MP4.

## Notes

- **Any model works.** The tools are plain MCP tools; swap `anthropic(...)` for `openai(...)`, `google(...)` or a gateway string.
- **In a server.** Create the client once per request (stdio spawns a process) and always `close()` it, or run `npx chartreuse@0.1.6 mcp` beside your app and keep one client.
- **Want code instead of an install?** `get_code` returns the chart's files as a shadcn registry item, so your app can write them itself.

## Next

- Browse the [chart catalogue](https://chartreuse.dev/?utm_source=recipe-vercel-ai-sdk).
- The [MCP server reference](/docs/agents/mcp/) lists every tool and argument.
- Other recipes: [Claude Code + MCP](/docs/agents/recipes/claude-code/) · [LangGraph](/docs/agents/recipes/langgraph/)
- Made a chart you like? A star helps: [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse?utm_source=recipe-vercel-ai-sdk)
