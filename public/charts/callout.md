# Callout

> Use a callout to point straight at the one value that matters, with an arrow and a sentence, so nobody misses it.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add callout`, or registry item `/r/callout.json` (until the npm package is out, only the registry item works)
- Example: **2024 was the warmest year since records began in 1880** (Global surface temperature, difference from the 1951 to 1980 average, °C, 1880 to 2025)
- How to read it: Each bar is one year, above or below the 1951 to 1980 average; the arrow points at the record.
- Phone: Not recommended for mobile (1 label overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- one value is the story: a record, a peak, a break
- readers will glance for a second (social posts, slides)
- the chart is dense and the eye needs a place to land

## Avoid it when
- several points matter equally (use story steps)
- the striking point is obvious without help
- the note would cover data

## Data it needs
A list of rows, one object per row (the example has 146): `year`, `anomaly` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year
- `anomaly` (number, unit "°C", format decimal): global mean temperature minus the 1951 to 1980 mean, °C

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap any bar to read its year
- the Callout toggle hides or shows the note
- Motion: Bars rise left to right, then the arrow draws itself towards the record and the note fades in.
- Sound: A pop on hover, pitched by temperature. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "callout",
  "title": "2024 was the warmest year since records began in 1880",
  "subtitle": "Global surface temperature, difference from the 1951 to 1980 average, °C, 1880 to 2025",
  "data": "/charts/callout.data.json"
}
```

## Source
GISS Surface Temperature Analysis (GISTEMP v4), global land-ocean annual means, NASA Goddard Institute for Space Studies (Public domain (US government work)), retrieved 2026-12-01: https://data.giss.nasa.gov/gistemp/

Live: /charts/callout · Manifest: /charts/callout.json · Tags: annotation, arrow, highlight, record, climate, temperature, warming
