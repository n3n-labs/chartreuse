# One bar in colour

> Use one bar in colour when the title is about a single item: grey out the rest so the eye goes straight to it.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse add highlight-bar`, or registry item `/r/highlight-bar.json` (until the npm package is out, only the registry item works)
- Example: **India eats less meat per person than any other G20 country** (Meat available for consumption, kilograms per person per year, G20 countries, 2024)
- How to read it: Each bar is a country; only India is in colour, and the note says what its 8 kilograms a year means.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- the message is about one item among many
- a slide or a post where the point must land in a second
- the rest are context, not competitors

## Avoid it when
- several items matter equally (colour them by group)
- the reader will want to compare the grey bars closely (use sorted bars)
- the highlighted item is not visibly different

## Data it needs
A list of rows, one object per row (the example has 19): `country`, `kg` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `country` (place): a G20 country
- `kg` (number, unit "kg", format decimal): meat available for consumption, kg per person per year

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a bar to read it against India
- Motion: The grey bars rise together; a beat later India's rises and takes its colour, then the arrow draws on.
- Sound: A pop pitched by rank on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "highlight-bar",
  "title": "India eats less meat per person than any other G20 country",
  "subtitle": "Meat available for consumption, kilograms per person per year, G20 countries, 2024",
  "data": "/charts/highlight-bar.data.json"
}
```

## Source
Meat supply per person (FAO Food Balances), Our World in Data (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/meat-supply-per-person

Note: This is meat available to eat (supply), not what people actually ate; waste in shops and homes is not subtracted.

Live: /charts/highlight-bar · Manifest: /charts/highlight-bar.json · Tags: highlight, one bar, annotation, bar chart, food, meat, diet
