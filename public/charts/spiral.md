# Spiral timeline

> Use a spiral timeline to wind a long monthly series into one ring per year, so the same month lines up on a spoke and a yearly cycle shows as a pattern.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add spiral`, or registry item `/r/spiral.json` (until the npm package is out, only the registry item works)
- Example: **Every year the air's carbon dioxide peaks in May and bottoms out in October** (Monthly mean carbon dioxide at Mauna Loa, Hawaii, against its own 12-month running average, ppm, 1959 to 2026)
- How to read it: The spiral winds out one ring per year from 1959 at the centre; each month is coloured by how far it sits above (orange) or below (blue) the average of the year around it.
- Phone: Not recommended for mobile (5 labels overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- a long series with a strong yearly (or daily, weekly) cycle
- both the cycle and the long trend matter
- a striking, poster-like view suits the audience

## Avoid it when
- readers must compare exact values (use a line or a cycle plot)
- there is no cycle to line up
- the series is short

## Data it needs
One object (not a list of rows) with keys `start`, `months`; its fields: `start`, `months` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `start` (year): the first year
- `months` (number, unit "ppm", format decimal): one list per year (one ring) of values per period, in order, ppm (twelve monthly means in the example; any count works, named by hints.periods, else month names for twelve, else 1 to N; null where not yet measured); the chart computes each period's distance from its centred one-cycle average

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap any cell to read that month's level and its distance from the running average
- Play lights the spiral one year at a time
- Motion: The spiral fills in month by month from the centre outward, like a record being cut.
- Sound: A pop pitched by month on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "spiral",
  "title": "Every year the air's carbon dioxide peaks in May and bottoms out in October",
  "subtitle": "Monthly mean carbon dioxide at Mauna Loa, Hawaii, against its own 12-month running average, ppm, 1959 to 2026",
  "data": "/charts/spiral.data.json"
}
```

## Source
Trends in atmospheric carbon dioxide, Mauna Loa monthly means, NOAA Global Monitoring Laboratory and Scripps Institution of Oceanography (Public domain (NOAA data); cite NOAA GML and Scripps), retrieved 2026-12-01: https://gml.noaa.gov/ccgg/trends/data.html

Note: NOAA interpolates the few missing months; from December 2022 to early July 2023 the readings come from Maunakea, 21 miles away, after the Mauna Loa eruption. The running average and the high and low months are computed in the chart from these values.

Inspired by: [Climate spiral](https://www.climate-lab-book.ac.uk/spirals/), Ed Hawkins (linked, not copied).

Live: /charts/spiral · Manifest: /charts/spiral.json · Tags: spiral, radial, seasonal, cycle, climate, CO2, Keeling curve
