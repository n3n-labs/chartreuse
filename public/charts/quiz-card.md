# Which is bigger?

> Use a which-is-bigger quiz to make readers commit to a guess between two items before showing the real values and where both sit among the rest.

- Data type: Values per item (`compare`)
- Free (MIT): install with `npx chartreuse add quiz-card`, or registry item `/r/quiz-card.json` (until the npm package is out, only the registry item works)
- Example: **A kilo of dark chocolate has a bigger footprint than a kilo of chicken** (Greenhouse gas emissions per kilogram of food, kg CO2-equivalents, global median across the supply chain)
- How to read it: Tap the food you think has the bigger footprint; both values appear, and the strip below shows where they sit among 38 foods.
- Interactive: guess
- Phone: Not recommended for mobile (8 labels overlap on a phone) · Video formats: none passed; closest 16:9

## Use it when
- readers hold confident but wrong intuitions about pairs
- you have a set of comparable items to draw pairs from
- a playful, social, repeatable format fits

## Avoid it when
- the comparison needs nuance a single number hides
- readers need the whole ranking (use sorted bars)
- the pairs would trick rather than teach

## Data it needs
A list of rows, one object per row (the example has 38): `food`, `kgCO2e` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `food` (category): the item (at least 2); the pairs asked come from hints.pairs when both items are in the data, else are picked from the data
- `kgCO2e` (number, unit "kg CO₂e", format decimal): greenhouse gases per kilogram of food, kg CO2-equivalents

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- tap a card to answer
- Next goes to the next pair
- hover or tap a dot on the strip to read any food
- Motion: The cards fill up from the bottom to their values after you choose, and the two foods light up on the strip below.
- Sound: A chime for a right answer; a low pop for a wrong one. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "quiz-card",
  "title": "A kilo of dark chocolate has a bigger footprint than a kilo of chicken",
  "subtitle": "Greenhouse gas emissions per kilogram of food, kg CO2-equivalents, global median across the supply chain",
  "data": "/charts/quiz-card.data.json"
}
```

## Source
Greenhouse gas emissions per kilogram of food product, Our World in Data (Poore and Nemecek, 2018, Science) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/ghg-per-kg-poore

Note: Values are global medians across farms; the same food can vary a lot by how and where it is produced.

Live: /charts/quiz-card · Manifest: /charts/quiz-card.json · Tags: quiz, game, guess, pairs, which is bigger, food, climate, carbon footprint
