import type { ChartMeta, ChartRender } from "./types";

// Every chart folder is picked up by itself: agents add a folder, nothing else to edit.
const metas = import.meta.glob<ChartMeta>("/src/charts/*/*/meta.json", { eager: true, import: "default" });
const datas = import.meta.glob("/src/charts/*/*/data.json", { import: "default" });
const renders = import.meta.glob<ChartRender>("/src/charts/*/*/index.ts", { import: "default" });

const dir = (p: string) => p.replace(/\/(meta|data)\.json$|\/index\.ts$/, "");
export const CHARTS: ChartMeta[] = Object.entries(metas).filter(([p]) => renders[dir(p) + "/index.ts"]).map(([, m]) => m).sort((a, b) => a.name.localeCompare(b.name));
export const byId = new Map(CHARTS.map((m) => [m.id, m]));
const pathOf = new Map(Object.entries(metas).map(([p, m]) => [m.id, dir(p)]));

export async function loadChart(id: string): Promise<{ render: ChartRender; data: unknown } | null> {
  const d = pathOf.get(id); if (!d) return null;
  const [render, data] = await Promise.all([renders[d + "/index.ts"](), datas[d + "/data.json"] ? datas[d + "/data.json"]() : Promise.resolve(null)]);
  return { render, data };
}
