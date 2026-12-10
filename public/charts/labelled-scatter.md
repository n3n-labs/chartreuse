# Labelled scatter

> Use a labelled scatter when there are few enough items (up to about 40) that every point deserves its name on the chart.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add labelled-scatter`, or registry item `/r/labelled-scatter.json` (until the npm package is out, only the registry item works)
- Example: **The Dutch are the tallest men and women; everywhere, men stand about 9 to 15 cm taller** (Mean adult height of men and women born in 1996, 32 countries, cm)
- How to read it: Each dot is a country: further right means taller women, higher means taller men; the dashed lines mark men 10 and 14 cm taller.
- Phone: Not recommended for mobile (On a phone labels are hard to read or overlap (checked by eye)) · Video formats: none passed; closest 9:16

## Use it when
- 10 to 40 items that readers will look for by name
- two measures per item in the same unit
- the names are the point, not just the pattern

## Avoid it when
- hundreds of items (label a few, or use search and hover)
- points sit so close that labels need long leader lines
- names are long (use codes and a key)

## Data it needs
A list of rows, one object per row (the example has 32): `country`, `men`, `women` required; `year` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `country` (category): the item and its label
- `men` (number, unit "cm", format decimal): mean height of 18-year-old men, cm
- `women` (number, unit "cm", format decimal): mean height of 18-year-old women, cm
- `year` (year): birth year of the cohort (optional; shown in the tooltip)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a dot or a name to read both heights and the gap
- Motion: Dots pop in one by one and their names fade in after; leader lines appear last, only where a name had to move away from its dot.
- Sound: A pop on hover pitched by the size of the gap. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "labelled-scatter",
  "title": "The Dutch are the tallest men and women; everywhere, men stand about 9 to 15 cm taller",
  "subtitle": "Mean adult height of men and women born in 1996, 32 countries, cm",
  "data": "/charts/labelled-scatter.data.json"
}
```

## Source
Average height of men; average height of women, Our World in Data (NCD Risk Factor Collaboration, NCD-RisC) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/average-height-of-men

Note: Heights are modelled estimates for people who turned 18 in 2014. The smallest gap is East Timor's (8.6 cm); the largest is Argentina's (15.4 cm).

Live: /charts/labelled-scatter · Manifest: /charts/labelled-scatter.json · Tags: labelled scatter, label placement, annotation, collision avoidance, height, people, health
