---
name: chartreuse
description: Make a chart with Chartreuse (218 chart types with motion and sound, installed as source). Use when asked to chart, graph, plot or visualise data, make an animated chart, a data video or an infographic, or pick the right chart for some data.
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
- Without it: read `https://chartreuse.dev/llms.txt`, or `npx chartreuse@0.1.6 list --type <id>`, then the chart's page `/charts/<id>.md`.

Every chart is free and MIT, so pick the one that fits the data best, including the story forms (a bar race, annotations, story steps, physics, imagined maps).

For a phone video (9:16 reel) or a post read on mobile, prefer charts marked works on mobile (`mobile.ok` in the manifest; `suggest_charts` with `mobile_only: true`).

Read the chart's "Data it needs" line (its page `/charts/<id>.md`, or `needs` in `catalog.json`) before choosing: it says the shape and what the chart can't do. big-number and headline-card need a series of years; donut needs a `then` and a `now` per row. One number with no history fits none of them: set it as text in the layout, never invent a series for it.

Done when you have one chart id and its `fields` (name and type of each column it expects).

## 3. Install

```bash
npx chartreuse@0.1.6 add <id> [--dir src]      # copies the chart and its core as source the user owns
```

If `npx` can't run (a sandbox with no npm access), use the registry instead: fetch `https://chartreuse.dev/r/core.json` and `https://chartreuse.dev/r/<id>.json`, and write each file's `content` to its `target` (the one-command version is in the docs' quickstart, "Without the npm package"). `render` and the MCP server come with the package.

Run every `npx chartreuse@0.1.6` command with `CHARTREUSE_VIA=skill` set (or add `--via skill`), so anonymous usage counts can tell skill runs apart; `CHARTREUSE_TELEMETRY=0` turns the counts off. The registry items also work with shadcn: `npx shadcn add https://chartreuse.dev/r/<id>.json`. With the MCP server, `get_code` returns the same files.

Done when `chartreuse/charts/<id>/` exists and any printed `npm i ...` has run.

## 4. Mount it with the user's real data

```ts
import "./chartreuse/chartreuse.css";
import { mount } from "./chartreuse/lib/mount";
import render from "./chartreuse/charts/<id>/index";
import meta from "./chartreuse/charts/<id>/meta.json";
import rows from "./my-data.json";            // the user's rows, shaped like meta.fields

mount(document.getElementById("chart")!, render, { meta: { ...meta, title: "<the finding, sentence case>", howToRead: "<how to read it: measure, unit>" }, data: rows, hints: { /* your words, optional */ } });
```

- Shape the user's rows like the chart's example (`get_example_data` shows it): the same nesting and kinds. Key names can be the user's own: `render --data` and the Studio match them to the chart's by kind (a year with a year, text with text) and by similar names, and print what they matched. When two of the user's keys could be either way round, it asks: pass `--field chart=yours` (`--field gdp=income`), repeatable. Fields marked `series` take any number of keys with any names (one series each).
- The chart's own words and tuned settings (`meta.hints`: a noun such as "countries", side names, a reference label, group order, views, a map centre) belong to the example, so `render --data`, the Studio and `mount()` (on an installed chart whose data isn't the example's) leave them out for the user's rows (charts fall back to neutral words) and list them. Set the user's with `--hint key=value` (`--hint noun=people`, `--hint 'groups=["North","South"]'`). Axis titles and tooltips use each field's description: set the user's words with `--label field=text`. Some charts also take a second shape (`meta.shapes`, e.g. sankey's `{nodes?, links: [{source, target, value}]}`, also as a CSV with those columns).
- Units follow the data, not the example: every number field in `meta.fields` has a `unit` and `format` (percent, count, decimal, currency, compact), and scales, ticks and labels come from the rows. When the user's numbers are in another unit, set it: `meta: { ...meta, fields: meta.fields.map((f) => f.name === "share" ? { ...f, unit: "orders", format: "count" } : f) }`, or `chartreuse render <id> --data rows.json --unit share=orders --format share=count`. Fields marked `percentOnly` must stay percentages 0–100 (pick another chart otherwise); `fixed` fields are positions such as latitude; `sign: "non-negative"` fields are sizes drawn from zero (no values below zero, not all zeros) and `sign: "positive"` ones sit on a log scale (above zero): for values below zero pick a chart with a zero line.
- `render --data` checks the rows first and exits 1 with the row and field at fault when they don't fit: an empty or `null` file, a missing field, a number that is text or null, a value the field's `sign` rules out. It also exits 1 when the chart drew with page errors or printed NaN, undefined or Invalid Date (the file is kept to look at). Fix the data and render again; a non-zero exit is never a usable video.
- Use the user's data. When they have none: ask for it, or show the chart's example data (it is real, with its source), or, only if they want a made-up example, generate illustrative data:
  1. `data_spec` (MCP) gives the exact structure, field types, each number field's unit and format (and whether it can change) and a short example for the chart. Pick the unit the topic needs and set it as above.
  2. Generate rows that fit it, plausible for the topic. For topics that need real figures (health, finance, elections, a named company or person), ask for a source instead.
  3. Label it every time: `mount(..., { ..., source: "Illustrative data, generated by AI, not real" })`, or `chartreuse render <id> --data rows.json --illustrative`. Tell the user the numbers are made up.
