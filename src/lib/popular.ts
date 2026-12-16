// The chart types people search for most, in order of demand (15 Dec 2026: Google autocomplete + Wikipedia views,
// chartreuse-hq roadmap/keywords.md "Demand"), each with the Chartreuse chart that answers it. The home page shows these
// by their common names, so "bar chart", "pie chart", "network graph"... link straight to a chart page.
// No word cloud yet: Chartreuse has no chart for it, so it is left out rather than linked to something else.
export const POPULAR: [id: string, name: string][] = [
  ["sorted-bars", "Bar chart"], ["donut", "Pie and donut chart"], ["force-network", "Network graph"], ["event-timeline", "Timeline"],
  ["correlation-heatmap", "Heatmap"], ["gantt", "Gantt chart"], ["bubble", "Bubble chart"], ["radar", "Radar chart"],
  ["line-crosshair", "Line chart"], ["stacked-bars", "Stacked bar chart"], ["treemap", "Treemap"], ["histogram", "Histogram"],
  ["scatter", "Scatter plot"], ["box-plot", "Box plot"], ["bar-race", "Bar chart race"],
];
export const popularName = (id: string) => POPULAR.find(([i]) => i === id)?.[1];
