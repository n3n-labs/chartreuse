# Scrollytelling scene

> Use a scrollytelling scene when one chart should change step by step as the reader scrolls through short captions.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add scrolly-scene`, or registry item `/r/scrolly-scene.json` (until the npm package is out, only the registry item works)
- Example: **More objects went into space in 2025 than in the first 36 years of spaceflight combined** (Objects launched into space each year (satellites, probes, crewed spacecraft, landers), 1957 to 2025)
- How to read it: Scroll the captions under the chart; each one lights a stretch of years and the scale stretches when it has to.
- Interactive: scroll
- Phone: Not recommended for mobile (12 labels are cut off at the drawing's edge) · Video formats: 16:9 (best 16:9)

## Use it when
- a story has four to eight beats that build on one chart
- the scale or framing must change mid-story
- readers read on phones and scroll anyway

## Avoid it when
- readers need to compare beats side by side (use small multiples)
- the story fits one annotation
- the page is printed or exported as a still

## Data it needs
A list of rows, one object per row (the example has 69): `year`, `objects` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year
- `objects` (number, unit "objects", format count): objects launched into Earth orbit or beyond that year

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- scroll the caption box, or use the arrows and dots under it, to move through the scenes
- hover or tap a bar to read its year
- Motion: Bars light up for each scene's years, and the vertical scale rescales smoothly when the numbers outgrow it.
- Sound: A whoosh when the scale changes; a pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "scrolly-scene",
  "title": "More objects went into space in 2025 than in the first 36 years of spaceflight combined",
  "subtitle": "Objects launched into space each year (satellites, probes, crewed spacecraft, landers), 1957 to 2025",
  "data": "/charts/scrolly-scene.data.json"
}
```

## Source
Annual number of objects launched into outer space, Our World in Data (United Nations Office for Outer Space Affairs) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/yearly-number-of-objects-launched-into-outer-space

Note: Counts come from the UN register of launched objects; registrations can lag, so the latest year may still rise.

Inspired by: [How to scroll](https://bost.ocks.org/mike/scroll/), Mike Bostock (linked, not copied).

Live: /charts/scrolly-scene · Manifest: /charts/scrolly-scene.json · Tags: scrollytelling, scroll, scenes, narrative, space, satellites, launches
