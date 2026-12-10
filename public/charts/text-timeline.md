# Text timeline

> Use a text timeline to place words or phrases along time, so the language of each period can be read in order.

- Data type: Words and text (`text`)
- Free (MIT): install with `npx chartreuse add text-timeline`, or registry item `/r/text-timeline.json` (until the npm package is out, only the registry item works)
- Example: **A pandemic, then AI: what three dictionaries chose as words of the year** (Words of the year from Oxford, Collins and Merriam-Webster, 2013 to 2026)
- How to read it: Read down for time and across for the three dictionaries; each pill is one year's word, coloured by what it is about.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 16:9 (best 16:9)

## Use it when
- the data is short text with a date (headlines, slogans, firsts, words of the year)
- 1 to 5 parallel sources (columns) over 5 to 30 periods
- the shift in themes is the story

## Avoid it when
- the texts are longer than a few words (use a list or quote wall)
- irregular, dense dates (use a timeline with a time axis)
- a number per period matters more than the words (use a line)
- more than 5 sources (only the first 5 columns are drawn)

## Data it needs
A list of rows, one object per row (the example has 41): `dictionary`, `year`, `phrase`, `theme` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `dictionary` (category): the source, one column each in the data's order (the example: the dictionary that chose the word); up to 5
- `year` (year): the year it was chosen for
- `phrase` (text): the word or phrase; empty means none chosen that year
- `theme` (category): optional: what the phrase is about, which colours its pill (the legend lists these in the data's order; past six they share one 'other' colour); without it the example's own word-to-theme grouping is used

## Interactions, motion, sound
- hover or tap a word to read it with its dictionary and year
- Play steps through the years and reads each year's words aloud
- Motion: Each year's words slide into place row by row, oldest first.
- Sound: Play reads the words aloud. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "text-timeline",
  "title": "A pandemic, then AI: what three dictionaries chose as words of the year",
  "subtitle": "Words of the year from Oxford, Collins and Merriam-Webster, 2013 to 2026",
  "data": "/charts/text-timeline.data.json"
}
```

## Source
Word of the year (Oxford, Collins English Dictionary and Merriam-Webster tables), Wikipedia (CC BY-SA 4.0), retrieved 2026-12-01: https://en.wikipedia.org/wiki/Word_of_the_year

Note: Oxford chose no single word for 2020; Merriam-Webster had not named a 2026 word when this was retrieved. The theme colours are our grouping, not the dictionaries'.

Live: /charts/text-timeline · Manifest: /charts/text-timeline.json · Tags: text, language, words, timeline, culture, AI, internet
