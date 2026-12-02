# Route lines

> Use route lines to draw paths across a map in the order they happened, when the journey itself is the data.

- Data type: Values by place (`maps`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add route-lines`, or registry item `/api/r/route-lines.json`
- Example: **Three storms of 2025's Atlantic hurricane season reached category 5** (Tracks of all 13 named storms, 2025 Atlantic season, every six hours; thicker lines for stronger storms)
- How to read it: Each line is one storm's path; the thickest lines reached category 5, and the ringed dots mark where each of those peaked.
- Phone: Not recommended for mobile (1 label is cut off at the drawing's edge) · Video formats: 16:9 (best 16:9)

## Use it when
- paths or journeys with an order
- where things went matters as much as how far
- up to about 30 paths

## Avoid it when
- hundreds of overlapping tracks (use a density map)
- only start and end matter (use a flow map)
- timing matters more than place (use a timeline)

## Fields (data.json)
- `id` (id): HURDAT2 storm code
- `name` (category): storm name
- `pts` (number, unit "° and knots", format decimal): track points: [longitude, latitude, wind in knots, yyyymmdd]

## Interactions, motion, sound
- hover or tap a track to read the storm, its peak and its dates
- Play draws the storms one at a time in the order they formed
- Motion: The season replays: each storm is drawn on in the order it formed, then the category 5 peaks appear.
- Sound: A whoosh as the season draws; a chime for each category 5 storm while playing. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "route-lines",
  "title": "Three storms of 2025's Atlantic hurricane season reached category 5",
  "subtitle": "Tracks of all 13 named storms, 2025 Atlantic season, every six hours; thicker lines for stronger storms",
  "data": "/charts/route-lines.data.json"
}
```

## Source
Atlantic hurricane database (HURDAT2), 1851–2025, NOAA National Hurricane Center (Public domain (US federal government work)), retrieved 2026-12-01: https://www.nhc.noaa.gov/data/hurdat/hurdat2-1851-2025-092326.txt

Note: Category 5 is a peak sustained wind of 137 knots (157 mph) or more on the Saffir–Simpson scale.

Live: /charts/route-lines · Manifest: /charts/route-lines.json · Tags: route map, paths, hurricanes, storms, weather, climate, tracks, NOAA
