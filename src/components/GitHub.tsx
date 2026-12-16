import { REPO, starUrl, GH_LIVE, NAV_GH_ICON, NAV_STAR, PRELAUNCH } from "../lib/launch";
import { track } from "../lib/track";
export const GitHubMark = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" /></svg>;
// The two GitHub buttons on the right of the top bar: the repo (icon) and a star.
// Hidden on the live site until launch (the repo is private until then).
const pre = PRELAUNCH ? " (live at launch)" : "";
export const GitHubButtons = () => !GH_LIVE ? null : <>
  {NAV_GH_ICON && <a className="cr-chip cr-gh-icon" href={REPO} rel="noopener" aria-label="Chartreuse on GitHub" title={`GitHub${pre}`}><GitHubMark /></a>}
  {NAV_STAR && <a className="cr-chip cr-gh-star" href={starUrl("header")} rel="noopener" title={`Star on GitHub${pre}`} onClick={() => track("github.star_clicked", { where: "nav", placement: "header" })}>★<span className="cr-long"> Star on GitHub</span></a>}</>;
