# Archipelago

> Use an archipelago to make sizes feel like places: each item is an island whose land area is its value.

- Data type: Values per item (`compare`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add archipelago`, or registry item `/api/r/archipelago.json`
- Example: **The twelve most populous countries, drawn as islands** (Population, 2023; island area is proportional to people)
- How to read it: Each island's area is one country's population; India and China are the two continents.
- Phone: Works on mobile (Reads on a 390px phone as drawn) · Video formats: 16:9 (best 16:9)

## Use it when
- a playful, memorable view of 5 to 20 sizes
- the gap between the biggest and the rest is the story
- an explainer video needs a world to fly through

## Avoid it when
- readers must compare close values exactly (use sorted bars)
- the items have no sense of size
- more than about 20 items

## Fields (data.json)
- `country` (category): the island's name
- `population` (number, unit "people", format count): people; sets the island's area

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap an island to read its population
- Play sails from the biggest island to the smallest
- Motion: Islands rise out of the sea one by one, biggest first; the coast breathes slowly.
- Sound: A wave on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "archipelago",
  "title": "The twelve most populous countries, drawn as islands",
  "subtitle": "Population, 2023; island area is proportional to people",
  "data": "/charts/archipelago.data.json"
}
```

## Source
Population, Our World in Data (UN World Population Prospects) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/population

Note: The coastlines are drawn from noise; only the areas carry data.

Inspired by: [Fantasy cartography in data visualisation](https://xeno.graphics/), various (linked, not copied).

Live: /charts/archipelago · Manifest: /charts/archipelago.json · Tags: fantasy map, fantasy cartography, imagined, islands, size, playful, population
