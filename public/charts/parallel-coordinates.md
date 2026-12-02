# Parallel coordinates

> Use parallel coordinates to compare many measures per item at once: each item is a line crossing one vertical axis per measure, and you can brush axes to filter.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add parallel-coordinates`, or registry item `/r/parallel-coordinates.json`
- Example: **The giants top almost every axis, but Earth is the densest world** (Nine measures for the eight planets and Pluto; each axis runs from the smallest value at the bottom to the largest at the top)
- How to read it: Each line is one world crossing nine axes; lines that stay high are big on everything, and a line that dips stands out on that measure.
- Phone: Not recommended for mobile (35 labels overlap on a phone) · Video formats: none passed; closest 16:9

## Use it when
- 5 to 12 measures per item and you want profiles, not single pairs
- you want readers to filter by ranges (brushing)
- a few to a few hundred items

## Avoid it when
- readers need exact values (use a table)
- the order of the axes would change the story and you cannot justify one
- thousands of items with no brushing (lines turn to mud)

## Fields (data.json)
- `body` (category): the planet or dwarf planet
- `distance` (number): mean distance from the Sun, million km
- `diameter` (number): equatorial diameter, km
- `mass` (number): mass, 10^24 kg
- `density` (number): mean density, kg/m3
- `gravity` (number): surface gravity, m/s2
- `dayHours` (number): length of a day (sunrise to sunrise), hours
- `yearDays` (number): orbital period, Earth days
- `temp` (number): mean temperature, °C
- `moons` (number): number of known moons

## Interactions, motion, sound
- hover or tap a line or a name to read that world
- drag up or down on any axis to brush a range; brush several axes to combine filters
- Play steps out from the Sun
- Motion: Each world's line draws itself from left to right, one after another, nearest the Sun first.
- Sound: A whoosh as the lines draw; a pop on hover pitched by group; a tick when a brush ends. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "parallel-coordinates",
  "title": "The giants top almost every axis, but Earth is the densest world",
  "subtitle": "Nine measures for the eight planets and Pluto; each axis runs from the smallest value at the bottom to the largest at the top",
  "data": "/charts/parallel-coordinates.data.json"
}
```

## Source
Planetary Fact Sheet (metric), NASA Goddard Space Flight Center, NSSDCA (Public domain (US government work)), retrieved 2026-12-01: https://nssdc.gsfc.nasa.gov/planetary/factsheet/

Note: Day is the solar day; Venus's is 2,802 hours and Mercury's 4,223 hours. Moon counts change as new ones are confirmed. Pluto is a dwarf planet, kept for comparison.

Live: /charts/parallel-coordinates · Manifest: /charts/parallel-coordinates.json · Tags: parallel coordinates, multivariate, profiles, brushing, space, planets, solar system
