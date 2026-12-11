# Nightingale rose

> Use a Nightingale rose to compare a value across the months of a cycle, with wedge size showing the value, so seasonal peaks jump out.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse add nightingale-rose`, or registry item `/r/nightingale-rose.json` (until the npm package is out, only the registry item works)
- Example: **Disease, not wounds, killed most British soldiers in the Crimean War** (Deaths in the British army in the East, annual rate per 1,000 soldiers, by cause, April 1854 to March 1856)
- How to read it: Each wedge is a month, clockwise from the top; its area shows the death rate, blue for preventable disease, orange for wounds and purple for other causes.
- Phone: Adapts to mobile (Stacks the roses one under the other on phones and portrait frames) · Video formats: none passed; closest 16:9

## Use it when
- a cyclical measure (months, hours, compass directions) where the peaks are the story
- a memorable, poster-like view of 12 to 24 values
- a few overlaid categories that differ a lot in size

## Avoid it when
- readers must compare values precisely (use bars in a row)
- the categories have no cycle
- the categories are close in size and would hide one another
- more than five overlaid categories (the tail folds into Other)
- more than three years of months (only the last 36 are drawn)

## Data it needs
A list of rows, one object per row (the example has 24): `month`, `army`, `disease`, `wounds`, `other`, `diseaseRate`, `woundsRate`, `otherRate` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `month` (date): the wedge's label, one row per wedge. Month names ("Apr 1854", "2023-04") make one 12-wedge rose per year, up to three; any other labels (hours, directions) make one rose with a wedge each, up to 36
- `army` (number, unit "soldiers", format count): optional: what the counts are out of (the army's average size that month), shown on hover
- `disease` (number, unit "deaths", format count): optional: a count behind a rate (a key with a matching "…Rate" key is shown on hover, not drawn). Here: deaths from zymotic (preventable) disease
- `wounds` (number, unit "deaths", format count): deaths from wounds
- `other` (number, unit "deaths", format count): deaths from all other causes
- `diseaseRate` (number, unit "per 1,000", format decimal): one overlaid layer per number key (bar army and counts), in the data's order; 1 to 5 causes (more fold into Other), any names. Here: annual death rate from disease, per 1,000
- `woundsRate` (number, unit "per 1,000", format decimal): annual death rate from wounds, per 1,000
- `otherRate` (number, unit "per 1,000", format decimal): annual death rate from other causes, per 1,000

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a wedge to read its values and, when the data has them, the counts behind them
- Motion: Wedges open clockwise month by month, the first year then the second, like a clock hand sweeping.
- Sound: A pop pitched by month on hover. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "nightingale-rose",
  "title": "Disease, not wounds, killed most British soldiers in the Crimean War",
  "subtitle": "Deaths in the British army in the East, annual rate per 1,000 soldiers, by cause, April 1854 to March 1856",
  "data": "/charts/nightingale-rose.data.json"
}
```

## Source
Nightingale: Florence Nightingale's data on deaths from various causes in the Crimean War (HistData R package), Rdatasets (Vincent Arel-Bundock), from HistData by Michael Friendly (Public domain (published by Florence Nightingale in 1858)), retrieved 2026-12-01: https://vincentarelbundock.github.io/Rdatasets/doc/HistData/Nightingale.html

Note: As in Nightingale's diagram, each wedge's area, not its radius, is proportional to the rate; the layers overlap rather than stack.

Inspired by: [Diagram of the causes of mortality in the army in the East](https://commons.wikimedia.org/wiki/File:Nightingale-mortality.jpg), Florence Nightingale (1858) (linked, not copied).

Live: /charts/nightingale-rose · Manifest: /charts/nightingale-rose.json · Tags: Nightingale rose, coxcomb, polar area chart, history, health, Florence Nightingale, seasonal
