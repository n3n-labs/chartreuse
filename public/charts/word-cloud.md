# Word cloud

> Use a word cloud to show what a text is about at a glance: the more often a word comes up, the bigger it is.

- Data type: Words and text (`text`)
- Free (MIT): install with `npx chartreuse@0.1.6 add word-cloud`, or registry item `/r/word-cloud.json`
- Example: **Moby-Dick says “whale” more than twice as often as “Ahab”** (The most used words in Herman Melville's novel, common little words left out)
- How to read it: The bigger the word, the more often it comes up: its lettering covers an area in proportion to its count.
- Labels: Classic
- Phone: Not recommended for mobile (On a phone labels are hard to read or overlap (checked by eye)) · Video formats: 9:16 (best 9:16)

## Use it when
- a first impression of what a text, a set of reviews or survey answers is about
- one or two words stand far above the rest
- an opener or a poster where the words themselves are the picture

## Avoid it when
- readers must compare counts precisely (use word frequency bars)
- the counts are close together: the cloud will look like noise
- words need their context to make sense (use a word tree or keyword in context)
- long words matter: they look bigger than short words with the same count

## Data it needs
A list of rows, one object per row (the example has 140): `word`, `count` required. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `word` (text): a word or a short phrase
- `count` (number, unit "times", format count): times it comes up; sets the word's size

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a word for its count, its rank and how it compares with the top word
- Motion: The most used word lands first, then the others settle round it in order of rank.
- Sound: One soft landing for the top word, then loose plucks as the others settle; a soft pop on hover; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "word-cloud",
  "title": "Moby-Dick says “whale” more than twice as often as “Ahab”",
  "subtitle": "The most used words in Herman Melville's novel, common little words left out",
  "data": "/charts/word-cloud.data.json"
}
```

## Source
Moby-Dick; or, The Whale by Herman Melville (eBook #2701), Project Gutenberg (Public domain in the USA (Project Gutenberg License)), retrieved 2026-12-15: https://www.gutenberg.org/ebooks/2701

Note: Counted from the plain-text edition, chapters and epilogue only, without chapter headings; possessive 's is folded into the word, and “whales” is counted apart from “whale”. Common function words (the, upon, seemed, thou…) are left out; the full list is in fetch.mjs. The top 140 words are in the data.

Live: /charts/word-cloud · Manifest: /charts/word-cloud.json · Tags: word cloud, tag cloud, wordle, text, words, frequency, reviews, survey answers, books, Moby-Dick
