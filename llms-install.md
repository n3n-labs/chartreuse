# Installing the Chartreuse MCP server

Chartreuse needs no API key, account or clone. It runs from npm.

## Requirements

- Node.js 18.17 or later (`node -v`)

## Add the server

Add this to your MCP settings (for Cline: `cline_mcp_settings.json`):

```json
{
  "mcpServers": {
    "chartreuse": {
      "command": "npx",
      "args": ["-y", "chartreuse@0.1.6", "mcp"]
    }
  }
}
```

Optional environment variables:

- `CHARTREUSE_TELEMETRY=0` turns off anonymous usage counts.
- `CHARTREUSE_URL` reads the catalogue from another Chartreuse site (default: https://chartreuse.dev).

It needs no network access other than chartreuse.dev.

## Check it works

Call the `list_families` tool. It returns the data types the charts are grouped by (compare, parts, time and others), with how many charts each has.
Then try `suggest_charts` with a need such as "how each plan's signups changed by month" and a few CSV rows.

The seven tools: `list_families`, `suggest_charts`, `profile_data`, `get_chart`, `get_code`, `data_spec`, `get_example_data`. All are read-only.

## Remote alternative

If the client supports Streamable HTTP, use `https://chartreuse.dev/mcp` instead; nothing runs locally.

## Installing a chart into a project

`npx chartreuse@0.1.6 add <chart-id>` copies the chart's source into `./chartreuse` (or `--dir src`).
