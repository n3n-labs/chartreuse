# Cycle plot

> Use a cycle plot to separate a seasonal pattern from the long trend: one small line per month (or weekday) across the years, side by side.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add cycle-plot`, or registry item `/r/cycle-plot.json` (until the npm package is out, only the registry item works)
- Example: **September's Arctic sea ice has shrunk the most, by about a third since 1979** (Arctic sea ice extent by month, million km², 1979 to 2025)
- How to read it: Each panel is one month, running 1979 to 2025 left to right; the panel's height shows the season and its slope the long-term change.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 16:9)

## Use it when
- data has a seasonal cycle and a trend
- readers ask which part of the year changed most
- several years of monthly (or weekday) data

## Avoid it when
- only one or two years of data (use a line)
- there is no seasonal pattern
- the audience needs a single headline trend

## Data it needs
A list of rows, one object per row (the example has 12): none required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `[month][].year` (year): one list per period of the cycle, in order (twelve months, January first, in the example), or an object keyed by period name; the year. Periods are named by their keys, else hints.periods, else month names for twelve, else 1 to N
- `[month][].extent` (number, unit "million km²", format decimal): the value for that period and year (monthly mean Arctic sea ice extent, million km², in the example)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover a panel to see that year's value in every month
- Motion: The month lines draw on one after another from January, then the monthly averages appear.
- Sound: A pop pitched by month on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "cycle-plot",
  "title": "September's Arctic sea ice has shrunk the most, by about a third since 1979",
  "subtitle": "Arctic sea ice extent by month, million km², 1979 to 2025",
  "data": "/charts/cycle-plot.data.json"
}
```

## Source
Sea Ice Index, version 4 (G02135), monthly Northern Hemisphere extent, National Snow and Ice Data Center (NSIDC), with NOAA (Free to use with citation (NSIDC data policy)), retrieved 2026-12-01: https://nsidc.org/data/g02135/versions/4

Note: December 1987 and January 1988 are missing in the source after a satellite failure.

Inspired by: [Introduction to cycle plots](https://www.perceptualedge.com/articles/guests/intro_to_cycle_plots.pdf), Naomi Robbins (linked, not copied).

Live: /charts/cycle-plot · Manifest: /charts/cycle-plot.json · Tags: cycle plot, seasonal, month plot, climate, Arctic, sea ice
