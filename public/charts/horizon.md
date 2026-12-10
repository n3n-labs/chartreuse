# Horizon chart

> Use a horizon chart to fit many time series into little height: each area is cut into bands and folded, so darker means further from zero.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add horizon`, or registry item `/r/horizon.json` (until the npm package is out, only the registry item works)
- Example: **The Arctic has warmed faster than any other part of the planet** (Annual surface temperature anomaly by latitude band, °C versus the 1951 to 1980 average, 1880 to 2025)
- How to read it: Each row is one band of latitude; orange is warmer than 1951 to 1980 and blue cooler, and every darker shade adds 0.75 °C.
- Phone: Not recommended for mobile (8 labels overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- many series (6 to 50) share one unit and one time axis
- vertical space is scarce
- where and when values run high matters more than exact numbers

## Avoid it when
- the audience has never seen one and there is no time to explain
- exact values matter (use lines)
- only two or three series

## Data it needs
One object (not a list of rows) with keys `years`, `bands`; its fields: `years`, `bands[].key`, `bands[].name`, `bands[].values` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `years` (year): the shared time axis
- `bands[].key` (category): the latitude band, as named by NASA
- `bands[].name` (category): a plain name for the band
- `bands[].values` (number, unit "°C", format decimal): temperature anomaly, °C, one per year

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- move across any row to read every band's anomaly in that year
- Motion: The bands wipe in from 1880 while the shades stack up darker, one fold at a time.
- Sound: A pop pitched by band when the year under the pointer changes. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "horizon",
  "title": "The Arctic has warmed faster than any other part of the planet",
  "subtitle": "Annual surface temperature anomaly by latitude band, °C versus the 1951 to 1980 average, 1880 to 2025",
  "data": "/charts/horizon.data.json"
}
```

## Source
GISS Surface Temperature Analysis (GISTEMP v4), zonal annual means, NASA Goddard Institute for Space Studies (Public domain (NASA data)), retrieved 2026-12-01: https://data.giss.nasa.gov/gistemp/

Note: Polar bands have few stations before the 1950s, so their early years are uncertain.

Inspired by: [Sizing the horizon: the effects of chart size and layering on the graphical perception of time series visualizations](https://idl.cs.washington.edu/papers/horizon/), Jeffrey Heer, Nicholas Kong, Maneesh Agrawala (linked, not copied).

Live: /charts/horizon · Manifest: /charts/horizon.json · Tags: horizon, dense time series, temperature, climate, Arctic, warming
