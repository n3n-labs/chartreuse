// Where people install, star and report. One switch for launch day: set PRELAUNCH to false here and in scripts/catalog.ts
// once `chartreuse` is on npm and the GitHub repo is public. While it is true, every install button also says how to install today.
export const PRELAUNCH = true;
export const REPO = "https://github.com/n3n-labs/chartreuse";
export const ISSUE_BUG = `${REPO}/issues/new?template=bug_report.yml`;
export const ISSUE_CHART = `${REPO}/issues/new?template=chart_request.yml`;
export const TODAY_INSTALL = "/docs/start/quickstart/#without-the-npm-package";
export const install = (id: string) => `npx chartreuse add ${id}`;
