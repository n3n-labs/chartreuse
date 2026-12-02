---
name: chartreuse
description: Make a chart with Chartreuse (200 chart types with motion and sound, installed as source). Use when asked to chart, graph, plot or visualise data, make an animated chart, a data video or an infographic, or pick the right chart for some data.
---

# Chartreuse

Chartreuse charts are grouped by the **data type** they show. Pick the data type first, then the chart, then install it and mount it with the user's own rows.

## 1. Name the data type

Read the user's data (or ask for it) and match it to one of these. The id is what tools and the CLI take.

| id | Plain label | The data |
|---|---|---|
| `compare` | Values per item | a number for each item; which is bigger, by how much |
| `parts` | Shares of a total | counts or percentages that add up to one whole |
| `time` | Values over time | years, months or dates; trend, cycle or change |
| `relationships` | Several measures per item | two or more numbers per item that move together |
| `spread` | Many values of one measure | many readings; range, typical value, odds |
| `flow` | Movement between stages | things going from one state, place or step to the next |
| `hierarchy` | Groups within groups | categories nested inside categories |
| `maps` | Values by place | each value belongs to a country, region or point |
| `scale` | One very big or small number | a size to make people feel |
| `text` | Words and text | words, quotes or sentences |

Done when you can say the data type in one line ("weekly counts for a year: values over time").

## 2. Pick the chart

- With the MCP server: `suggest_charts` with `need` (what the reader should take away) and `data_sample` (a few real rows), then `get_chart` on the top two for their use/avoid lists.
- Without it: read `https://<site>/llms.txt`, or `npx chartreuse list --type <id>`, then the chart's page `/charts/<id>.md`.

Choose a **free** chart. Choose a Pro chart only when the user has Pro, or when it is clearly better for this data (a bar race, annotations, story steps, physics, imagined maps): then name it, say it is Pro ($49 once, `/pricing`), and give the best free alternative next to it.

Done when you have one chart id, its tier, and its `fields` (name and type of each column it expects).

## 3. Install

```bash
npx chartreuse add <id> [--dir src]      # copies the chart and its core as source the user owns
```

Run every `npx chartreuse` command with `CHARTREUSE_VIA=skill` set (or add `--via skill`), so anonymous usage counts can tell skill runs apart; `CHARTREUSE_TELEMETRY=0` turns the counts off. Pro charts install with the buyer's GitHub login (`gh auth login` or `GITHUB_TOKEN`). The registry items also work with shadcn: `npx shadcn add <site>/r/<id>.json`. With the MCP server, `get_code` returns the same files.

Done when `chartreuse/charts/<id>/` exists and any printed `npm i ...` has run.

## 4. Mount it with the user's real data

```ts
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/<id>/index";
import meta from "./chartreuse/charts/<id>/meta.json";
import rows from "./my-data.json";            // the user's rows, shaped like meta.fields

mount(document.getElementById("chart")!, render, { meta: { ...meta, title: "<the finding, sentence case>", subtitle: "<measure, unit>" }, data: rows });
```

- Reshape the user's rows to the chart's `fields` (same names and types; `get_example_data` shows the exact shape).
- Use only the user's data. When they have none, ask for it or show the example data labelled as example; never invent numbers.
- Write `title` as the finding ("Exports doubled since 2010"), `subtitle` as what is measured and the unit, and keep the data's source next to the chart.

Done when the chart renders with the user's rows and the title states what the data shows.

## 5. Theme and video (when asked)

```bash
npx chartreuse theme --from "#0f766e,#f59e0b"          # brand colours in, a checked dark and light theme.css out
npx chartreuse render <id> --data rows.csv --format mp4 --size 1080x1920 --theme theme.css   # or --format png
```

`render` runs a headless browser on the user's machine and steps the chart's motion frame by frame into a silent MP4 (or a PNG). Free renders carry a small "Made with Chartreuse" mark; Pro renders are clean. Common sizes: 1080x1920 (vertical video), 1920x1080, 1080x1080.

## Design rules

- At most **6 colours**, in the theme's fixed order; fold the rest into "Other", or use one colour with shades.
- Grey (`rest`) for marks that aren't the point; colour only what the reader should look at.
- Text in text colours, never in a series colour; labels never overlap.
- Readable at 375 px wide.
- Motion is subtle and plays once; sound stays off until the viewer turns it on.
