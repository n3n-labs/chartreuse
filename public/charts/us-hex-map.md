# US hex map

> Use a US hex map to give every state the same space, so Rhode Island counts as much as Texas, when each state is one equal unit of the story.

- Data type: Values by place (`maps`)
- Free (MIT): install with `npx chartreuse add us-hex-map`, or registry item `/r/us-hex-map.json` (until the npm package is out, only the registry item works)
- Example: **Florida gained the most people from other states since 2020; California lost the most** (Net domestic migration, April 2020 to July 2024, per 1,000 residents or in people)
- How to read it: Each hexagon is one state, placed roughly where it is; one ink marks states that gained people from the rest of the US, the other those that lost them.
- Phone: Not recommended for mobile (52 labels overlap on a phone) · Video formats: none passed; closest 16:9

## Use it when
- one value per US state where every state matters equally
- small eastern states would vanish on a real map
- a compact, label-friendly map

## Avoid it when
- real shape and size matter (use a choropleth)
- readers do not know the US well enough to find states by position
- you have counties or finer areas

## Data it needs
A list of rows, one object per row (the example has 51): `fips`, `state`, `mig`, `per1000` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `fips` (id): state FIPS code (two digits); states missing from the data show as grey no-data tiles
- `state` (place): the state or DC
- `mig` (number, unit "people", format count): net domestic migration, people, April 2020 to July 2024
- `per1000` (number, unit "per 1,000", format decimal): the same per 1,000 residents of 2020

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a hexagon to read the state's gain or loss
- switch between per 1,000 residents and number of people
- Motion: Hexagons flip up one by one, the biggest movers first.
- Sound: A pop on hover, higher for gains; a chime when the measure changes. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "us-hex-map",
  "title": "Florida gained the most people from other states since 2020; California lost the most",
  "subtitle": "Net domestic migration, April 2020 to July 2024, per 1,000 residents or in people",
  "data": "/charts/us-hex-map.data.json"
}
```

## Source
Annual estimates of the resident population for the United States, regions, states, DC and Puerto Rico (Vintage 2024, NST-EST2024-ALLDATA), US Census Bureau, Population Estimates Program (Public domain (US federal government work)), retrieved 2026-12-01: https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/state/totals/NST-EST2024-ALLDATA.csv

Note: Net domestic migration counts moves between states only; moves from abroad are not included. The hexagon layout is a design choice, not geography.

Live: /charts/us-hex-map · Manifest: /charts/us-hex-map.json · Tags: hex map, tile map, US states, migration, equal area, diverging colour, census
