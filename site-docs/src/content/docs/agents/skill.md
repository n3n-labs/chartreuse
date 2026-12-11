---
title: Agent skill
description: The Chartreuse skill teaches an agent to pick a chart by data type, install it, mount it with real data, theme it and render it.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse …`, the Claude Code plugin and `npx skills add` (the skill file lives in that repo) don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

The skill is one Markdown file, [`skill/chartreuse/SKILL.md`](https://github.com/n3n-labs/chartreuse/blob/main/skill/chartreuse/SKILL.md), that an agent loads when asked to chart, graph, plot or visualise data, make an animated chart or a data video, or pick the right chart for some data.

## Install

- **Claude Code** (skill and MCP server together):
  ```text
  /plugin marketplace add n3n-labs/chartreuse
  /plugin install chartreuse@chartreuse
  ```
- **Any agent that reads skills**: `npx skills add n3n-labs/chartreuse`
- **By hand**: copy `skill/chartreuse/` into your agent's skills folder (for Claude Code, `.claude/skills/`).

## What it tells the agent to do

1. **Name the data type**, from the ten, in one line.
2. **Pick the chart**: with the MCP server, `suggest_charts` then `get_chart` on the top two; without it, `llms.txt` or `npx chartreuse list --type <id>`.
3. **Install**: `npx chartreuse add <id>`, and run any `npm i` it prints.
4. **Mount it with the user's real data**: shape rows like the chart's fields, set units, hints and labels, and write the title as the finding.
5. **Theme and video**, when asked: `npx chartreuse theme --from ...` and `npx chartreuse render ...`.

Each step has a *done when* line, so the agent knows when to move on. The skill also carries the design rules: six colours at most, grey for what isn't the point, readable at 375 px, motion once, sound off until the viewer turns it on.

When it runs the CLI, the skill sets `CHARTREUSE_VIA=skill` so anonymous counts can tell skill runs apart. `CHARTREUSE_TELEMETRY=0` turns the counts off.
