# Chartreuse skill for Claude

The skill-only build of the Chartreuse plugin, for the Claude plugin directory. It teaches Claude to pick a chart by the data type, install its source with `npx chartreuse add <id>` and mount it with your real rows.

The full plugin (this skill plus the MCP server) is at the repository root: `/plugin marketplace add n3n-labs/chartreuse`, then `/plugin install chartreuse@chartreuse`.

`skills/chartreuse/` is a copy of `skill/chartreuse/`, written by `scripts/sync-count.ts` (run by `npm run catalog`); edit the original.
