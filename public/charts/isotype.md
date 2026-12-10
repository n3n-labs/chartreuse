# Isotype rows

> Use isotype rows to make counts countable: each pictogram stands for a fixed amount, repeated in rows, never stretched.

- Data type: Shares of a total (`parts`)
- Free (MIT): install with `npx chartreuse add isotype`, or registry item `/r/isotype.json` (until the npm package is out, only the registry item works)
- Example: **Women have won 2% of physics Nobel Prizes and 19% of peace prizes** (Nobel Prizes awarded to people, by category and gender, 1901 to 2026; each figure is ten prizes)
- How to read it: Each row is one prize; every figure is ten prizes, coloured for women, and a cut figure is the remainder.
- Phone: Not recommended for mobile (On a phone marks are too small to see or tap (checked by eye)) · Video formats: 16:9, 9:16 (best 9:16)

## Use it when
- counts of people or things readers can picture
- a few rows (2 to 8) compared by length
- a share within each row matters (colour some figures)

## Avoid it when
- the amounts are huge or tiny (figures stop being countable)
- precise comparison of close values
- the thing counted has no natural pictogram

## Data it needs
One object (not a list of rows) with keys `through`, `categories`; its fields: `category`, `women`, `men` required; `through` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `category` (category): the row (a Nobel Prize in the example), 2 to 8 rows
- `women` (number, unit "prizes", format count): the coloured part of the row's count (prizes to women in the example); its name is hints.sides[0]
- `men` (number, unit "prizes", format count): the rest of the row's count (prizes to men in the example); its name is hints.sides[1]
- `through` (year): the last year counted, shown in the tooltip (optional)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a figure or a row to read the counts and share
- Motion: Figures stamp in along each row, women first, like type set by hand.
- Sound: A pop on hover. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "isotype",
  "title": "Women have won 2% of physics Nobel Prizes and 19% of peace prizes",
  "subtitle": "Nobel Prizes awarded to people, by category and gender, 1901 to 2026; each figure is ten prizes",
  "data": "/charts/isotype.data.json"
}
```

## Source
Nobel Prize laureates (API v2.1), Nobel Prize Outreach (CC0 1.0), retrieved 2026-12-01: https://www.nobelprize.org/about/developer-zone-2/

Note: Counts prizes, not people: Marie Curie counts twice. Organisations that won the peace prize are left out.

Inspired by: [Isotype (International System of Typographic Picture Education)](https://en.wikipedia.org/wiki/Isotype_(picture_language)), Otto and Marie Neurath, Gerd Arntz (linked, not copied).

Live: /charts/isotype · Manifest: /charts/isotype.json · Tags: isotype, pictogram, neurath, icons, nobel, science, gender, history, count
