# Flow bars

> Use flow bars to show what comes in and what goes out at each stage as a pair of bars, so the net change is the gap between them.

- Data type: Movement between stages (`flow`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add flow-bars`, or registry item `/api/r/flow-bars.json`
- Example: **Deaths are projected to outnumber births worldwide from the 2080s** (People born and people who died worldwide, per decade, 1950s–2090s; UN medium projection after 2023)
- How to read it: Bars above the line are births in each decade and bars below are deaths; the dotted line is the net change, which crosses zero in the 2080s.
- Phone: Not recommended for mobile (2 labels overlap on a phone) · Video formats: 16:9 (best 16:9)

## Use it when
- each stage has an inflow and an outflow
- the balance between in and out is the story
- there are 4 to 20 stages

## Avoid it when
- there is no natural in and out (use grouped bars)
- you need to show where the flow goes next (use a Sankey)
- the stages are not in an order

## Fields (data.json)
- `decades[].decade` (year): the first year of the decade
- `decades[].births` (number, unit "people", format count): people born in the decade (in)
- `decades[].deaths` (number, unit "people", format count): people who died in the decade (out)
- `decades[].projectedYears` (number, unit "years", format count): how many of the decade's years are projections
- `lastEstimate` (year): the last year of estimates

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a decade to read births, deaths and the net change
- Play steps through the decades and plays births and deaths as two notes
- Motion: Births grow up from the line and deaths grow down, decade by decade; then the net line appears.
- Sound: A whoosh as the bars grow; a pop on hover; two notes per decade while playing, births then deaths. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "flow-bars",
  "title": "Deaths are projected to outnumber births worldwide from the 2080s",
  "subtitle": "People born and people who died worldwide, per decade, 1950s–2090s; UN medium projection after 2023",
  "data": "/charts/flow-bars.data.json"
}
```

## Source
Births and deaths, projected to 2100, Our World in Data, from UN World Population Prospects (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/births-and-deaths-projected-to-2100

Note: Decade totals are sums of the yearly figures. The 2020s mix estimates (to 2023) and projections; later decades are the UN medium projection, which is uncertain.

Live: /charts/flow-bars · Manifest: /charts/flow-bars.json · Tags: in and out, inflow, outflow, population, births, deaths, demography, projection
