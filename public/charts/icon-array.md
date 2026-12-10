# Icon array

> Use an icon array to turn a percentage into people: 100 figures with the share filled, read as 'so many in 100'.

- Data type: Shares of a total (`parts`)
- Free (MIT): install with `npx chartreuse add icon-array`, or registry item `/r/icon-array.json` (until the npm package is out, only the registry item works)
- Example: **Seven in 100 Nobel Prizes have gone to women; in the 2020s it is one in five** (Nobel Prizes awarded to people that went to women, per 100 prizes, 1901 to 2026)
- How to read it: Each figure is one prize in 100; filled figures went to women. Pick a decade to refill the block for that decade.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- one share that readers should feel as people (risks, odds, rates)
- audiences who find percentages abstract
- a share that changes over time or between groups

## Avoid it when
- shares below about 1 in 100 (use 1 in 1,000)
- several parts (use a waffle)
- precise comparison of close shares

## Data it needs
One object (not a list of rows) with keys `through`, `all`, `decades`; its fields: `decade`, `women`, `prizes` required; `all`, `through` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `decade` (year): the period's first year, evenly spaced (decades in the example, named 1900s…; other periods by their value)
- `women` (number, unit "prizes", format count): the part's count that period (prizes to women in the example); its name is hints.part
- `prizes` (number, unit "prizes", format count): the whole count that period (all prizes to people in the example)
- `all` (number, unit "prizes", format count): the same two counts over every period (optional: else the periods are summed)
- `through` (year): the last year counted (optional: else the last period)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a figure to read the share
- tap a decade's column to refill the 100 figures for it; All years returns
- Play steps through the decades
- Motion: All 100 figures appear grey, then the women's share fills in one figure at a time while the number counts up.
- Sound: A chime on All years. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "icon-array",
  "title": "Seven in 100 Nobel Prizes have gone to women; in the 2020s it is one in five",
  "subtitle": "Nobel Prizes awarded to people that went to women, per 100 prizes, 1901 to 2026",
  "data": "/charts/icon-array.data.json"
}
```

## Source
Nobel Prize laureates (API v2.1), Nobel Prize Outreach (CC0 1.0), retrieved 2026-12-01: https://www.nobelprize.org/about/developer-zone-2/

Note: Counts prizes to people (organisations left out); shares are rounded to whole figures. The 2020s run to 2026.

Live: /charts/icon-array · Manifest: /charts/icon-array.json · Tags: icon array, pictogram, out of 100, risk, nobel, gender, science, share, frequency
