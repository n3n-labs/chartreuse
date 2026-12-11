# River delta

> Use a river delta to show one total splitting into branches and sub-branches: each channel's width is its share of the flow.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add river-delta`, or registry item `/r/river-delta.json` (until the npm package is out, only the registry item works)
- Example: **Three quarters of the world's greenhouse gases flow down the energy channel, and electricity is its widest arm** (World greenhouse gas emissions by sector, 2023, billion tonnes of CO₂-equivalent)
- How to read it: The river starts as the world's total on the left and splits by sector; each channel's width is that sector's emissions.
- Phone: Not recommended for mobile (17 labels overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- one total that splits into 2 to 6 parts, some of which split again
- the biggest branch is the story
- a calm, natural metaphor for a flow of stuff

## Avoid it when
- flows merge as well as split (use a Sankey)
- more than about 15 end channels
- the parts are negative or do not add up

## Data it needs
One object (not a list of rows) with keys `year`, `branches`; its fields: `year`, `branches[].branch`, `branches[].sector`, `branches[].tonnes` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year of the emissions
- `branches[].branch` (category): the first fork: Energy, Farming, Industry, Waste or Land
- `branches[].sector` (category): the channel at the river's mouth
- `branches[].tonnes` (number, unit "tonnes", format count): emissions, tonnes of CO₂-equivalent; sets the channel's width

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a channel to read its emissions and share
- Motion: The water arrives from upstream and fills the delta left to right; afterwards a faint current keeps drifting downstream.
- Sound: Paper unrolls as it draws left to right. A whoosh when the water reaches the sea; a soft pop on hover. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "river-delta",
  "title": "Three quarters of the world's greenhouse gases flow down the energy channel, and electricity is its widest arm",
  "subtitle": "World greenhouse gas emissions by sector, 2023, billion tonnes of CO₂-equivalent",
  "data": "/charts/river-delta.data.json"
}
```

## Source
Greenhouse gas emissions by sector, Our World in Data (Climate Watch) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/ghg-emissions-by-sector

Note: Energy covers every channel from fuel burning and fuel leaks; Climate Watch counts aviation and shipping separately from transport. Land use is net, after forests' uptake.

Live: /charts/river-delta · Manifest: /charts/river-delta.json · Tags: river, delta, flow, split, tree, sankey, climate, emissions, greenhouse gases
