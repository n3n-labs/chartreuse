// Where people install, star and report. One switch for launch day: set PRELAUNCH to false here and in scripts/catalog.ts
// once `chartreuse` is on npm and the GitHub repo is public. While it is true, every install button also says how to install today.
export const PRELAUNCH = false;
export const REPO = "https://github.com/n3n-labs/chartreuse";
// A star link tagged with where it sat (header, footer, home, docs, cli, blog), so star clicks trace back to a placement.
export const starUrl = (placement: string) => `${REPO}?utm_source=${placement}`;
export const ISSUE_BUG = `${REPO}/issues/new?template=bug_report.yml`;
export const ISSUE_CHART = `${REPO}/issues/new?template=chart_request.yml`;
export const TODAY_INSTALL = "/docs/start/quickstart/#without-the-npm-package";
export const install = (id: string) => `npx chartreuse@0.1.6 add ${id}`;
// GitHub buttons (repo, star, issues) show once the repo is public; on a dev server they show anyway so they can be reviewed.
export const GH_LIVE = !PRELAUNCH || import.meta.env.DEV;
// Which GitHub buttons sit on the right of the top bar (one switch each).
export const NAV_GH_ICON = true, NAV_STAR = true;


// A prompt any coding agent can follow to install Chartreuse and draw three charts, from the project's own data when it has some.
// Before launch the npm, MCP and skill routes 404, so the prompt sends agents straight to the route that works today.
export const AGENT_PROMPT = PRELAUNCH ? [
  "Install Chartreuse (an MIT chart library with motion and sound) in this project and show me 3 charts.",
  "Its npm package, MCP server and skill are not live yet, so use the registry route.",
  "1. Read https://chartreuse.dev/llms.txt: it lists every chart by the data it fits.",
  "2. If this project has data (CSV, JSON, a database table), pick the 3 charts that fit it best. Otherwise use bar-race, donut and line-crosshair with their sample data.",
  `3. Install each with the registry script at https://chartreuse.dev${TODAY_INSTALL}, then run npm i d3 && npm i -D @types/d3.`,
  "4. Mount them on one page with motion on and a sound toggle, start the dev server, and give me the URL.",
].join("\n") : [
  "Install Chartreuse (an MIT chart library with motion and sound) in this project and show me 3 charts.",
  "0. First read https://chartreuse.dev/llms.txt and https://chartreuse.dev/docs/agents/: they list every chart and the install route that works today.",
  `1. Add the MCP server: {"mcpServers":{"chartreuse":{"command":"npx","args":["-y","chartreuse@0.1.6","mcp"]}}} or run npx skills add n3n-labs/chartreuse.${PRELAUNCH ? " If the npm package isn't published yet, install charts from the registry as llms.txt describes." : ""}`,
  "2. If this project has data (CSV, JSON, a database table), use it: ask Chartreuse to suggest a chart for it and install that one with npx chartreuse@0.1.6 add <id>. Otherwise install bar-race, donut and line-crosshair with their sample data.",
  "3. Mount them on one page with motion on and a sound toggle, start the dev server, and give me the URL.",
].join("\n");
