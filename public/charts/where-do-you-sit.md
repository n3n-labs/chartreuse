# Where do you sit?

> Use a where-do-you-sit chart to let readers place themselves among real values with a slider, so a distribution becomes personal.

- Data type: Many values of one measure (`spread`)
- Free (MIT): install with `npx chartreuse add where-do-you-sit`, or registry item `/r/where-do-you-sit.json` (until the npm package is out, only the registry item works)
- Example: **Tonga has almost fifty times more meat per person than DR Congo** (Meat supplied for food per person per year, kg, 181 countries, 2024)
- How to read it: Each dot is a country; move the slider to your weekly meat and your dot lands among them.
- Interactive: slider
- Phone: Not recommended for mobile (On a phone marks are too small to see or tap (checked by eye)) · Video formats: 16:9 (best 16:9)

## Use it when
- readers can estimate their own value in the same unit
- the spread is wide and surprising
- you want a distribution to feel personal

## Avoid it when
- readers cannot know their own value
- the measure is sensitive (income, health) and placing people could shame them
- fewer than about 20 values

## Data it needs
One object (not a list of rows) with keys `year`, `countries`; its fields: `year`, `countries[].country`, `countries[].kg` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year of the supply figures
- `countries[].country` (place): the country
- `countries[].kg` (number, unit "kg", format decimal): meat supplied for food per person per year, kg

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- drag the slider to set your grams of meat a week
- hover or tap a dot to read a country
- Motion: Countries drop into the swarm from the left; your dot glides to its place as you slide.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "where-do-you-sit",
  "title": "Tonga has almost fifty times more meat per person than DR Congo",
  "subtitle": "Meat supplied for food per person per year, kg, 181 countries, 2024",
  "data": "/charts/where-do-you-sit.data.json"
}
```

## Source
Meat supply per person, Our World in Data (FAO Food Balances) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/meat-supply-per-person

Note: Supply is meat available for food at retail, including what is wasted at home, so it is higher than what people eat.

Live: /charts/where-do-you-sit · Manifest: /charts/where-do-you-sit.json · Tags: you are here, personal, slider, distribution, beeswarm, food, meat
