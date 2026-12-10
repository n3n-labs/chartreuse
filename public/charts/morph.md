# Bars to dots

> Use a bars-to-dots morph when a total hides real units: the bar shows how many, the dots show who and when.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add morph`, or registry item `/r/morph.json` (until the npm package is out, only the registry item works)
- Example: **More than half of the 70 Nobel Prizes won by women came after 2000** (Nobel Prizes awarded to women, by category, 1903 to 2026; one dot per prize)
- How to read it: Bars count prizes per category; press Dots and each bar breaks into one dot per prize, placed at its year.
- Interactive: regroup
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- the total is small enough to show every unit (under about 300)
- each unit is a person or an event worth naming
- you want to move from how many to when or who

## Avoid it when
- units run into thousands (dots become texture)
- units are not countable things (tonnes, dollars)
- readers only need the totals

## Data it needs
A list of rows, one object per row (the example has 70): `name`, `category`, `year` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `name` (text): the laureate
- `category` (category): the prize category
- `year` (year): the year of the award

## Interactions, motion, sound
- Bars and Dots morph between the two views
- hover or tap a dot to read the laureate and year
- Play walks through the decades in dot view
- Motion: Each bar splits into its units, which glide to their years and round into dots; going back, they slide home and square off into a bar.
- Sound: A pop on hover pitched by category. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "morph",
  "title": "More than half of the 70 Nobel Prizes won by women came after 2000",
  "subtitle": "Nobel Prizes awarded to women, by category, 1903 to 2026; one dot per prize",
  "data": "/charts/morph.data.json"
}
```

## Source
Nobel Prize laureates, API v2.1, Nobel Prize Outreach (CC0 1.0), retrieved 2026-12-01: https://www.nobelprize.org/about/developer-zone-2/

Note: Marie Curie won twice (Physics 1903, Chemistry 1911), so 70 prizes went to 69 women.

Live: /charts/morph · Manifest: /charts/morph.json · Tags: morph, unit chart, transition, bars, dots, nobel prize, women, history
