# Glyph creatures

> Use glyph creatures to show several measures per item at once: each item becomes a small creature whose body parts are its values, so outliers jump out as odd-looking animals.

- Data type: Several measures per item (`relationships`)
- Free (MIT): install with `npx chartreuse add glyph-creatures`, or registry item `/r/glyph-creatures.json` (until the npm package is out, only the registry item works)
- Example: **Saturn is the furriest planet: every hair is one of its 274 moons** (The planets and Pluto as creatures: size, moons, length of day and rings)
- How to read it: Each creature is one world: its body grows with diameter (log scale), it has one hair per moon, longer legs for a longer day, and a halo if it has rings.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- 3 to 5 measures per item, for 4 to 16 items
- a memorable, friendly overview for a young audience
- spotting the odd one out matters more than exact values

## Avoid it when
- readers need to compare one measure precisely (use bars)
- many items (glyphs get hard to scan)
- the mapping of parts to measures would feel arbitrary or silly for the topic

## Data it needs
A list of rows, one object per row (the example has 9): `body`, `diameterKm`, `moons`, `dayHours`, `meanTempC`, `distanceFromSunMillionKm`, `rings` required; `group` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `body` (category): the name under each creature
- `diameterKm` (number, unit "km", format count): diameter, km (body size: the first number, or hints.roles.body)
- `moons` (number, unit "moons", format count): number of known moons (one hair each: the second number, or hints.roles.hairs)
- `dayHours` (number, unit "hours", format decimal): length of a solar day, hours (leg length: the third number, or hints.roles.legs)
- `meanTempC` (number, unit "°C", format decimal): mean temperature, °C (in the tooltip: the fourth number, or hints.roles.extra)
- `distanceFromSunMillionKm` (number, unit "million km", format decimal): mean distance from the Sun, million km
- `group` (category): optional: the group that colours a creature (else hints.groupOf by name; else one colour)
- `rings` (category): whether it has a ring system (a halo: the first yes/no field, or hints.roles.halo)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a creature to read its numbers; it wiggles
- Motion: The creatures hop in one by one from Mercury outwards and their fur fluffs up; now and then one quietly blinks.
- Sound: A pop on hover, pitched by its order from the Sun. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "glyph-creatures",
  "title": "Saturn is the furriest planet: every hair is one of its 274 moons",
  "subtitle": "The planets and Pluto as creatures: size, moons, length of day and rings",
  "data": "/charts/glyph-creatures.data.json"
}
```

## Source
Planetary Fact Sheet (metric), NASA Space Science Data Coordinated Archive (Public domain (US government work)), retrieved 2026-12-01: https://nssdc.gsfc.nasa.gov/planetary/factsheet/

Note: Body size uses a log scale so Pluto stays visible next to Jupiter; leg length also uses a log scale. Moon counts change as new moons are confirmed. The eyes and smiles carry no data.

Inspired by: [Chernoff faces and data glyphs](https://en.wikipedia.org/wiki/Glyph_(data_visualization)), Herman Chernoff (1973) and others (linked, not copied).

Live: /charts/glyph-creatures · Manifest: /charts/glyph-creatures.json · Tags: glyphs, multivariate, data art, space, planets, playful, isotype
