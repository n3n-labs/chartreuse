// The chart count for the site: derived from the charts the registry found (src/charts/*/*/meta.json with index.ts).
// Never type the number. Node-side twin: scripts/chart-count.ts, same rule.
import { CHARTS } from "./registry";

export const CHART_COUNT = CHARTS.length;
