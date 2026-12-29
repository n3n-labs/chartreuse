---
title: Chart library for AI agents: how to let Claude Code pick, build and render the right chart
date: 2026-12-25
query: chart library for ai agents
summary: How to set up a chart library for AI agents: connect the MCP server, let the agent pick a chart from your data, install it and render a video.
---
A chart library for AI agents gives the agent three things: a way to pick the right chart for the data, the chart's source to install, and a command to render it. Chartreuse does this with an MCP server, a skill and a CLI. Connect it in one line, then ask for a chart in plain words.

![An agent-run chart from Chartreuse: a message network replaying 53 messages between seven agents that built an app](https://chartreuse.dev/log/media/agents-message-network.gif)

That GIF is one of the charts, a [message network](/charts/message-network) replaying a real multi-agent run. Here is how an agent like Claude Code makes charts like it from your data.

**1. Connect it.** In Claude Code, install the plugin, which brings both the skill and the MCP server:

```
/plugin marketplace add n3n-labs/chartreuse
/plugin install chartreuse@chartreuse
```

In Cursor, Claude Desktop, VS Code or Windsurf, add the MCP server with the command `npx -y chartreuse@0.1.6 mcp`. In Claude.ai, ChatGPT and other apps that take a remote server, add `https://chartreuse.dev/mcp` as a custom connector. It needs no key and only reads.

**2. Ask in plain words, with your data.** For example:

```
Here's our monthly signups for 2025 by plan (CSV attached). Make a chart that
shows which plan grew fastest, and a 1080x1920 video of it for a Reel.
```

**3. Let it pick.** A good run names the data type first, here values over time by category. Then it calls `suggest_charts` with a few real rows and what the reader should take away, reads the top two with `get_chart`, and chooses one. This is the step agents usually skip. Without it they reach for whatever chart they saw most in training.

**4. Let it build.** The agent installs the chart's source with `npx chartreuse@0.1.6 add <id>`, mounts it with your rows, and writes a title that states the finding, not the topic.

**5. Let it render and check.** `npx chartreuse@0.1.6 render <id> --data rows.json --size 1080x1920` makes the MP4. The command exits 1 when something is wrong, so the agent can tell a broken render from a good one without looking at it.

One rule matters more than the rest: the agent never invents data for a real chart. When there is none, it asks, shows the chart's own example, or, only when you ask, makes up data that the chart labels as illustrative.

When agents made charts for me, they were fast, and the charts were the library's defaults: the wrong type, a title that named the topic, colours on everything. The fix wasn't a better prompt. It was giving the agent a way to choose and a library whose defaults were already good.

To try the chart above yourself:

```
npx chartreuse@0.1.6 add message-network
```

[Chartreuse and AI agents](/docs/agents/) has the setup for every agent and the recipes for building your own. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=aeo) helps other people find it.
