# Chartreuse: project context

Read this folder before changing Chartreuse. It holds what the code can't tell you: what words mean, why things are the way they are, and what went wrong. For *how* to add or change a chart, the source of truth is `.claude/skills/add-chart/SKILL.md`; this folder doesn't repeat it.

**What it is.** A chart library for AI agents and people: <!-- chart-count -->214<!-- /chart-count --> chart types with motion and sound, grouped by the data you have, each live with real public data and its source. Charts ship as source (shadcn-style registry items) through a CLI, an MCP server and an agent skill. All free and MIT.

**Status (2026-12-10): pre-launch.** This repo (`neha-nupoor/chartreuse`, private) is the source of truth; the public repo `n3n-labs/chartreuse` is generated from it by `scripts/export-oss.mjs` and isn't public yet. npm `chartreuse` isn't published (0.1.0 sits unreleased in `CHANGELOG.md`). The site runs on the Cloudflare Pages project `chartreuse` (chartreuse.dev); production deploys are by hand. Launch aim: Show HN on Tue 2026-12-15, waiting on Neha's pick of the home page (draft PR #18). The growth team (CEO, CTO+CPO, GTM, CMO routines) works from `~/Neha/Devpod/chartreuse-hq`.

| File | Read it when |
|---|---|
| `glossary.md` | a Chartreuse word (family, look, tone, paper, callout, grade…) is unclear |
| `features.md` | you need to know what Chartreuse does, with flowcharts |
| `architecture.md` | you change code, build or deploy: files, data, generated outputs, checks |
| `decisions.md` | you wonder why something is the way it is |
| `memory.md` | before building, releasing or running agents here: lessons and gotchas |

Sources this folder summarises: the code, `AGENTS.md`, `CONTRIBUTING.md`, `docs/`, `content/` (log and decisions), git history to 2026-12-10, the plan `~/Neha/Content/docs/plans/2026-11-30-chart-library.md`, `~/Neha/Devpod/chartreuse-hq/decisions.md`, and Neha's memory notes `~/Neha/Devpod/agent-config/memory/chartreuse-*.md`.
