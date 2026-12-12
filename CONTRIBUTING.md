# Contributing to Chartreuse

Thanks for helping. Bug reports, chart requests and pull requests are all welcome.

## Before you start

- **Bugs and ideas:** open an issue with the template. For a new chart, describe your data first: charts are chosen by data type, and an existing chart may already do the job.
- **Bigger changes** (a new chart, a CLI or MCP change, anything in `src/lib/`): open an issue first so we can agree on the shape before you build it.

## Set up

You need Node 22 (`nvm use` reads `.nvmrc`). The published CLI runs on Node 18.17+, but the dev scripts use Node 22's TypeScript support.

```bash
npm ci
npm run dev        # the site and studio at http://127.0.0.1:5274
npm run check      # type check
npm test           # tests
npm run build      # catalogue, registry, site and the Node build
```

Set `CHARTREUSE_TELEMETRY=0` to keep your local runs out of the usage stats.

## Adding or changing a chart

A chart is one folder, `src/charts/<family>/<id>/`: `meta.json`, `data.json`, `index.ts` and `fetch.mjs`, plus a fixture in `qa/other-data/<id>.json`. The full steps, design rules and known pitfalls are in [`.claude/skills/add-chart/SKILL.md`](.claude/skills/add-chart/SKILL.md) (written for agents, and just as useful for people). In short:

- Data is real and public with a clear licence, and its source goes in `meta.json`.
- Colours come from `ctx.ink()`, units from the data, and motion is drawn final-state first.
- `npm run grade -- <id>` shows no ✗, and you have looked at every render in `qa/grades/<id>/`.
- Never type the chart count. `npm run catalog` writes it into the README, `package.json`, `server.json`, the skill, the docs and the other listing files (`scripts/sync-count.ts`); commit the files it changed with your chart. The site reads `CHART_COUNT` (`src/lib/count.ts`), scripts read `chartCount()` (`scripts/chart-count.ts`), and `tests/chart-count.test.ts` fails if any file disagrees.

## Pull requests

- Keep a PR to one change, and fill in the template.
- If users would notice the change (a new chart, a new option, a fix to output), add a line under **Unreleased** in `CHANGELOG.md`.
- CI runs the type check, tests and build on every PR; it must be green before merge.
- Commit only the files you meant to change. Generated files (`public/r/`, `qa/shots/`, `dist/`) are rebuilt by the build.
- Using an AI agent is fine. `AGENTS.md` holds the rules agents follow here; you are responsible for what the PR contains, so read the diff before you open it.

## Code of conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Licence

By contributing you agree that your contribution is licensed under the MIT licence of this project.
