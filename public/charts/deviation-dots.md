# Deviation dots

> Use deviation dots to show each value as its distance above or below an average or baseline line.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse add deviation-dots`, or registry item `/r/deviation-dots.json` (until the npm package is out, only the registry item works)
- Example: **Every year after 1976 has been warmer than the mid-20th-century average** (Global surface temperature, difference from the 1951–1980 average, °C, 1880–2025)
- How to read it: Each dot is one year: orange dots sit above the 1951–1980 average line, blue dots below it.
- Phone: Not recommended for mobile (On a phone labels are hard to read or overlap (checked by eye)) · Video formats: none passed; closest 16:9

## Use it when
- values are best read as above or below a reference (an average, a target, a baseline)
- many items or years, where bars would be heavy
- the sign flips and that flip is the story

## Avoid it when
- the baseline is arbitrary or unexplained
- the absolute level matters more than the difference
- only a few values (use diverging bars)

## Data it needs
A list of rows, one object per row (the example has 146): `year`, `anomaly` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year
- `anomaly` (number, unit "°C", format decimal): global mean surface temperature minus the 1951–1980 mean, °C

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a year to read its anomaly
- Motion: The dots fall from the average line to their places, sweeping from 1880 to today, then the notes appear.
- Sound: No sound of its own: quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "deviation-dots",
  "title": "Every year after 1976 has been warmer than the mid-20th-century average",
  "subtitle": "Global surface temperature, difference from the 1951–1980 average, °C, 1880–2025",
  "data": "/charts/deviation-dots.data.json"
}
```

## Source
GISS Surface Temperature Analysis (GISTEMP v4), global land-ocean annual means (GLB.Ts+dSST), NASA Goddard Institute for Space Studies (Public domain (US government work)), retrieved 2026-12-01: https://data.giss.nasa.gov/gistemp/

Note: Only complete years are shown; 2026 is left out until December is in.

Live: /charts/deviation-dots · Manifest: /charts/deviation-dots.json · Tags: deviation, anomaly, above and below, baseline, climate, temperature, global warming
