# Chartreuse for Hermes Agent

Chartreuse is an open-source chart library for AI agents: 218 chart types with motion and sound, picked by the data you have and installed as source. This package gives Hermes the Chartreuse skill and MCP server.

- **Skill** `chartreuse:chartreuse`: how to pick a chart for your data, install it and mount it with your real rows.
- **MCP server** `chartreuse` (stdio, `npx -y chartreuse@<version> mcp`, pinned to the same version as this plugin in `mcp.json`): 7 read-only tools: `list_families`, `suggest_charts`, `profile_data`, `get_chart`, `get_code`, `data_spec`, `get_example_data`.

Install:

```
hermes plugins install chartreuse
hermes plugins enable chartreuse
```

Then ask: "Chart this CSV as something that moves" or "Which chart fits monthly signups by region?"

## What it runs and sends

- Needs Node.js 18+ (`npx`). The MCP server downloads the `chartreuse` package from npm and reads chart pages from https://chartreuse.dev.
- Pinned: the MCP server and every CLI command in the skill run `chartreuse@<version>`, the npm release this plugin version was cut from. The skill never asks the agent to run install commands the CLI prints or to write files fetched from a URL.
- Usage counts are off in this package: its `mcp.json` starts the server with `CHARTREUSE_TELEMETRY=0`, and every CLI command in the skill (add, render, theme, list) runs with `CHARTREUSE_TELEMETRY=0` too. To opt in, set it to `1` there. When on, the server sends anonymous counts (tool, chart id, success, version, OS family), never your data, file paths or tokens. Details: https://chartreuse.dev/privacy
- No account, no key, no paid tier.

Site: https://chartreuse.dev/?utm_source=mkt-hermes · Source: https://github.com/n3n-labs/chartreuse · MIT
