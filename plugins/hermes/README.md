# Chartreuse for Hermes Agent

Chartreuse is an open-source chart library for AI agents: 218 chart types with motion and sound, picked by the data you have and installed as source. This package gives Hermes the Chartreuse skill and MCP server.

- **Skill** `chartreuse:chartreuse`: how to pick a chart for your data, install it and mount it with your real rows.
- **MCP server** `chartreuse` (stdio, `npx -y chartreuse mcp`): 7 read-only tools: `list_families`, `suggest_charts`, `profile_data`, `get_chart`, `get_code`, `data_spec`, `get_example_data`.

Install:

```
hermes plugins install chartreuse
hermes plugins enable chartreuse
```

Then ask: "Chart this CSV as something that moves" or "Which chart fits monthly signups by region?"

## What it runs and sends

- Needs Node.js 18+ (`npx`). The MCP server downloads the `chartreuse` package from npm and reads chart pages from https://chartreuse.dev.
- The CLI and MCP server send anonymous usage counts (command or tool, chart id, success, version, OS family). Never your data, file paths or tokens. Turn it off with `CHARTREUSE_TELEMETRY=0`; `DO_NOT_TRACK=1` and `CI=true` also turn it off. Details: https://chartreuse.dev/privacy
- No account, no key, no paid tier.

Site: https://chartreuse.dev/?utm_source=mkt-hermes · Source: https://github.com/n3n-labs/chartreuse · MIT
