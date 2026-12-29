# Chartreuse skill for Claude

The skill-only build of the Chartreuse plugin, for the Claude plugin directory. It teaches Claude to pick a chart by the data type, install its source with `npx chartreuse@0.1.6 add <id>` and mount it with your real rows.

The full plugin (this skill plus the MCP server) is at the repository root: `/plugin marketplace add n3n-labs/chartreuse`, then `/plugin install chartreuse@chartreuse`.

`skills/chartreuse/` is a copy of `skill/chartreuse/`, written by `scripts/sync-count.ts` (run by `npm run catalog`); edit the original.

## Data sent

The skill itself sends nothing. When it runs the `chartreuse` command (`npx chartreuse@0.1.6 add`, `render`):

- **Chart downloads:** the chart's source files are fetched from https://chartreuse.dev (the public registry). Your data never leaves your machine; charts are drawn and rendered locally.
- **Anonymous usage counts:** the command sends anonymous counts (the command, chart ids, render options, success or failure with an error class, duration, CLI version, OS family, Node major version and a random machine id; never your data, file paths, usernames, hostnames or error messages) to PostHog. Turn it off with `CHARTREUSE_TELEMETRY=0` (`DO_NOT_TRACK=1` and `CI=true` also turn it off). Details: https://chartreuse.dev/privacy

Support: https://github.com/n3n-labs/chartreuse/issues
