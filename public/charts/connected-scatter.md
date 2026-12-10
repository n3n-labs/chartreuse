# Connected scatter

> Use a connected scatter to trace how two measures moved together over time, one point per year joined in order.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add connected-scatter`, or registry item `/r/connected-scatter.json` (until the npm package is out, only the registry item works)
- Example: **CO2 has risen every year since 1959, and in 2024 the world ran 1.5°C above the late 1800s** (Yearly mean CO2 at Mauna Loa (ppm) and global surface temperature anomaly vs 1861–1890 (°C), 1959–2025)
- How to read it: Each dot is a year, joined in order from 1959 at bottom left to 2025 at top right; filled dots mark each decade.
- Phone: Not recommended for mobile (On a phone marks are too small to see or tap (checked by eye)) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- two measures change over the same years and their joint path is the story
- the path loops, stalls or turns back
- 10 to 80 time points

## Avoid it when
- readers are new to charts and need time on the x axis (use two lines)
- the path crosses itself so often it tangles
- only one measure changes over time

## Data it needs
A list of rows, one object per row (the example has 67): `year`, `ppm`, `anomaly` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the step; points are joined in this order
- `ppm` (number, unit "ppm", format decimal): annual mean CO2 at Mauna Loa, parts per million
- `anomaly` (number, unit "°C", format decimal): global mean near-surface temperature vs 1861–1890, °C

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a year to read both measures
- Play walks the path year by year
- Hear the warming plays the temperature series as notes
- Motion: The path draws itself year by year from 1959, so the climb happens in time, not all at once.
- Sound: A pop on hover, higher for later years; the button sonifies the warming. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "connected-scatter",
  "title": "CO2 has risen every year since 1959, and in 2024 the world ran 1.5°C above the late 1800s",
  "subtitle": "Yearly mean CO2 at Mauna Loa (ppm) and global surface temperature anomaly vs 1861–1890 (°C), 1959–2025",
  "data": "/charts/connected-scatter.data.json"
}
```

## Source
Mauna Loa CO2 annual mean data; global temperature anomaly (HadCRUT5), NOAA Global Monitoring Laboratory; Met Office Hadley Centre via Our World in Data (Public domain (NOAA); CC BY 4.0 (Our World in Data)), retrieved 2026-12-01: https://gml.noaa.gov/ccgg/trends/data.html

Note: Temperature: https://ourworldindata.org/grapher/temperature-anomaly. A yearly anomaly above 1.5°C is not the same as breaching the Paris limit, which is a 20-year average.

Live: /charts/connected-scatter · Manifest: /charts/connected-scatter.json · Tags: connected scatter, path, two measures over time, climate, co2, temperature, global warming
