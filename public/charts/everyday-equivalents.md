# Everyday equivalents

> Use everyday equivalents to restate one abstract number as familiar things, so a reader can feel how much it is.

- Data type: One very big or small number (`scale`)
- Free (MIT): install with `npx chartreuse add everyday-equivalents`, or registry item `/r/everyday-equivalents.json` (until the npm package is out, only the registry item works)
- Example: **One tonne of CO₂ is about 80,000 phone charges, or 2,500 miles in an average petrol car** (Everyday activities that each add up to the same amount of carbon dioxide (US averages))
- How to read it: Each row restates the same amount of CO₂ as a count of one everyday thing; switch the amount with the buttons.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- one number in a unit people cannot picture (tonnes, joules, litres)
- trusted conversion factors exist for familiar things
- a reader needs several ways in to the same quantity

## Avoid it when
- the factors are not from one trusted source
- you compare different quantities (use bars)
- the equivalents would mislead (say so when they are averages for one country)

## Data it needs
A list of rows, one object per row (the example has 7): `thing`, `unit`, `tonnesEach`, `perTonne` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `thing` (category): the everyday activity
- `unit` (category): what is counted (plural); charges, miles, pounds, gallons, trees, barrels and home-years have their own pictogram, any other unit a plain counter (or map it with hints.icons)
- `tonnesEach` (number, unit "tonnes CO₂", format decimal): tonnes of CO₂ (or CO₂-equivalent) per unit, from the EPA
- `perTonne` (number, unit "per tonne", format decimal): units per tonne of CO₂ (1 ÷ tonnesEach)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- choose 1 kilogram, 1 tonne or 1,000 tonnes
- hover or tap a row to read the EPA factor behind it
- Motion: Rows slide in one by one and every number counts up from zero; switching the amount counts them again.
- Sound: A chime when you switch the amount; a soft pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "everyday-equivalents",
  "title": "One tonne of CO₂ is about 80,000 phone charges, or 2,500 miles in an average petrol car",
  "subtitle": "Everyday activities that each add up to the same amount of carbon dioxide (US averages)",
  "data": "/charts/everyday-equivalents.data.json"
}
```

## Source
Greenhouse Gas Equivalencies Calculator: calculations and references, US Environmental Protection Agency (US Government work, public domain), retrieved 2026-12-01: https://www.epa.gov/energy/greenhouse-gases-equivalencies-calculator-calculations-and-references

Note: Factors are US averages for 2022 (the US electricity mix for phone charging, the average US car and home). The tree row is the CO₂ one urban tree seedling takes up in a year, averaged over its first ten years.

Live: /charts/everyday-equivalents · Manifest: /charts/everyday-equivalents.json · Tags: equivalents, restating numbers, isotype, co2, carbon, climate, energy, explainer
