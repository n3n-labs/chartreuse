# Gauge chart

> Use a gauge chart to show where one reading sits between a low and a high end, and how it got there.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse@0.1.6 add gauge`, or registry item `/r/gauge.json`
- Example: **Carbon dioxide in the air is up 35% since 1959, and now climbs almost three times as fast** (Yearly average at Mauna Loa, Hawaii, parts per million)
- How to read it: The needle shows the latest reading, and each tick outside the dial is an earlier year, so wider gaps mean a faster rise.
- Labels: Mobile, Motion, Classic
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- one reading on a known scale: a level, a temperature, a score
- the ends of the scale mean something to the reader
- earlier readings show how the needle got there

## Avoid it when
- comparing several readings (use bars or a bullet chart)
- a share of a whole (use a progress ring)
- the exact path over time is the story (use a line)
- the ends of the scale would be arbitrary and nobody would know what full means

## Data it needs
A list of rows, one object per row (the example has 67): `year`, `reading` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year of the reading
- `reading` (number, unit "ppm", format decimal): the value the needle points at

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a tick for that year's reading, a bar for its pace, or the dial for when it was passed
- on a phone, Play moves the needle stretch by stretch
- Motion: The needle passes every reading in turn, the same time for each year, so it speeds up as the readings did.
- Sound: Soft plucks climb as the needle moves, and one reveal when it reaches the latest reading; a soft pop on hover; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "gauge",
  "title": "Carbon dioxide in the air is up 35% since 1959, and now climbs almost three times as fast",
  "subtitle": "Yearly average at Mauna Loa, Hawaii, parts per million",
  "data": "/charts/gauge.data.json"
}
```

## Source
Trends in atmospheric carbon dioxide: Mauna Loa annual mean, NOAA Global Monitoring Laboratory (Public domain (US government)), retrieved 2026-12-15: https://gml.noaa.gov/ccgg/trends/data.html

Note: The dial runs from 300 to 450 ppm, not from zero, so read the needle's place and the ticks, not the coloured length. The splits at 350 and 400 are round numbers, not official limits.

Live: /charts/gauge · Manifest: /charts/gauge.json · Tags: gauge, dial, speedometer, meter, needle, kpi, level, carbon dioxide, climate
