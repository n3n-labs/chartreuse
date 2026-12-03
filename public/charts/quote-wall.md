# Quote wall

> Use a quote wall to show many short quotes at once, each card sized by a measure and coloured by its source or theme.

- Data type: Words and text (`text`)
- Pro ($49 once; the code comes from the private repo buyers get access to): install with `npx chartreuse add quote-wall`, or registry item `/api/r/quote-wall.json`
- Example: **Project Gutenberg's most downloaded book opens: “It is a truth universally acknowledged”** (Opening sentences of twelve of Project Gutenberg's most downloaded novels; text size shows downloads in the last 30 days)
- How to read it: Each card is one novel's first sentence; bigger type means more downloads, and the colour says when the author was born.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: 9:16 (best 9:16)

## Use it when
- the words themselves are the data (quotes, reviews, survey answers)
- 5 to 20 short texts, each with one number and one category
- a playful page that invites reading

## Avoid it when
- exact comparison of the numbers (use bars)
- dozens of quotes (use a searchable table)
- quotes longer than two or three sentences

## Fields (data.json)
- `id` (id): Project Gutenberg eBook number
- `title` (text): the book
- `author` (text): the author, surname first
- `authorBorn` (year): the author's birth year, sets the colour
- `downloads` (number, unit "downloads", format count): downloads in the last 30 days, sets the type size
- `line` (text): the novel's first sentence, from its text (long ones cut with …)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a card for the book and its downloads
- click a card to hear its line read aloud
- Play reads the twelve lines aloud, most downloaded first
- Motion: Cards rise and fade in one by one, most downloaded first.
- Sound: The lines are read aloud on click and while playing. Quiet while it draws and between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "quote-wall",
  "title": "Project Gutenberg's most downloaded book opens: “It is a truth universally acknowledged”",
  "subtitle": "Opening sentences of twelve of Project Gutenberg's most downloaded novels; text size shows downloads in the last 30 days",
  "data": "/charts/quote-wall.data.json"
}
```

## Source
Project Gutenberg eBooks and download counts (via the Gutendex catalogue API), Project Gutenberg (Public domain texts in the USA (Project Gutenberg License); catalogue data free to use), retrieved 2026-12-01: https://www.gutenberg.org/ebooks/search/?sort_order=downloads

Note: Download counts are for the 30 days before retrieval. Frankenstein's first line opens Walton's first letter; Crime and Punishment and Metamorphosis are English translations.

Live: /charts/quote-wall · Manifest: /charts/quote-wall.json · Tags: text, quotes, books, literature, first lines, reading, masonry
