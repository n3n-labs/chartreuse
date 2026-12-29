---
title: "Recipe: Claude Code + MCP"
description: Add the Chartreuse MCP server to Claude Code in one command, then ask for a chart from your own CSV. Copy, paste, done.
head:
  - tag: title
    content: "Charts in Claude Code with the Chartreuse MCP server (copy-paste recipe) | Chartreuse docs"
---

You have a CSV and a question about it. This recipe gets Claude Code to pick the right chart for that question, install its source in your project and wire in your rows. It takes about two minutes.

## 1. Add the server

Run this in your project folder:

```bash
claude mcp add chartreuse -e CHARTREUSE_REF=recipe-claude-code -- npx -y chartreuse@0.1.6 mcp
```

`CHARTREUSE_REF` only tags the anonymous usage counts with this page, so we know the recipe helped. Leave it out if you like, or turn counts off with `CHARTREUSE_TELEMETRY=0` ([what is sent](/docs/reference/telemetry/)).

To share the set-up with your team, put it in `.mcp.json` at the project root instead:

```json
{
  "mcpServers": {
    "chartreuse": {
      "command": "npx",
      "args": ["-y", "chartreuse@0.1.6", "mcp"],
      "env": { "CHARTREUSE_REF": "recipe-claude-code" }
    }
  }
}
```

Start `claude` and type `/mcp`: you should see `chartreuse` with seven tools.

## 2. Ask for the chart

Paste this, with your own file and question:

```text
Read data/signups.csv. I want to show which plan grew fastest in 2025.
Use the chartreuse MCP server: call suggest_charts with that need and the first
20 rows, read the top two with get_chart, and tell me which one you pick and why.
Then install it with `CHARTREUSE_REF=recipe-claude-code npx chartreuse@0.1.6 add <id>`,
shape my rows like its example data (get_example_data), and mount it on a page.
Write a title that states the finding, not the topic.
```

What a good run looks like:

1. `suggest_charts` returns a ranked list, each with why it fits and whether it reads on a phone.
2. `get_chart` gives the chart's "use it when" and "avoid it when" lists, which is what the pick should rest on.
3. `npx chartreuse@0.1.6 add` copies the chart's source into `src/charts/` (you own the code; nothing to import from a package at runtime).
4. Claude maps your columns onto the chart's fields and leaves the example data out.

## 3. Make a video of it (optional)

```text
Render it as a 1080x1350 MP4 with sound: npx chartreuse@0.1.6 render <id> --data rows.json --size 1080x1350
```

The command exits 1 when a check fails, so Claude can see it and fix the data.

## Want the full kit?

The Claude Code plugin adds the skill (the steps above, so you don't have to spell them out) as well as the server:

```text
/plugin marketplace add n3n-labs/chartreuse
/plugin install chartreuse@chartreuse
```

## Next

- Browse the [chart catalogue](https://chartreuse.dev/?utm_source=recipe-claude-code) to see what the agent can pick from.
- The [MCP server reference](/docs/agents/mcp/) lists every tool and argument.
- Other recipes: [Vercel AI SDK](/docs/agents/recipes/vercel-ai-sdk/) · [LangGraph](/docs/agents/recipes/langgraph/)
- Made a chart you like? A star helps: [github.com/n3n-labs/chartreuse](https://github.com/n3n-labs/chartreuse?utm_source=recipe-claude-code)
