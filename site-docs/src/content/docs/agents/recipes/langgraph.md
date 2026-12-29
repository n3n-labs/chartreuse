---
title: "Recipe: LangGraph"
description: Load the Chartreuse MCP tools into a LangGraph agent with langchain-mcp-adapters, pick the right chart for a CSV and install it. Python, copy-paste.
head:
  - tag: title
    content: "Pick and install a chart with LangGraph and MCP (Python recipe) | Chartreuse docs"
---

A Python script: give it a CSV and a question, and a LangGraph agent picks the right chart through the Chartreuse MCP server, says why, and installs the chart's source. The same tools drop into any graph you already have. Writing JavaScript? See the [LangChain.js recipe](/docs/agents/recipes/langchain-js/).

## 1. Install

```bash
pip install langchain langgraph langchain-mcp-adapters langchain-anthropic
export ANTHROPIC_API_KEY=...   # or any chat model LangChain supports
```

The server itself runs on Node (18.17 or later) through `npx`, so you need Node on the machine too. Tested with `langchain` 1.7, `langgraph` 1.3 and `langchain-mcp-adapters` 0.3.

## 2. The script

Save as `pick_chart.py`:

```python
# python pick_chart.py data/signups.csv "which plan grew fastest in 2025"
import asyncio, os, re, subprocess, sys

from langchain.agents import create_agent  # builds a LangGraph graph
from langchain_mcp_adapters.client import MultiServerMCPClient
from langchain_mcp_adapters.tools import load_mcp_tools

REF = {"CHARTREUSE_REF": "recipe-langgraph"}  # tags anonymous usage counts with this recipe; optional
SYSTEM = (
    "Pick one Chartreuse chart for the user's data. Call suggest_charts with the need and the data sample, "
    "read the top two with get_chart, then choose the one whose 'use it when' fits best. "
    "Say why in two sentences, then end with a last line `CHART: <id>`."
)


async def main(path: str, need: str) -> None:
    sample = "\n".join(open(path).read().splitlines()[:21])  # header + 20 rows is plenty
    client = MultiServerMCPClient(
        {"chartreuse": {"transport": "stdio", "command": "npx", "args": ["-y", "chartreuse@0.1.6", "mcp"], "env": REF}}
    )
    async with client.session("chartreuse") as session:  # one server process for the whole run
        tools = await load_mcp_tools(session)
        agent = create_agent("anthropic:claude-sonnet-5-5", tools, system_prompt=SYSTEM)
        result = await agent.ainvoke(
            {"messages": [{"role": "user", "content": f"Need: {need}\n\nData sample (CSV):\n{sample}"}]},
            {"recursion_limit": 12},
        )
    text = result["messages"][-1].text
    print(text)

    if m := re.search(r"CHART:\s*([a-z0-9-]+)", text):
        subprocess.run(["npx", "-y", "chartreuse@0.1.6", "add", m.group(1)], check=True, env={**os.environ, **REF})


asyncio.run(main(*sys.argv[1:3]))
```

Run it:

```bash
python pick_chart.py data/signups.csv "which plan grew fastest in 2025"
```

The agent calls `suggest_charts` (ranked picks with reasons), then `get_chart` on the top two, and answers. The script then runs `npx chartreuse@0.1.6 add <id>`, which copies the chart's source into `src/charts/`.

## In your own graph

The tools are ordinary LangChain tools, so they work with `ToolNode`:

```python
from langgraph.prebuilt import ToolNode, tools_condition

tools = await load_mcp_tools(session)
builder.add_node("chartreuse", ToolNode(tools))
builder.add_conditional_edges("agent", tools_condition, {"tools": "chartreuse", "__end__": "__end__"})
```

Bind the same list to your model with `model.bind_tools(tools)`. If you'd rather not keep a session open, `await client.get_tools()` works too, but it starts a server process for each tool call.

## Notes

- **Any model works.** Swap `"anthropic:claude-sonnet-5-5"` for `"openai:..."` or any model string `init_chat_model` knows.
- **Wire in your rows.** `get_example_data` returns the field shape the chart expects; [Use your own data](/docs/guides/your-data/) covers the mapping, and `npx chartreuse@0.1.6 render <id> --data rows.json` makes an MP4.
- **Want code instead of an install?** `get_code` returns the chart's files as a shadcn registry item.

## Next

- Browse the [chart catalogue](https://chartreuse.dev/?utm_source=recipe-langgraph).
- The [MCP server reference](/docs/agents/mcp/) lists every tool and argument.
- Other recipes: [Claude Code + MCP](/docs/agents/recipes/claude-code/) · [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/)
- Made a chart you like? A star helps: [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse?utm_source=recipe-langgraph)
