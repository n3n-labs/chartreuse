# Event timeline

> Use an event timeline to place dated events on one line, so clusters, gaps and order are clear and every event keeps its label.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add event-timeline`, or registry item `/r/event-timeline.json` (until the npm package is out, only the registry item works)
- Example: **Only 17 earthquakes since 1900 reached magnitude 8.5, and Chile's in 1960 is still the strongest** (Earthquakes of magnitude 8.5 or more worldwide, 1900 to 2026)
- How to read it: Each dot is one earthquake on a line running down through time; bigger dots are stronger quakes.
- Phone: Not recommended for mobile (1 label overlap on a phone) · Video formats: none passed; closest 9:16

## Use it when
- a handful to a few dozen dated events
- clusters and quiet gaps are part of the story
- each event needs its own label

## Avoid it when
- events have durations (use time ranges)
- hundreds of events (use a histogram or a calendar)
- the values matter more than the dates

## Data it needs
A list of rows, one object per row (the example has 17): `date`, `mag`, `place`, `lat`, `lon` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `date` (date): when the event happened: a year, month, day (the day of the earthquake in the example) or an ISO date-time, UTC unless it says otherwise; the axis and the longest-gap note pick years, days or hours from the span
- `mag` (number, unit "magnitude", format decimal): the value that sizes each dot (moment magnitude in the example)
- `place` (place): the label next to each event (the USGS name for the location in the example)
- `lat` (number, unit "°", format decimal): latitude of the epicentre
- `lon` (number, unit "°", format decimal): longitude of the epicentre

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap an event to read its date, magnitude and energy
- Play walks through the quakes in order, each with a ripple
- Motion: Dots drop onto the line in order with a little bounce; the very largest send out a ripple.
- Sound: A plink pitched by magnitude with each ripple; a pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "event-timeline",
  "title": "Only 17 earthquakes since 1900 reached magnitude 8.5, and Chile's in 1960 is still the strongest",
  "subtitle": "Earthquakes of magnitude 8.5 or more worldwide, 1900 to 2026",
  "data": "/charts/event-timeline.data.json"
}
```

## Source
Earthquake Catalog (ComCat), events M8.5+ since 1900, US Geological Survey Earthquake Hazards Program (Public domain (US government data)), retrieved 2026-12-01: https://earthquake.usgs.gov/fdsnws/event/1/

Note: Magnitudes before the 1970s are later estimates; each step of one magnitude releases about 32 times the energy.

Live: /charts/event-timeline · Manifest: /charts/event-timeline.json · Tags: timeline, events, dates, history, earthquakes, science
