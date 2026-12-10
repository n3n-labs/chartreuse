# Sea depths

> Use sea depths to show how far each item sits below a target: the target is the water's surface, and each item hangs at its gap below it.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse add sea-depths`, or registry item `/r/sea-depths.json` (until the npm package is out, only the registry item works)
- Example: **Only Rwanda and Mexico have surfaced at gender parity in parliament; Nigeria is 46 points down** (Share of members of parliament who are women, 14 countries, 2025, %; the surface is parity (50%))
- How to read it: The surface is 50% women; each diver hangs as many points below it as that parliament falls short, and boats sit above it.
- Phone: Not recommended for mobile (13 labels overlap on a phone) · Video formats: none passed; closest 9:16

## Use it when
- every item is measured against one shared target
- the shortfall, not the value, is the story
- a few items beat the target and should stand out

## Avoid it when
- there is no meaningful target
- most items are above the target (flip it, or use a bullet chart)
- more than about 20 items

## Data it needs
A list of rows, one object per row (the example has 14): `country`, `year`, `women` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `country` (category): the country
- `year` (year): the year of the estimate
- `women` (number, unit "%", format percent): share of members of parliament (lower or single house) who are women, %

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a diver or boat to read the share and the gap to parity
- Motion: The divers sink from the surface to their depths one after another; the surface rolls gently.
- Sound: A soft pop on hover, pitched by rank. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "sea-depths",
  "title": "Only Rwanda and Mexico have surfaced at gender parity in parliament; Nigeria is 46 points down",
  "subtitle": "Share of members of parliament who are women, 14 countries, 2025, %; the surface is parity (50%)",
  "data": "/charts/sea-depths.data.json"
}
```

## Source
Share of women in parliament, Our World in Data (V-Dem) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/share-of-women-in-parliament

Note: V-Dem's best estimate for the lower or single chamber. The 14 countries are a spread of large and notable democracies and are not a ranking.

Live: /charts/sea-depths · Manifest: /charts/sea-depths.json · Tags: depth, target, gap, shortfall, below target, parity, politics, gender, playful
