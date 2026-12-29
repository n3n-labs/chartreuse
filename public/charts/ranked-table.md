# Ranked table

> Use a ranked table when readers need exact values and several attributes per item, with inline bars and rank badges to keep the order visible.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse@0.1.6 add ranked-table`, or registry item `/r/ranked-table.json`
- Example: **Kamchatka's magnitude 8.8 released more energy than 2025's other big earthquakes put together** (Every earthquake of magnitude 7 or more in 2025, ranked by magnitude; bars show energy as a share of the largest)
- How to read it: Bars compare energy with the 8.8 quake by default; switch to magnitude or the leaderboard for raw scores, coloured by region.
- Labels: Mobile, Interactive, Motion, Classic
- Interactive: regroup
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- a result joins a leaderboard (set view=leaderboard or supply {entries: [{name, score, group, first, second}, {name, status}]} for pending rows). Set featured to the incoming name, badge to its short label, and labelHead, valueHead, firstHead and secondHead to column titles
- readers need exact values and two or three attributes per item (a label, the ranked value, and up to three columns named in the hint columns: [{ field, head }])
- the ranking matters and the list is up to about 25 rows
- a scale is hard to feel (logarithmic magnitudes, money) and an inline bar helps

## Avoid it when
- the pattern matters more than the values (use a chart)
- more than about 25 rows without search or paging
- only one attribute per item (use sorted bars)

## Data it needs
A list of rows, one object per row (the example has 16): `place`, `mag` required; `depth`, `date`, `region`, `tsunami`, `url` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `place` (place): each row's label (the USGS place name of the epicentre; tidied by the hints trim and short)
- `mag` (number, unit "magnitude", format decimal): the value rows are ranked by (moment magnitude; with the unit magnitude the bars can show energy)
- `depth` (number, unit "km", format count): optional column: depth of the hypocentre, km
- `date` (date): optional column: date (UTC); also breaks ties, earliest first
- `region` (category): optional: the region the epicentre lies in; colours the leaderboard rows (hints.group), with a small key
- `tsunami` (number, unit "flag (0 or 1)", format count): optional: USGS tsunami flag (1 when the event is large and in an oceanic region; not a confirmed tsunami); not drawn
- `entries[].score` (number, unit "points", format decimal): Leaderboard score. Set --unit score=% for percentages.
- `url` (text): optional: the USGS event page; not drawn

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- Leaderboard shows a result joining the ranking. Press again to return to the table.
- hover or tap a row to read its energy against #1
- the Bars chips switch between energy and magnitude
- Motion: Rows deal in from the right like cards, then the bars fill; switching the bar mode rescales them smoothly. In leaderboard view the rows move apart and the incoming score counts up.
- Sound: In leaderboard view, paper rustles as rows shift, two taps follow the rising score and a glass click marks its landing. Hover plays a pop pitched by rank; mute it from its card. (sound is off until the viewer turns it on)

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
