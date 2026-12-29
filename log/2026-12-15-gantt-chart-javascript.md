---
title: "Gantt chart in JavaScript: what I learned drawing El Niño as a project plan"
date: 2026-12-15
query: gantt chart javascript
summary: How to make a Gantt chart in JavaScript for anything with a start and an end, shown with 36 years of El Niño and La Niña.
---
A Gantt chart in JavaScript draws one bar per item, from its start to its end, so you can see lengths, overlaps and gaps at once. Chartreuse's version is plain D3 you install as source, and it works for anything with a start and an end, not only project plans.

Most Gantt charts you see are project plans, which is a pity, because the form is good for much more. The example here is one where the gaps matter as much as the bars: El Niño and La Niña, the warm and cool swings of the Pacific that change weather around the world.

NOAA publishes an index of how warm the central Pacific is, month by month. An El Niño is when it stays at least half a degree above normal for five overlapping three-month seasons, and a La Niña is the same below. The chart's data script applies that rule to every month since 1990 and finds 23 episodes: 12 El Niños and 11 La Niñas. Each one becomes a bar, orange for El Niño and blue for La Niña, darker if it peaked stronger.

Seen as a plan, the Pacific is busy. It has spent about half its months since 1990 in one state or the other. The longest episode was a La Niña from mid-1998 to mid-2000, two years. The strongest was the El Niño of 2014 to 2016, which peaked 2.6 degrees above normal. And the gaps are short. The ocean rarely rests for long between them.

The part I liked is that this only shows up because each episode is a bar with a real length. As a line chart of the index, you'd see a wiggle. As a Gantt chart you see turns.

I called the chart "Time ranges" at first, because that's what it shows. Nobody searches for that. People search for Gantt charts, so that's what it's called now.

The bars grow from their start months, one episode after another down the page.

```
npx chartreuse@0.1.6 add gantt
```

The [Gantt chart page](/charts/gantt) shows the fields it takes, and [values over time](/for/time/) lists the other charts for dates. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
