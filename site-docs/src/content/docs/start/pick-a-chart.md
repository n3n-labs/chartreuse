---
title: Pick a chart
description: Name your data type first, then choose the chart within it using each chart's use-it-when and avoid-it-when lists.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse list` and the other `npx chartreuse …` commands don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

Choosing well is most of the work. Chartreuse makes it a two-step decision.

## 1. Name the data type

Say in one line what your data is: "weekly counts for a year" is **values over time** (`time`); "the share of each energy source in 2024" is **shares of a total** (`parts`). The [ten data types](/docs/start/introduction/#how-it-is-organised) cover every chart.

If you aren't sure, the [search page](/) takes a plain description, and the MCP server's `profile_data` reads a sample of your rows and says which types fit.

## 2. Choose within the type

Every chart has a **use it when** and an **avoid it when** list, its expected fields, whether it works on a phone, and which video formats it passes at. Compare two or three candidates:

```bash
npx chartreuse list --type time
```

Then read each one's page at `chartreuse.dev/charts/<id>`, or its Markdown at `/charts/<id>.md`. The [chart catalogue](/docs/reference/charts/) lists all 214 by type.

## Rules of thumb

- **Exact comparison beats spectacle.** If readers must compare close values, use sorted bars, a dot plot or a lollipop. Use the story forms (bar race, archipelago, physics charts, imagined maps) when the point is to be felt and remembered.
- **One finding, one highlight.** If the title is about one item, pick a chart that can grey the rest (one bar in colour, donut with one highlight).
- **Phones first for social video.** For a 9:16 reel, prefer charts marked *works on mobile* or *adapts to mobile*.
- **Six colours at most.** Fold the long tail into "Other", or use one colour in shades.

## Let an agent choose

With the [MCP server](/docs/agents/mcp/) connected, an agent calls `suggest_charts` with what the reader should take away and a few real rows, then reads the top results with `get_chart`. You can ask in plain words: *"Chart how each region's life expectancy changed between 1950 and 2023."*
