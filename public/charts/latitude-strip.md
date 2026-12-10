# Latitude strip

> Use a latitude strip to total a map's values in bands of latitude, drawn beside the map at the same heights.

- Data type: Values by place (`maps`)
- Free (MIT): install with `npx chartreuse add latitude-strip`, or registry item `/r/latitude-strip.json` (until the npm package is out, only the registry item works)
- Example: **Nearly one in four of 2025's strong earthquakes struck at 50–55°N, after the Kamchatka giant** (Earthquakes of magnitude 5 or more, 2025, counted in 5° bands of latitude)
- How to read it: Each dot is a quake; the bars on the right count the quakes in each 5° band, level with that band on the map.
- Phone: Not recommended for mobile (2 labels overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- many points or values where north–south position matters
- a map and a total should be read together
- bands of latitude mean something (climate, daylight, aftershock zones)

## Avoid it when
- east–west position is the story (use a longitude strip or a plain map)
- few points (the bars say little)
- areas, not points (use a choropleth)

## Data it needs
A list of rows, one object per row (the example has 2130): `[0]`, `[1]`, `[2]` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `[0]` (number, unit "°", format decimal): longitude
- `[1]` (number, unit "°", format decimal): latitude
- `[2]` (number, unit "magnitude", format decimal): magnitude

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a band to read its count and light its quakes on the map
- Motion: Quakes land on the map, then the strip's bars grow out from the map edge.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "latitude-strip",
  "title": "Nearly one in four of 2025's strong earthquakes struck at 50–55°N, after the Kamchatka giant",
  "subtitle": "Earthquakes of magnitude 5 or more, 2025, counted in 5° bands of latitude",
  "data": "/charts/latitude-strip.data.json"
}
```

## Source
Earthquake catalogue (ComCat), magnitude 5+, 1 January to 31 December 2025, USGS Earthquake Hazards Program (Public domain (US federal government work)), retrieved 2026-12-01: https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=5

Live: /charts/latitude-strip · Manifest: /charts/latitude-strip.json · Tags: latitude, marginal histogram, map, earthquakes, aftershocks, USGS, strip
