---
title: Use your own data
description: Shape your rows for a chart, map your field names, set units and formats, and credit your source.
---

:::caution[Not on npm yet]
<!-- prelaunch: remove these notes once `chartreuse` is on npm and the repo is public -->
The `chartreuse` npm package and the GitHub repo aren't public yet, so `npx chartreuse render` and the other `npx chartreuse …` commands don't work today. What works now: install a chart's source from the registry at `https://chartreuse.dev/r/<id>.json` ([one command, no package](/docs/start/quickstart/#without-the-npm-package)).
:::

Every chart ships with real example data in `data.json` and a list of the fields it expects in `meta.json`. Your rows need the same shape: the same nesting and the same kinds of values. The key names can be your own.

## See the shape a chart expects

```bash
cat chartreuse/charts/dumbbell/meta.json   # "fields": name, type, description, unit, format
cat chartreuse/charts/dumbbell/data.json   # a real example in that shape
```

Field types are `number`, `category`, `year`, `date`, `place` and `text`. Agents can call `get_example_data` or `data_spec` on the [MCP server](/docs/agents/mcp/) for the same information.

Some charts take a second shape, listed in `meta.shapes`. A Sankey, for example, also accepts `{ links: [{ source, target, value }] }`, or a CSV with those three columns.

## Your own key names

`chartreuse render --data` and the Studio match your keys to the chart's by kind (a year with a year, text with text) and by similar names, and print what they matched. When two of your keys could be either way round, they ask you to say which:

```bash
npx chartreuse render scatter --data countries.csv --field gdp=income --field life=lifeExpectancy
```

Fields marked `series` take any number of keys with any names, one series each.

## Units and number formats

Units follow your data, not the example. Every number field has a `unit` (as readers see it: "people", "USD", "%") and a `format` (`count`, `decimal`, `percent`, `currency` or `compact`). Scales, ticks and labels come from your rows.

When your numbers are in another unit, set it in `mount`:

```ts
mount(el, render, {
  meta: { ...meta, fields: meta.fields.map((f) => (f.name === "share" ? { ...f, unit: "orders", format: "count" } : f)) },
  data: rows,
});
```

or on the command line: `--unit share=orders --format share=count`.

A few fields can't change unit:

- `percentOnly` fields must stay percentages from 0 to 100. Pick another chart if your values aren't shares.
- `fixed` fields are positions, such as latitude or rank.
- `sign: "non-negative"` fields are sizes drawn from zero; `sign: "positive"` fields sit on a log scale. For values below zero, pick a chart with a zero line.

## The chart's own words

Each example comes with words and settings tuned for it in `meta.hints`: a noun such as "countries", side names, a reference label, group order, a map centre. With your data these fall back to neutral words, and `render` lists them. Set yours:

```bash
npx chartreuse render dumbbell --data rows.json --hint noun=people --hint 'groups=["North","South"]'
```

Axis titles and tooltips use each field's description. Set your words with `--label gdp="income per person"`, or by editing the field's `description` in `meta`.

## Titles and sources

- Write `title` as the finding ("Exports doubled since 2010"), and `subtitle` as what is measured and its unit.
- Credit your data: `mount(el, render, { meta, data, source: "Source: my survey, 2026" })`, or `source: false` for none. On the command line, `--source "..."` or `--no-source`.
- The example's own source is shown by default, because its licence (often CC BY) asks for the credit.

## When the data doesn't fit

`chartreuse render --data` checks your rows before drawing and exits with code 1, naming the row and field at fault, when the file is empty or `null`, a field is missing, a number is text or null, or a value breaks the field's `sign` rule. It also exits 1 if the chart drew with page errors or printed `NaN`, `undefined` or `Invalid Date`. A non-zero exit is never a usable video.
