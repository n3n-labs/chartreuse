# Mountain range

> Use a mountain range to show a long series with repeating peaks: each peak becomes a summit, so the eye counts cycles and spots the tallest.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add mountain-range`, or registry item `/r/mountain-range.json` (until the npm package is out, only the registry item works)
- Example: **The Sun's sunspots rise to a summit about every 11 years; the tallest came in 1957** (Yearly mean sunspot number, 1749–2025)
- How to read it: The skyline is the number of sunspots each year; every flag marks a solar maximum, and the summits capped in snow topped 200.
- Phone: Not recommended for mobile (1 label overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- a long series that rises and falls in cycles
- the peaks, and the tallest peak, are the story
- a landscape metaphor suits an explainer

## Avoid it when
- the series has no peaks worth naming
- several series must be compared (use lines)
- values can be negative

## Data it needs
A list of rows, one object per row (the example has 277): `year`, `sunspots` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year
- `sunspots` (number, unit "sunspots", format decimal): mean of that year's monthly sunspot numbers

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap anywhere on the range to read a year
- Hear the summits plays each peak as a note
- Motion: The range is revealed from west to east like dawn crossing it, flags popping up on each summit as the light reaches them, and the snow settles last.
- Sound: A soft pop on hover, pitched by height; the peaks as notes on request. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "mountain-range",
  "title": "The Sun's sunspots rise to a summit about every 11 years; the tallest came in 1957",
  "subtitle": "Yearly mean sunspot number, 1749–2025",
  "data": "/charts/mountain-range.data.json"
}
```

## Source
Observed solar cycle indices, NOAA Space Weather Prediction Center (from SILSO, Royal Observatory of Belgium) (US Government work, public domain), retrieved 2026-12-01: https://services.swpc.noaa.gov/json/solar-cycle/observed-solar-cycle-indices.json

Note: Yearly means of the monthly sunspot number (SILSO version 2); 2026 is left out because it is not complete. A summit is a year higher than every year within five either side.

Live: /charts/mountain-range · Manifest: /charts/mountain-range.json · Tags: mountains, skyline, peaks, cycles, area, sun, space, sunspots
