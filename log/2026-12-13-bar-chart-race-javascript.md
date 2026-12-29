---
title: Bar chart race in JavaScript: why mine had 10,010 hover listeners
date: 2026-12-13
query: bar chart race javascript
summary: How to make a bar chart race in JavaScript from your own data, and the memory bug I found in mine: 10,010 hover listeners on ten bars.
---
To make a bar chart race in JavaScript, install one as source with `npx chartreuse@0.1.6 add bar-race`, give it names, years and values, and play it in the browser or render it to MP4. It's plain D3, and it keeps two hover listeners per bar however many years it plays. Until last week it didn't.

My bar chart race in JavaScript looked fine and was quietly piling up code. I'd left two Chartreuse tabs open for a few days, and when I noticed, they were using about 5 GB of memory between them.

That number by itself doesn't tell you much. It could be anything. So I asked a narrower question. A [bar chart race](/charts/bar-race) has ten bars that keep changing places as the years go by. When you move the mouse onto one of them, how many pieces of code should respond? Two, I think: one for the tooltip and one for a small hover movement. Ten bars, so 20 in total.

I ran ten bars through 1,000 updates and counted. There were 10,010. Every update had added more and never removed the old ones. The chart was also holding on to old labels and old bars that had long since left the screen.

What's interesting is that nothing looked wrong. The chart still drew ten bars, smoothly. You could have looked at it all day and never seen the problem. It only showed up when I counted.

The fix keeps it at 20, lets go of old things, and pauses the chart when its tab is hidden. I checked it in a real browser by dragging the slider back through 75 years. The old version ended up with 658 listeners and the new one with 20.

I should say that I don't know how much of the 5 GB this bug was responsible for. That number just made me look. But I've learned something I'll keep doing. When a program is misbehaving and looks fine, stop looking at it and count something.

To try it:

```
npx chartreuse@0.1.6 add bar-race
npx chartreuse@0.1.6 render bar-race --data rows.csv --format mp4
```

The [bar chart race page](/charts/bar-race) shows the data it takes, and [animated charts for video](/guides/animated-charts-for-video/) covers sizes for reels and posts. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
