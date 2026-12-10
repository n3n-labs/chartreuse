# Reveal wipe

> Use a reveal wipe to hold back one answer behind a curtain, so readers pause and guess before the real value appears.

- Data type: Shares of a total (`parts`)
- Free (MIT): install with `npx chartreuse add reveal-wipe`, or registry item `/r/reveal-wipe.json` (until the npm package is out, only the registry item works)
- Example: **Only 9% of the world's plastic waste is recycled** (What happened to the world's plastic waste in 2019, % of 353 million tonnes)
- How to read it: Drag the curtain to the right, or press Reveal, to uncover how the world's plastic waste ends up.
- Interactive: drag
- Phone: Not recommended for mobile (On a phone the chart isn't the main thing on screen (checked by eye)) · Video formats: none passed; closest 9:16

## Use it when
- the answer is a single surprising share or number
- you present live and want a beat of suspense
- a social clip needs a reveal moment

## Avoid it when
- readers need the answer at a glance (reports, dashboards)
- nothing about the value is surprising
- the chart will be printed

## Data it needs
One object (not a list of rows) with keys `year`, `fates`; its fields: `year`, `fates[].fate`, `fates[].tonnes` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `year` (year): the year of the estimate
- `fates[].fate` (category): what happened to the waste
- `fates[].tonnes` (number, unit "tonnes", format count): tonnes of plastic waste

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- drag the curtain handle to wipe
- Reveal wipes it for you; Close pulls it back
- hover or tap a part of the bar to read its tonnes
- Motion: A striped curtain slides off the bar from left to right; each share counts up as it is uncovered.
- Sound: No sound of its own: quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "reveal-wipe",
  "title": "Only 9% of the world's plastic waste is recycled",
  "subtitle": "What happened to the world's plastic waste in 2019, % of 353 million tonnes",
  "data": "/charts/reveal-wipe.data.json"
}
```

## Source
Global plastic waste by fate, Our World in Data (OECD Global Plastics Outlook) (CC BY 4.0), retrieved 2026-12-01: https://ourworldindata.org/grapher/plastic-fate

Note: Mismanaged waste includes plastic that is littered, dumped or burned in the open.

Live: /charts/reveal-wipe · Manifest: /charts/reveal-wipe.json · Tags: reveal, wipe, curtain, suspense, share, plastic, recycling, waste
