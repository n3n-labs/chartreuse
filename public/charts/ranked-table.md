# Ranked table

> Use a ranked table when readers need exact values and several attributes per item, with inline bars and rank badges to keep the order visible.

- Data type: Values per item (`compare`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add ranked-table`, or registry item `/api/r/ranked-table.json`
- Example: **Kamchatka's magnitude 8.8 released more energy than 2025's other big earthquakes put together** (Every earthquake of magnitude 7 or more in 2025, ranked by magnitude; bars show energy as a share of the largest)
- How to read it: Each row is one earthquake, strongest first; the bar is its energy compared with the 8.8, and the toggle switches the bars to magnitude.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- readers need exact values and two or three attributes per item
- the ranking matters and the list is up to about 25 rows
- a scale is hard to feel (logarithmic magnitudes, money) and an inline bar helps

## Avoid it when
- the pattern matters more than the values (use a chart)
- more than about 25 rows without search or paging
- only one attribute per item (use sorted bars)

## Fields (data.json)
- `place` (place): USGS place name of the epicentre
- `mag` (number, unit "magnitude", format decimal): moment magnitude
- `depth` (number, unit "km", format count): depth of the hypocentre, km
- `date` (date): date (UTC)
- `tsunami` (number, unit "flag (0 or 1)", format count): USGS tsunami flag (1 when the event is large and in an oceanic region; not a confirmed tsunami)
- `url` (text): the USGS event page

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a row to read its energy against #1
- the Bars chips switch between energy and magnitude
- Play steps down the table
- Motion: Rows deal in from the right like cards, then the bars fill; switching the bar mode rescales them smoothly.
- Sound: A chime on toggle; a pop pitched by rank on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "ranked-table",
  "title": "Kamchatka's magnitude 8.8 released more energy than 2025's other big earthquakes put together",
  "subtitle": "Every earthquake of magnitude 7 or more in 2025, ranked by magnitude; bars show energy as a share of the largest",
  "data": "/charts/ranked-table.data.json"
}
```

## Source
ANSS Comprehensive Earthquake Catalog (ComCat), event query: 2025, magnitude 7+, US Geological Survey Earthquake Hazards Program (Public domain (US government work)), retrieved 2026-12-01: https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=2025-01-01&endtime=2026-01-01&minmagnitude=7

Note: Energy uses the standard rule that each whole step of magnitude is about 32 times the energy (10^1.5).

Live: /charts/ranked-table · Manifest: /charts/ranked-table.json · Tags: ranked table, table, leaderboard, inline bars, earthquakes, science, logarithmic
