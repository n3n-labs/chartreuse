---
title: "Recipe: LangChain.js"
description: "Give a LangChain.js or LangGraph.js agent the seven Chartreuse tools in-process with chartreuse/langchain, pick the right chart for a CSV and install it. JavaScript, copy-paste."
head:
  - tag: title
    content: "Pick and install a chart with LangChain.js (JavaScript recipe) | Chartreuse docs"
---

A Node script: give it a CSV and a question, and a LangChain.js agent picks the right chart with the Chartreuse tools, says why, and installs the chart's source. The tools come from the `chartreuse` package itself (`chartreuse/langchain`, from version 0.1.5), so there is no MCP server to spawn. Python? See the [LangGraph recipe](/docs/agents/recipes/langgraph/).

## The short way

```js
import { createAgent } from "langchain";
import { chartreuseTools, chartreuseInstructions } from "chartreuse/langchain";

const agent = createAgent({ model, tools: chartreuseTools(), systemPrompt: chartreuseInstructions });
```

`chartreuseTools()` returns the seven tools with the same names as over MCP (`suggest_charts`, `get_chart`, `get_code`, `get_example_data`, `data_spec`, `profile_data`, `list_families`). `chartreuseTools({ only: ["suggest_charts", "get_chart"] })` hands the model fewer. They work anywhere a LangChain tool does: `createAgent`, LangGraph's `ToolNode`, or `model.bindTools(...)`. They read the public catalogue at chartreuse.dev (set `CHARTREUSE_URL` to point elsewhere) and need Node, not the Edge runtime.

## 1. Install

```bash
npm i chartreuse langchain @langchain/core @langchain/anthropic
export ANTHROPIC_API_KEY=...   # or any chat model LangChain supports
```

Tested with `langchain` 1.6 and `@langchain/core` 1.5. Needs Node 18.17 or later.

## 2. The script

Save as `pick-chart.mjs`:

```js
// node pick-chart.mjs data/signups.csv "which plan grew fastest in 2025"
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createAgent } from "langchain";
import { ChatAnthropic } from "@langchain/anthropic";
import { chartreuseTools, chartreuseInstructions } from "chartreuse/langchain";

process.env.CHARTREUSE_REF ??= "recipe-langchain-js"; // tags anonymous usage counts with this recipe; optional
const [file, need] = process.argv.slice(2);
const sample = readFileSync(file, "utf8").split("\n").slice(0, 21).join("\n"); // header + 20 rows is plenty

const agent = createAgent({
  model: new ChatAnthropic({ model: "claude-sonnet-5-5" }),
  tools: chartreuseTools({ only: ["suggest_charts", "get_chart", "get_example_data"] }),
  systemPrompt:
    chartreuseInstructions +
    " Call suggest_charts with the need and the data sample, read the top two with get_chart, then choose the one" +
    " whose 'use it when' fits best. Say why in two sentences, then end with a last line `CHART: <id>`.",
});

const { messages } = await agent.invoke({ messages: [{ role: "user", content: `Need: ${need}\n\nData sample (CSV):\n${sample}` }] });
const text = String(messages.at(-1).content);
console.log(text);

const id = text.match(/CHART:\s*([a-z0-9-]+)/)?.[1];
if (id) execFileSync("npx", ["-y", "chartreuse@0.1.6", "add", id], { stdio: "inherit" });
```

Run it:

```bash
node pick-chart.mjs data/signups.csv "which plan grew fastest in 2025"
```

The agent calls `suggest_charts` (ranked picks with reasons), then `get_chart` on the top two, and answers. The script then runs `npx chartreuse@0.1.6 add <id>`, which copies the chart's source into `src/charts/`.

## 3. Wire in your rows

Each chart's example data shows the field shape. Ask for it with the `get_example_data` tool, or read it at `https://chartreuse.dev/charts/<id>.data.json`. [Use your own data](/docs/guides/your-data/) covers the mapping, and `npx chartreuse@0.1.6 render <id> --data rows.json` turns the result into an MP4.

## Notes

- **Any model works.** Swap `ChatAnthropic` for `ChatOpenAI`, `ChatGoogleGenerativeAI` or any chat model with tool calling.
- **In LangGraph.** Put `chartreuseTools()` in a `ToolNode` and bind the same list to your model: `model.bindTools(chartreuseTools())`.
- **Rather use MCP?** `@langchain/mcp-adapters` loads the same tools from `npx -y chartreuse@0.1.6 mcp`; the [MCP server reference](/docs/agents/mcp/) has the command.
- **Want code instead of an install?** `get_code` returns the chart's files as a shadcn registry item, so your app can write them itself.

## Next

- Browse the [chart catalogue](https://chartreuse.dev/?utm_source=recipe-langchain-js).
- Other recipes: [Claude Code + MCP](/docs/agents/recipes/claude-code/) · [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/) · [LangGraph (Python)](/docs/agents/recipes/langgraph/)
- Made a chart you like? A star helps: [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse?utm_source=recipe-langchain-js)
