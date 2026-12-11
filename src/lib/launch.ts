// Where people install, star and report. One switch for launch day: set PRELAUNCH to false here and in scripts/catalog.ts
// once `chartreuse` is on npm and the GitHub repo is public. While it is true, every install button also says how to install today.
export const PRELAUNCH = true;
export const REPO = "https://github.com/n3n-labs/chartreuse";
export const ISSUE_BUG = `${REPO}/issues/new?template=bug_report.yml`;
export const ISSUE_CHART = `${REPO}/issues/new?template=chart_request.yml`;
export const TODAY_INSTALL = "/docs/start/quickstart/#without-the-npm-package";
export const install = (id: string) => `npx chartreuse add ${id}`;
// GitHub buttons (repo, star, issues) show once the repo is public; on a dev server they show anyway so they can be reviewed.
export const GH_LIVE = !PRELAUNCH || import.meta.env.DEV;
// Which GitHub buttons sit on the right of the top bar (one switch each).
export const NAV_GH_ICON = true, NAV_STAR = true;


// A prompt any coding agent can follow to install Chartreuse and draw three charts, from the project's own data when it has some.
export const AGENT_PROMPT = [
  "Install Chartreuse (an MIT chart library with motion and sound) in this project and show me 3 charts.",
  "0. First read https://chartreuse.dev/llms.txt and https://chartreuse.dev/docs/agents/: they list every chart and the install route that works today.",
  `1. Add the MCP server: {"mcpServers":{"chartreuse":{"command":"npx","args":["-y","chartreuse","mcp"]}}} or run npx skills add n3n-labs/chartreuse.${PRELAUNCH ? " If the npm package isn't published yet, install charts from the registry as llms.txt describes." : ""}`,
  "2. If this project has data (CSV, JSON, a database table), use it: ask Chartreuse to suggest a chart for it and install that one with npx chartreuse add <id>. Otherwise install bar-race, sankey and world-choropleth with their sample data.",
  "3. Mount them on one page with motion on and a sound toggle, start the dev server, and give me the URL.",
].join("\n");
