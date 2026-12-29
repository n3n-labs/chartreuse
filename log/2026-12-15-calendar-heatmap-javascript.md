---
title: "Calendar heatmap in JavaScript: the busiest day wasn't the day of the quake"
date: 2026-12-15
query: calendar heatmap javascript
summary: How to make a calendar heatmap in JavaScript, and what one taught me about dates: the year's busiest day for earthquakes came after the big one.
---
A calendar heatmap in JavaScript lays out one value per day like a wall calendar, so weeks, months and odd days stand out. Chartreuse's version is plain D3 you install as source; it takes rows of a date and a number, fills the days in one after another, and rings the busiest ones.

My example is every earthquake of magnitude 4.5 or more in 2024, counted per day, from the US Geological Survey. That's 6,397 earthquakes. A typical day had 16. The busiest day, by a long way, was 3 April, with 80.

3 April is the day of the Hualien earthquake in Taiwan, and the chart's title says so. But when I looked at the days around it while writing this, something didn't fit. The magnitude 7.4 quake itself isn't on 3 April. It's on 2 April, and 2 April had only 13 earthquakes, fewer than a normal day.

The reason is time zones. The catalogue counts in UTC, and the main shock struck just before midnight UTC, which was the morning of 3 April in Taiwan. So the quake landed on one square and its aftershocks filled the next. The busiest day on the chart isn't the day of the quake. It's the day after, made of everything that followed. The second busiest day, 22 April with 73, was another burst of aftershocks near Hualien.

I think this is the most useful thing a calendar heatmap does. You make it to see the pattern, and it shows you a problem with your dates instead. If your data crosses time zones, decide which day each event belongs to before you draw anything, and say which one you chose. This chart's subtitle says UTC.

The motion is simple. The days fill in month by month, like stitching, and then the three busiest days get a ring. With sound on, you hear paper rustling as the days fill, brighter on busy ones.

```
npx chartreuse@0.1.6 add calendar-quilt
```

The [calendar heatmap page](/charts/calendar-quilt) shows the data it takes, and [values over time](/for/time/) lists the other charts for daily data. If it saves you time, [a star on GitHub](https://github.com/n3n-labs/chartreuse?utm_source=blog) helps other people find it.
