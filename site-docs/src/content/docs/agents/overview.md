---
title: Chartreuse for agents
description: The four ways an AI agent can use Chartreuse, and which to set up for Claude Code, Claude Desktop, Cursor and others.
---

Chartreuse is made so an agent can take someone's data and a question, pick the right chart, and set it up with the real rows. There are four ways in; most setups use two.

| Way in | Best for | Set up |
|---|---|---|
| [MCP server](/docs/agents/mcp/) | Choosing: ranks charts for a need and a data sample, returns pages, code and example data | `npx -y chartreuse@0.1.6 mcp` in your client's MCP config |
| [Agent skill](/docs/agents/skill/) | Doing: the steps to pick, install, mount with real data, theme and render | Claude Code plugin, or `npx skills add n3n-labs/chartreuse` |
| [CLI](/docs/reference/cli/) | Any agent with a shell | `npx chartreuse@0.1.6 ...` |
| [`llms.txt` and Markdown](/docs/agents/llms-txt/) | Agents that only read the web | `https://chartreuse.dev/llms.txt` |

## Recommended setups

- **Claude Code**: the plugin gives you the skill and the MCP server together.
  ```text
  /plugin marketplace add n3n-labs/chartreuse
  /plugin install chartreuse@chartreuse
  ```
- **Claude Desktop, Cursor, Windsurf, VS Code and other MCP clients**: add the [MCP server](/docs/agents/mcp/#connect-it).
- **Kiro**: add the MCP server in `.kiro/settings/mcp.json`. For the skill, run `npx skills add n3n-labs/chartreuse` (Kiro CLI 3.7.1 or later), or import [`skill/chartreuse`](https://github.com/n3n-labs/chartreuse/tree/main/skill/chartreuse) under Agent Steering & Skills (Kiro IDE).
- **Gemini CLI and Antigravity CLI**: `gemini extensions install https://github.com/n3n-labs/chartreuse` or `agy plugin install https://github.com/n3n-labs/chartreuse` (skill and MCP server in one step).
- **Qwen Code and Kimi Code**: `qwen extensions install n3n-labs/chartreuse`, or `/plugins install https://github.com/n3n-labs/chartreuse` in Kimi Code (skill and MCP server).
- **LM Studio and other local-model apps**: add the [MCP server](/docs/agents/mcp/#connect-it); in LM Studio, [one click](https://chartreuse.dev/add/lmstudio/).
- **GitHub Copilot and OpenCode**: `npx skills add n3n-labs/chartreuse` for the skill, and the [MCP server](/docs/agents/mcp/#connect-it) to choose charts.
- **Lovable, Replit, v0 and Bolt**: add the remote server, `https://chartreuse.dev/mcp`, as a [custom MCP server](/docs/agents/mcp/#app-builders).
- **Codex and agents that read skills**: `npx skills add n3n-labs/chartreuse`, plus the MCP server if the agent supports it.
- **A chat assistant with web access only**: point it at `https://chartreuse.dev/llms.txt`.

## What a good run looks like

1. The agent names the data type in one line ("monthly sales for two years: values over time").
2. It calls `suggest_charts` with what the reader should take away and a few real rows, and reads the top two with `get_chart`.
3. It installs one with `npx chartreuse@0.1.6 add <id>`, shapes the rows like the chart's fields, and writes a title that states the finding.
4. If asked for a video, it runs `npx chartreuse@0.1.6 render <id> --data rows.json` and checks the exit code.

Agents never invent data for a real chart. When there is none, they ask, show the chart's real example, or, only when asked, generate [labelled illustrative data](/docs/guides/illustrative-data/).

## These docs, for agents

Every page here has a **Copy Markdown** button and links to open it in Claude, ChatGPT or Cursor. The whole of these docs is also at [`/docs/llms-full.txt`](/docs/llms-full.txt), with a shorter [`/docs/llms-small.txt`](/docs/llms-small.txt).
