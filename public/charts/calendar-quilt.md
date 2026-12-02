# Calendar quilt

> Use a calendar quilt to show one value per day laid out like a calendar, so weeks, months and unusual days stand out.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add calendar-quilt`, or registry item `/r/calendar-quilt.json`
- Example: **The Hualien earthquake made 3 April 2024 the year's busiest day for strong quakes** (Earthquakes of magnitude 4.5 or more worldwide, per day (UTC), 2024)
- How to read it: Each square is one day; the darker it is, the more strong earthquakes struck worldwide.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- one value per day for months or a year
- weekdays, months or single days may stand out
- readers think in calendar dates

## Avoid it when
- you need the trend more than the days (use a line)
- fewer than a few weeks of data
- exact values matter (shade is approximate)

## Fields (data.json)
- `date` (date): the day (UTC)
- `count` (number, unit "earthquakes", format count): earthquakes of magnitude 4.5 or more that day
- `maxMag` (number, unit "magnitude", format decimal): the strongest magnitude that day
- `place` (place): where the strongest quake that day struck

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a day to read its count and strongest quake
- Play steps through the months
- Motion: Days fill in one after another through the year, like stitching, then the three busiest days are ringed.
- Sound: A pop pitched by count on hover; a chime when the busiest days are ringed; a tick per month while playing. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "calendar-quilt",
  "title": "The Hualien earthquake made 3 April 2024 the year's busiest day for strong quakes",
  "subtitle": "Earthquakes of magnitude 4.5 or more worldwide, per day (UTC), 2024",
  "data": "/charts/calendar-quilt.data.json"
}
```

## Source
Earthquake Catalog (ComCat), events M4.5+ in 2024, US Geological Survey Earthquake Hazards Program (Public domain (US government data)), retrieved 2026-12-01: https://earthquake.usgs.gov/fdsnws/event/1/

Note: Counts include aftershocks, which is why one big quake can fill a day.

Live: /charts/calendar-quilt · Manifest: /charts/calendar-quilt.json · Tags: calendar, heatmap, daily, quilt, earthquakes, science
