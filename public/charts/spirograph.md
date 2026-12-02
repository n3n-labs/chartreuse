# Spirograph

> Use a spirograph to draw a cyclical series as looping petals, one loop per period, so strong and weak cycles look like different flowers.

- Data type: Values over time (`time`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add spirograph`, or registry item `/api/r/spirograph.json`
- Example: **The Sun's current cycle has already outshone the last one, the weakest of six since 1964** (Monthly mean total sunspot number, solar cycles 20 to 25 (October 1964 to today); one petal per year of the cycle)
- How to read it: The pen circles once per solar cycle and makes one loop a year; the more sunspots that month, the wider the loop.
- Phone: Not recommended for mobile (4 labels are cut off at the drawing's edge) · Video formats: 16:9 (best 16:9)

## Use it when
- a series repeats in cycles and the shape of each cycle matters
- you want a memorable, decorative view with real data in it
- comparing a handful of cycles at a glance

## Avoid it when
- readers need exact values or dates
- the series has no natural period
- more than about six cycles (the flowers blur together)

## Fields (data.json)
- `cycle` (id): the solar cycle number
- `start` (date): the month the cycle began (the sunspot minimum)
- `months` (number, unit "sunspots", format decimal): the monthly mean total sunspot number for each month of the cycle

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap along a flower to read a month
- Overlay stacks the six flowers on one centre
- Play draws the cycles one by one
- Motion: The pens trace all six flowers at once, month by month, like a spirograph turning.
- Sound: Play plays each cycle's sunspot numbers as a short rising and falling melody; a pop on hover. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "spirograph",
  "title": "The Sun's current cycle has already outshone the last one, the weakest of six since 1964",
  "subtitle": "Monthly mean total sunspot number, solar cycles 20 to 25 (October 1964 to today); one petal per year of the cycle",
  "data": "/charts/spirograph.data.json"
}
```

## Source
Monthly mean total sunspot number (SN v2.0), WDC-SILSO, Royal Observatory of Belgium, Brussels (CC BY-NC 4.0), retrieved 2026-12-01: https://www.sidc.be/SILSO/datafiles

Note: Cycle start months are SILSO's smoothed minima; cycle 25 is still running, so its flower is not closed yet.

Inspired by: [Spirograph (the drawing toy)](https://en.wikipedia.org/wiki/Spirograph), Denys Fisher (linked, not copied).

Live: /charts/spirograph · Manifest: /charts/spirograph.json · Tags: spirograph, cycles, data art, petals, sun, sunspots, space, generative
