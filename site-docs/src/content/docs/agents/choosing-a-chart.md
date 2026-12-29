---
title: How your agent picks the right chart
description: 218 charts and no chart crimes. How an AI agent chooses a chart with Chartreuse — data types, suggest_charts in the MCP server, and the "avoid it when" list on every chart.
---

"200+ charts is a lot! How can my agent select the right chart without committing chart crimes?" A friend asked this on launch day. Here is the honest answer.

A big catalogue only helps an agent if it can narrow it fast and knows what *not* to draw. Chartreuse gives it four layers.

## 1. Ten data types, not 218 charts

Every chart belongs to one data type: values per item, shares of a total, values over time, several measures per item, many values of one measure, movement between stages, groups within groups, values by place, one very big or small number, and words. An agent that can say what its data *is* ("values over time, by region") is choosing among 10 to 39 charts, not all 218 charts.

`list_families` in the MCP server returns the ten types with their chart counts. `profile_data` reads a few rows and says which types fit: each field's type (number, category, year, date, place, text), how many distinct values it has, and whether the numbers look like shares of a whole.

## 2. `suggest_charts` ranks a short list

The agent calls `suggest_charts` with two things: `need`, what the reader should take away, in plain words, and `data_sample`, a few real rows.

```text
suggest_charts {
  need: "which countries emit the most CO2 per person",
  data_sample: "country,co2\nQatar,35.6\nKuwait,25.0\n..."
}
```

It returns about six charts, each with a one-line *why* ("Because it changes over time"), whether it reads on a phone, and the video formats it passes at. The ranking matches the words against each chart's cues and tags, then checks the sample's field types against the fields each chart needs: a chart that needs a start and an end date drops when the data has none.

It is a fast filter, not a judge. It runs locally with no model call, so it can miss phrasing it has no cue for. That's why the next step matters.

## 3. "Avoid it when" on every chart

All 218 charts carry a **use it when** and an **avoid it when** list, written for the decision, not for marketing. The MCP server's `get_chart` returns them, and so does `suggest_charts` with `verbose: true`. A few real ones:

- **Donut:** avoid with more than five parts (use bars), when parts are close in size and must be ranked (use bars), or when you compare several wholes (use stacked bars).
- **Sorted bars:** avoid when values change over time (use a line or a bump chart), or when there are two values per item (use a dumbbell or grouped bars).
- **Treemap:** avoid when readers must compare similar sizes exactly (use sorted bars), when values can be negative, or with fewer than about six parts.
- **Bar race:** avoid when readers need to compare trends precisely (use lines), when the ranking barely changes, or when it will only be seen as a still image.

Most "avoid" lines name the chart to use instead, so an agent that reads them moves to a better fit rather than stopping. The server's own instructions tell every MCP client to read the top results' use/avoid lists before installing one.

## 4. Some crimes are refused outright

Where a chart can only mean one thing, the CLI won't draw it wrong. A chart made for shares of a whole won't render a field that isn't a percentage. It stops and points back to `suggest_charts`. CSV input is checked against the columns the chart needs, and the CLI names the missing ones. The MCP server never invents data for a real chart: example data is for showing a chart's form only, and [made-up data must say so](/docs/guides/illustrative-data/).

## The loop that works

1. Name the data type in one line.
2. `suggest_charts` with the takeaway and a few real rows.
3. `get_chart` on the top two; read **avoid it when**.
4. Install one (`npx chartreuse@0.1.6 add <id>`), write a title that states the finding, render, and check the exit code.

Set it up for your agent: [MCP server](/docs/agents/mcp/) · [Agent skill](/docs/agents/skill/) · [llms.txt](/docs/agents/llms-txt/). Choosing by hand? See [Pick a chart](/docs/start/pick-a-chart/).
