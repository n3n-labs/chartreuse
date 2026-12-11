# Physics drop

> Use a physics drop to count things into groups: one ball per item falls into its group's bin, so the piles are the totals and every ball can be read.

- Data type: Shares of a total (`parts`)
- Free (MIT): install with `npx chartreuse add physics-drop`, or registry item `/r/physics-drop.json` (until the npm package is out, only the registry item works)
- Example: **Only 70 of 1,036 Nobel laureates have been women** (Nobel Prize laureates by prize, 1901–2026; one ball per award to a person or organisation)
- How to read it: Each ball is one laureate, dropped in award order into its prize's bin; the blue balls are women.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- counting individual items into 2 to 8 groups
- each item is worth reading on its own (a name, a date)
- the size of the piles and one highlighted kind tell the story

## Avoid it when
- more than about 1,500 items (aggregate first)
- you need exact comparisons of close totals (use bars)
- the items have no natural groups
- more than 8 groups (from the 8th on they share one Other bin)

## Data it needs
One object (not a list of rows) with keys `categories`, `laureates`; its fields: `categories`, `laureates[0]`, `laureates[1]`, `laureates[2]`, `laureates[3]` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `categories` (category): the groups, one bin each in this order (2 to 8; the example: the six Nobel Prize categories)
- `laureates[0]` (text): the item's name (the example: a laureate)
- `laureates[1]` (year): its year; balls drop and Play steps in year order
- `laureates[2]` (id): index into categories
- `laureates[3]` (category): its colour group code; names and colours from hints.groups (the example: w woman, m man, o organisation, men in the resting colour); without the hint the codes are the legend

## Interactions, motion, sound
- hover or tap a ball to read the laureate, prize and year
- hover a bin's label for its totals
- Play fills the bins decade by decade
- Drop again replays the simulation
- Motion: A Matter.js simulation drops the balls in award order, so the year counter runs from 1901 as the piles grow; the balls bounce a few times, settle and the engine stops.
- Sound: A soft plink now and then as balls fall, a chime when the piles settle, a pop on hover pitched by prize. Quiet while it starts; mute it from its card. (sound is off until the viewer turns it on)
- Physics settings: gravity, restitution, friction, drag, size, seed (the Studio's Physics section, a look's `physics`, or `render --physics key=value`; docs/look-format.md)

## Example spec
```json
{
  "chart": "physics-drop",
  "title": "Only 70 of 1,036 Nobel laureates have been women",
  "subtitle": "Nobel Prize laureates by prize, 1901–2026; one ball per award to a person or organisation",
  "data": "/charts/physics-drop.data.json"
}
```

## Source
Nobel Prize API v2.1: nobelPrizes and laureates, Nobel Prize Outreach (CC0 1.0), retrieved 2026-12-01: https://api.nobelprize.org/2.1/nobelPrizes

Note: A laureate who won twice (Marie Curie, Linus Pauling, John Bardeen, Frederick Sanger, the Red Cross, UNHCR) is one ball per award. Economics is the Sveriges Riksbank Prize, awarded since 1969.

Live: /charts/physics-drop · Manifest: /charts/physics-drop.json · Tags: physics, Matter.js, unit chart, counts, groups, Nobel Prize, gender, history
