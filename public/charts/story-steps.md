# Story steps

> Use story steps to walk a reader through one chart in numbered stops, lighting one part of it at a time.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add story-steps`, or registry item `/r/story-steps.json` (until the npm package is out, only the registry item works)
- Example: **Chips doubled their transistors about every two years for half a century** (Transistors on the largest microprocessor of each year, log scale, 1971 to 2021)
- How to read it: Each numbered stop lights one stretch of the line; the scale is logarithmic, so every gridline is ten times the one below.
- Phone: Not recommended for mobile (1 label is cut off at the drawing's edge) · Video formats: 16:9 (best 16:9)

## Use it when
- one chart carries a story with three to six beats
- you present the chart live or in a video and want each beat to land
- readers need help knowing where to look

## Avoid it when
- the chart has one message (use a callout)
- readers want to explore freely rather than follow you
- the steps would each need a different chart (use scrollytelling)

## Data it needs
A list of rows, one object per row (the example has 39): `year`, `transistors` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year the chip came out
- `transistors` (number, unit "transistors", format compact): transistors on the largest chip of that year

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- press a numbered stop or use Play to move through the steps
- hover or tap a point to read its year and count
- Motion: The line draws on from 1971; each step slides its highlight along the line and the rest fades back.
- Sound: No sound of its own: quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "story-steps",
  "title": "Chips doubled their transistors about every two years for half a century",
  "subtitle": "Transistors on the largest microprocessor of each year, log scale, 1971 to 2021",
  "data": "/charts/story-steps.data.json"
}
```

## Source
Transistors per microprocessor, Our World in Data (Karlsson; Wikipedia list of transistor counts) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/transistors-per-microprocessor

Note: The doubling time is fitted to the yearly maxima in the data; years with no new record chip repeat the previous value.

Live: /charts/story-steps · Manifest: /charts/story-steps.json · Tags: steps, guided, story, annotation, moore's law, technology, log scale
