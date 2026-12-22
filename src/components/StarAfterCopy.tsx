// One quiet star line, shown right after a visitor copies an install command: the moment they have decided they like it.
// Every such line is tagged copy-install (link utm_source and github.star_clicked placement), with `where` for the surface
// (chart_page, home, card). NEHA-181: star clicks from 2.3% to 5% of visitors by 4 Jan.
import { track } from "../lib/track";
import { GH_LIVE, starUrl } from "../lib/launch";

export const COPY_INSTALL = "copy-install";
export function StarAfterCopy({ where, chartId }: { where: string; chartId?: string }) {
  if (!GH_LIVE) return null;
  return <p className="cr-star-after" role="status">Copied. Like it? A star helps: <a href={starUrl(COPY_INSTALL)} rel="noopener"
    onClick={() => track("github.star_clicked", { where, placement: COPY_INSTALL, ...(chartId ? { chart_id: chartId } : {}) })}>★ Star on GitHub</a></p>;
}
