# Proportional circles

> Use proportional circles to compare sizes as nested discs standing on one point, so each smaller value sits inside the larger.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse add proportional-circles`, or registry item `/r/proportional-circles.json` (until the npm package is out, only the registry item works)
- Example: **Jupiter is eleven times as wide as Earth** (Equatorial diameter of the planets, the Moon and Pluto, km; discs drawn to scale)
- How to read it: Each disc is a world at true relative size, all standing on the same ground point; the labels list them from largest down.
- Phone: Not recommended for mobile (On a phone marks are too small to see or tap (checked by eye)) · Video formats: 16:9 (best 16:9)

## Use it when
- sizes spanning one or two orders of magnitude
- a 'how many fit inside' comparison
- 3 to 12 items

## Avoid it when
- values span many orders of magnitude (use log bars)
- readers must compare close values (use bars)
- negative values

## Data it needs
A list of rows, one object per row (the example has 10): `body`, `km`, `mass` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `body` (category): planet, moon or dwarf planet
- `km` (number, unit "km", format count): equatorial diameter, km
- `mass` (number, unit "× 10²⁴ kg", format decimal): mass, 10^24 kg

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a disc or a label to read the diameter and size against Earth
- Motion: Worlds inflate one by one from the shared ground point, smallest first.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "proportional-circles",
  "title": "Jupiter is eleven times as wide as Earth",
  "subtitle": "Equatorial diameter of the planets, the Moon and Pluto, km; discs drawn to scale",
  "data": "/charts/proportional-circles.data.json"
}
```

## Source
Planetary Fact Sheet - Metric, NASA Goddard Space Flight Center, NSSDCA (Public domain (US federal government work)), retrieved 2026-12-01: https://nssdc.gsfc.nasa.gov/planetary/factsheet/

Live: /charts/proportional-circles · Manifest: /charts/proportional-circles.json · Tags: proportional circles, nested circles, planets, space, solar system, size, scale
