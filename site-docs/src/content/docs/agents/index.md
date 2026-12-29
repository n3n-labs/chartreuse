---
title: Chartreuse and AI agents
description: Chartreuse is a chart library made for AI agents, with an MCP server to pick the right chart, a skill to build it with real data, and a CLI to render video.
head:
  - tag: title
    content: "Chart library for AI agents: MCP server, skill and llms.txt | Chartreuse docs"
---

Chartreuse is a chart library built for AI agents as much as for people. An agent such as Claude Code, Cursor or Codex can take someone's data and a question, pick the right chart out of 218 charts, install its source with the real rows, and render it to a video. It's free and MIT.

## Set it up in one line

| Agent | Command |
|---|---|
| Claude Code | `/plugin marketplace add n3n-labs/chartreuse` then `/plugin install chartreuse@chartreuse` (skill and MCP server) |
| Claude Desktop, Cursor, VS Code, Windsurf | add the MCP server: `npx -y chartreuse@0.1.6 mcp` |
| Kiro | add the MCP server in [`.kiro/settings/mcp.json`](/docs/agents/mcp/#connect-it) |
| Claude.ai, ChatGPT and other apps that take a remote server | add `https://chartreuse.dev/mcp` as a custom connector (no key, read-only) |
| Gemini CLI | `gemini extensions install https://github.com/n3n-labs/chartreuse` |
| Antigravity CLI | `agy plugin install https://github.com/n3n-labs/chartreuse` |
| Qwen Code | `qwen extensions install n3n-labs/chartreuse` |
| Kimi Code | `/plugins install https://github.com/n3n-labs/chartreuse`, then `/reload` |
| LM Studio (local models) | [add the MCP server in one click](https://chartreuse.dev/add/lmstudio/) |
| GitHub Copilot, OpenCode | `npx skills add n3n-labs/chartreuse`, or add the [MCP server](/docs/agents/mcp/#connect-it) |
| Lovable, Replit, v0, Bolt | add `https://chartreuse.dev/mcp` as a [custom MCP server](/docs/agents/mcp/#app-builders) (no key) |
| Snowflake Cortex Code, Posit Assistant, Databricks Genie Code | see [data platforms](/docs/agents/mcp/#data-platforms) |
| Codex, other skill readers | `npx skills add n3n-labs/chartreuse` |
| A chat assistant with web access | point it at `https://chartreuse.dev/llms.txt` |

Building your own agent? Copy-paste recipes: [Claude Code + MCP](/docs/agents/recipes/claude-code/), [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/), [LangChain.js](/docs/agents/recipes/langchain-js/) and [LangGraph (Python)](/docs/agents/recipes/langgraph/).

Chartreuse works the same with any model: open models such as Qwen, Kimi, DeepSeek or GLM, local ones in LM Studio, or models reached through OpenRouter. What matters is that the agent can call MCP tools or read a skill.

## What the agent gets

- **An MCP server.** `suggest_charts` ranks charts for what the reader should take away and a sample of the data; `get_chart` reads a chart's page; `get_code` returns its source as a shadcn registry item; `profile_data` describes a data sample. It runs locally over stdio.
- **A skill.** The steps to pick, install, mount with real data, theme and render, so the agent doesn't guess.
- **A CLI.** `npx chartreuse@0.1.6 add <id>` installs a chart's source; `npx chartreuse@0.1.6 render <id> --data rows.json` makes an MP4, GIF or PNG and exits 1 when something is wrong.
- **Docs agents can read.** Every docs page has Copy Markdown and "Open in Claude, ChatGPT or Cursor", plus [/docs/llms-full.txt](/docs/llms-full.txt).

## An example prompt

> Here's our monthly signups for 2025 by plan (CSV attached). Make a chart that shows which plan grew fastest, and a 1080x1920 video of it for a Reel.

A good run names the data type ("values over time, by category"), calls `suggest_charts` with a few real rows, reads the top two with `get_chart`, installs one, writes a title that states the finding, then renders and checks the exit code.

## Rules agents follow

Agents never invent data for a real chart. When there is none, they ask, show the chart's own example, or, only when asked, generate data that is labelled as illustrative on the chart.

Colours: every palette (Iroshizuku and the other themes) as tokens, for any agent to read: [Design tokens](/docs/agents/design-tokens/), also as [/tokens.json](/tokens.json).

More: [MCP server](/docs/agents/mcp/) · [Agent skill](/docs/agents/skill/) · [llms.txt](/docs/agents/llms-txt/) · [Which way in](/docs/agents/overview/)
