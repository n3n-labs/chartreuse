---
title: meta.json
description: The manifest every chart carries, what each key means, and how field options decide which data a chart accepts.
---

Every chart has a `meta.json` next to its code. It's the contract between the chart, the CLI, the MCP server and the site. The JSON Schema is at [`/schema/v1/meta.json`](https://chartreuse.dev/schema/v1/meta.json).

## Keys

| Key | |
|---|---|
| `id`, `name` | Kebab-case id and display name |
| `family` | The data type: `compare`, `parts`, `time`, `relationships`, `spread`, `flow`, `hierarchy`, `maps`, `scale`, `text` |
| `tier` | Always `"free"` |
| `summary` | One sentence: "Use a … to/when …" |
| `title`, `subtitle`, `howToRead` | The example's finding, what is measured, and one line on how to read it |
| `useWhen`, `avoidWhen` | Lists that decide when the chart fits |
| `fields` | Every key the chart reads (below) |
| `hints` | Words and settings that belong to the example: a noun, side names, group order, a map centre |
| `shapes` | A second data shape the chart also accepts |
| `interactions`, `interactive` | What the reader can do: hover, and any slider, drag, sort, filter or zoom |
| `motion`, `sound` | What moves and what it sounds like |
| `mobile`, `mobileNote` | `works`, `adapts` or `desktop`, with a note |
| `ratios`, `bestRatio` | The video formats it passes at: `16:9`, `1:1`, `4:5`, `9:16` |
| `annotations` | Default [callouts and underlines](/docs/guides/callouts/) |
| `physics` | The physics settings a physics chart reads |
| `tags` | Search words |
| `source` | Title, publisher, URL, licence and retrieved date of the example's data |

## Fields

One entry per key the chart reads, named by its path: `gw` for a key of each row, `countries[].mt` for a key inside a nested list.

| Option | When | Effect |
|---|---|---|
| `type` | always: `number`, `category`, `date`, `year`, `place`, `text`, `id` | Your keys are matched to the chart's by type |
| `description` | always | Axis titles and tooltips read it. `--label` overrides |
| `unit`, `format` | every number | How it prints and scales. `--unit` and `--format` override |
| `sign: "non-negative"` | sizes drawn from zero | Values below zero, or all zeros, are refused with a reason |
| `sign: "positive"` | log scales | Zero and below are refused |
| `sign: "any"` | the chart has a zero line | Nothing refused |
| `series: true` | keys that are themselves data (coal, gas, …) | Any number of keys with any names |
| `optional: true` | a key rows may leave out | Checked when given |
| `fixed: true` | positions such as latitude | Keeps its unit |
| `percentOnly: true` | shares of a whole | Must stay 0–100 |

## Example

```json
{
  "id": "dumbbell",
  "family": "compare",
  "fields": [
    { "name": "region", "type": "category", "description": "the item" },
    { "name": "y1950", "type": "number", "unit": "years", "format": "decimal", "description": "the start value (the hollow dot): life expectancy in 1950, years" },
    { "name": "y2023", "type": "number", "unit": "years", "format": "decimal", "description": "the end value (the filled dot): life expectancy in 2023, years" }
  ]
}
```

This example is trimmed. Read a real one at [`/charts/dumbbell.json`](https://chartreuse.dev/charts/dumbbell.json).
