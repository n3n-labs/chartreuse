---
title: "Word cloud in JavaScript: mine froze for a third of a second, and the layout wasn't the slow part"
date: 2026-12-16
query: word cloud javascript
summary: How to make a word cloud in JavaScript that loads smoothly, and why mine froze: placing 140 words took 40 ms, redrawing them every frame took the rest.
---
A word cloud in JavaScript sizes each word by how often it appears, so the most used words are the first thing you see. Chartreuse's version is plain D3 you install as source; it takes rows of a word and a count, lands the top word first and settles the rest round it by rank.

My example is Moby-Dick, the plain-text edition from Project Gutenberg, with the common little words left out. "Whale" comes up 1,140 times and "Ahab" 505, so the book says the animal's name more than twice as often as the captain's. The cloud makes that obvious before you read a single number.

The first version had a problem I didn't expect. On first load the page froze for 333 milliseconds, a third of a second, which you notice. I assumed the layout was to blame. Fitting 140 words of different sizes together without overlaps sounds like the expensive part, and it's the part every word cloud library talks about.

It wasn't. The layout took about 40 milliseconds. The rest was the browser redrawing all 140 words at a new font size on every frame of the animation, because each word grew from small to full size. Text at a new size has to be measured and painted again, and doing that for every word, every frame, is what stalled the page.

The fix was to stop asking the browser to do it. Now the small words slide and fade in already at their final size, and only the top word grows. It looks almost the same, and it's far cheaper. Three first loads after the fix had worst frames of 217, 50 and 50 milliseconds, so a slow first load can still happen, but replays stay at 50 or less.

If your word cloud stutters, time the layout and the animation separately before you optimise either. The slow part may be the one you thought was free. One more honest note: a word cloud is hard to read on a phone, where the small words are too small to see, so this one is marked as better on a wider screen.

```
npx chartreuse@0.1.6 add word-cloud
```

The [word cloud page](/charts/word-cloud) shows the data it takes, and [text](/for/text/) lists the other charts for words. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
