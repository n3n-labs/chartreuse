---
title: MCP server
description: Connect the Chartreuse MCP server to Claude, Cursor or any MCP client, and what each of its seven tools does.
---

The MCP server lets an agent choose a chart for real data, read its page, and fetch its code. It runs locally over stdio and reads the public catalogue; its MCP registry name is `io.github.n3n-labs/chartreuse`.

## Connect it

Most clients take the same JSON:

```json
{
  "mcpServers": {
    "chartreuse": { "command": "npx", "args": ["-y", "chartreuse@0.1.6", "mcp"] }
  }
}
```

| Client | Where it goes |
|---|---|
| Claude Code | `claude mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp`, or the [plugin](/docs/agents/overview/#recommended-setups) |
| Claude Desktop | one click: download [chartreuse.mcpb](https://chartreuse.dev/chartreuse.mcpb) and open it (or drag it onto Settings › Extensions). By hand: Settings › Developer › Edit config (`claude_desktop_config.json`) |
| Cursor | `.cursor/mcp.json` in the project, or `~/.cursor/mcp.json` |
| VS Code | `.vscode/mcp.json`, with the key `servers` instead of `mcpServers` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` |
| Kiro | `.kiro/settings/mcp.json` in the project, or `~/.kiro/settings/mcp.json` for every project; or [add it in one click](https://kiro.dev/launch/mcp/add?name=chartreuse&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22chartreuse%400.1.6%22%2C%22mcp%22%5D%7D) |
| GitHub Copilot CLI | `copilot mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp`, or `mcpServers` in `~/.copilot/mcp-config.json` |
| OpenCode | `opencode mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp`, or `opencode.json` (below) |
| Codex CLI | `codex mcp add chartreuse -- npx -y chartreuse@0.1.6 mcp`, or `[mcp_servers.chartreuse]` in `~/.codex/config.toml` |
| Gemini CLI | `gemini mcp add chartreuse npx -y chartreuse@0.1.6 mcp`, or `mcpServers` in `~/.gemini/settings.json` |
| Your own agent | recipes for [Claude Code](/docs/agents/recipes/claude-code/), the [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/) (or `chartreuse/ai-sdk`, no server), [LangChain.js](/docs/agents/recipes/langchain-js/) (`chartreuse/langchain`, no server) and [LangGraph](/docs/agents/recipes/langgraph/) |

Needs Node 18.17 or later.

OpenCode's `opencode.json` has its own shape:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "chartreuse": { "type": "local", "command": ["npx", "-y", "chartreuse@0.1.6", "mcp"] }
  }
}
```

### App builders

Lovable, Replit, v0 and Bolt run in the browser, so they use the remote server at `https://chartreuse.dev/mcp`. It needs no key and is read-only.

| Builder | Where it goes |
|---|---|
| Lovable | Connectors › Add custom › MCP server. Paste the address and choose No authentication |
| Replit | [Add it in one click](https://replit.com/integrations?mcp=eyJkaXNwbGF5TmFtZSI6IkNoYXJ0cmV1c2UiLCJiYXNlVXJsIjoiaHR0cHM6Ly9jaGFydHJldXNlLmRldi9tY3AifQ==), or add a custom MCP server under Integrations |
| v0 | **+** in the prompt box › MCPs. Add a custom server and choose No Auth |
| Bolt | **+** in the chat box › Connectors › Manage connectors › Custom MCP server. Choose HTTP and None |

Then ask for a chart, for example: *use Chartreuse to show our signups by month as an animated chart*.

### Data platforms

Snowflake and Posit install the Claude Code plugin, which carries the skill and the MCP server together. Databricks takes the skill.

| Platform | How to add it |
|---|---|
| Snowflake Cortex Code (CoCo) | `cortex plugin install n3n-labs/chartreuse`. For the MCP server alone: `cortex mcp add chartreuse https://chartreuse.dev/mcp --type http` |
| Posit Assistant (RStudio, Positron) | Run `/plugin`, add the marketplace `n3n-labs/chartreuse`, install `chartreuse` and approve its MCP server. For the skill alone: `npx skills add n3n-labs/chartreuse` |
| Databricks Genie Code | Customizations › Skills › New › Upload from computer, then choose the [`skill/chartreuse`](https://github.com/n3n-labs/chartreuse/tree/main/skill/chartreuse) folder |

### One-click bundle

[chartreuse.mcpb](https://chartreuse.dev/chartreuse.mcpb) is the same server as an [MCP Bundle](https://github.com/modelcontextprotocol/mcpb), the one-click extension format Claude Desktop installs. It carries the server itself, so it runs on the Node that Claude Desktop ships with: no `npx` and no terminal. Its seven tools are read-only, as below.

## Tools

### `suggest_charts`

Ranks charts for what you want to show, in plain words, optionally with a sample of your data.

| Argument | Type | |
|---|---|---|
| `need` | string | What the reader should see or take away, e.g. *how each region's life expectancy changed between two years* |
| `data_sample` | string, optional | A few rows as CSV or a JSON array |
| `limit` | 1–20, optional | Default 6 |
| `verbose` | boolean, optional | Include use/avoid lists and fields |
| `mobile_only` | boolean, optional | Only charts that read on a phone |
| `ratio` | `16:9`, `1:1`, `4:5`, `9:16`, optional | Only charts that pass at this format |

Returns each chart's id, name, why it fits, summary, mobile fit, video formats and field shape, plus the data profile.

### `get_chart`

One chart's full page as Markdown: use it when and avoid it when, fields, interactions, motion, sound, physics settings, default callout and underline, an example spec and the source, plus its manifest. Argument: `id`.

### `get_code`

A chart's source to drop into a project, as a shadcn registry item: files with target paths, npm dependencies and the core it needs. Argument: `id`.

### `profile_data`

Describes a data sample: each field's type (number, category, year, date, place, text), how many distinct values, whether numbers look like shares of a whole, and which data types fit. Argument: `data_sample`.

### `get_example_data`

The real public data a chart's example uses, to see the exact shape its fields expect. Argument: `id`.

### `data_spec`

For when someone has no data but wants to see a chart: the exact shape it expects, each number field's unit and format and whether it can change, a short real example, and the label made-up data must carry. Arguments: `id`, and optionally `need` (what the data should be about). See [Made-up example data](/docs/guides/illustrative-data/).

### `list_families`

The ten data types, with how many charts each has.

## A typical call sequence

```text
suggest_charts { need: "which countries emit the most CO2 per person", data_sample: "country,co2\nQatar,35.6\n..." }
get_chart { id: "sorted-bars" }
get_code { id: "sorted-bars" }       # or run: npx chartreuse@0.1.6 add sorted-bars
```

## Privacy

The server sends anonymous usage counts: the tool name, chart id, success and duration. Never your `need` text or data. Turn it off with `CHARTREUSE_TELEMETRY=0`. See [Telemetry](/docs/reference/telemetry/).