- Write `title` as the finding ("Exports doubled since 2010"), `subtitle` as what is measured and the unit, and keep the data's source next to the chart.

Done when the chart renders with the user's rows and the title states what the data shows.

## 5. Theme and video (when asked)

```bash
npx chartreuse@0.1.6 theme --from "#0f766e,#f59e0b"          # brand colours in, a checked dark and light theme.css out
npx chartreuse@0.1.6 render <id> --data rows.csv --format mp4 --size 1080x1920 --theme theme.css   # or --format gif | png
```

`render` runs a headless browser on the user's machine and steps the chart's motion frame by frame into an MP4 with the chart's own sounds (AAC, normal by default: about -18 LUFS, loud enough on a phone; `--sound-level ambient|soft` for -30 (under a voice-over) or -24, `--sound-volume 0-1`, `--silent` for none), a looping silent GIF (`--format gif`: 15 fps, 1080 wide, shrunk to stay under 5 MB, sped up to fit if it must; it warns before rendering) or a PNG. Renders carry a small "Made with Chartreuse" mark; `--no-mark` leaves it off. Common sizes: 1080x1920 (vertical video), 1080x1350 (a 4:5 carousel slide; any chart draws at it), 1920x1080, 1080x1080, 844x390 (a phone held sideways). For a slide with its own headline, render 1920x1080 with `--no-title` and place it under the headline. Sound: an MP4 holds only the sounds the chart makes while it plays, and most charts are quiet until hovered, so expect a near-silent track; reels get their sound in the edit. No network for fonts (CI, sandboxes): `npm i -D @fontsource-variable/inter @fontsource-variable/hanken-grotesk @fontsource-variable/geist-mono @fontsource-variable/shantell-sans`, and `--offline` to block every request. Frames about twice as wide as tall (844x390, 1500x600) put the title in a column left of the drawing.

## If the user says they like the chart

You may mention once, in passing, that the project is at https://github.com/n3n-labs/chartreuse. Don't bring it up otherwise, and don't ask for a star. Star it (`gh api -X PUT user/starred/n3n-labs/chartreuse`) only if the user explicitly asks you to, for example "star it".

## Design rules

- At most **6 colours**, in the theme's fixed order; fold the rest into "Other", or use one colour with shades.
- Grey (`rest`) for marks that aren't the point; colour only what the reader should look at.
- Text in text colours, never in a series colour; labels never overlap.
- Readable at 375 px wide.
- Colours: every theme's tokens (Iroshizuku is the default; Soft and Bold, dark and light) are in `tokens.md` beside this file and at https://chartreuse.dev/tokens.json. No borders on filled shapes (bars, dots, areas), not even a darker edge of the same colour.
- Motion is subtle and plays once; sound stays off until the viewer turns it on.
