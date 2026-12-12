# Architecture

No server of its own: a static site plus code that runs on the user's machine. Every chart's `meta.json` is the one source that the catalogue, registry, pages and agent files are generated from.

```mermaid
flowchart LR
  subgraph Repo[this repo, private]
    C[src/charts/*/*: meta.json, data.json, index.ts] --> CAT[scripts/catalog.ts]
    C --> REG[scripts/registry.ts]
    C --> V[vite build: the React site]
    V --> P[scripts/pages.ts: static HTML]
    SD[site-docs/: Starlight] --> DIST
    CAT --> PUB[public/: llms.txt, catalog.json, charts/*.md, schema]
    REG --> R[public/r/*.json]
    PUB --> DIST[dist/]
    R --> DIST
    P --> DIST
  end
  DIST -->|deploy.yml, by hand| CF[Cloudflare Pages 'chartreuse' = chartreuse.dev]
  CF --> FN[functions/r/_middleware.js: count registry fetches]
  Repo -->|scripts/export-oss.mjs| OSS[n3n-labs/chartreuse, public copy]
  OSS --> NPM[npm chartreuse: cli/, dist-node/, skill/]
  NPM --> U[user's machine: add, render, theme, mcp]
  U -->|fetch r/*.json| CF
```

## Files

| Path | Holds |
|---|---|
| `src/charts/<family>/<id>/` | the <!-- chart-count -->214<!-- /chart-count --> charts (contract at the top of `src/lib/types.ts`) |
| `src/lib/` | the core every chart uses: `types.ts`, `ctx.ts`, `kit.ts`, `mount.ts`, `fmt.ts`, `annotate.ts`, `sound*.ts`, `look.ts`, `table.ts`, `cite.ts`, `themegen.ts`, `track.ts`, `registry.ts` (auto-discovers chart folders) |
| `src/pages/`, `src/components/` | the React site: Home, Browse, ChartPage, Studio, Design, Embed, QA, Privacy |
| `src/themes/`, `src/theme.css` | theme token files; app UI tokens after `tokens:end` in `theme.css` |
| `cli/` | the npm CLI: `chartreuse.mjs` (entry), `render.mjs`, `soundtrack.mjs`, `theme.mjs`, `themegen.mjs`, `studio.mjs`, `site.mjs` (the site address), `telemetry.mjs`, `validate.mjs`, `fields.mjs` |
| `mcp/server.ts` | the MCP server (7 tools); bundled into `dist-node/` by `scripts/build-node.ts` for `npx chartreuse mcp` |
| `skill/chartreuse/SKILL.md` | the public agent skill (pick, install, mount, theme, render) |
| `.claude/skills/add-chart/` | the in-repo skill and references for adding a chart |
| `scripts/` | `catalog.ts`, `registry.ts`, `pages.ts`, `themes.ts`, `build-node.ts`, `export-oss.mjs`, `metrics-sync.mjs`, `posthog-dashboards.mjs`, `aliases.json` (search names per chart) |
| `qa/` | `grade-chart.mjs` (the grader), mobile audit, units audit, callout and Jev checks, `other-data/` fixtures |
| `tests/` | `node --test` suites (open-source guard, site address, telemetry, units, search, mobile…) |
| `site-docs/` | the docs site (Astro Starlight), its own `package.json` |
| `functions/r/_middleware.js` | Pages Function: one anonymous `registry.fetched` event per chart item fetched |
| `docs/` | private notes: launch plan, design language, metrics, mobile rule, listings, formats |
| `content/` | private content log, decisions, numbers, quotes, angles (skill `content-log`) |
| `posthog/dashboards.json` | PostHog dashboards as code |

`docs/`, `content/` and `context/` are private: `export-oss.mjs` leaves them out of the public copy.

## Data

- **Chart data**: each chart's `data.json`, real public data with its source and licence in `meta.source`. No database.
- **Generated, not committed**: `public/r/`, `dist/`, `dist-node/`, `qa/shots/`, `qa/grades/` (in `.gitignore`). Generated and committed: `public/catalog.json`, `public/llms*.txt`, `public/charts/*.md`.
- **User's machine**: `~/.config/chartreuse/id` (random telemetry id).
- **PostHog** project 783802 (US Cloud): site, CLI, MCP and registry events. The project key is public write-only and ships in `.env.production`, `cli/telemetry.mjs` and the middleware.
- **Secrets** (names only): GitHub Actions secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (deploy), `POSTHOG_KEY`, `METRICS_GH_TOKEN` (metrics), `CLAUDE_CODE_OAUTH_TOKEN` or `ANTHROPIC_API_KEY` (claude.yml). Local keys live in Infisical (`infisical run --env=dev` from `~/Neha/Content`).

## Deploy

- **Site**: Cloudflare Pages project `chartreuse`, serving chartreuse.dev and www. `deploy.yml` runs by hand (`preview` or `production`); nothing deploys on merge. It builds, refuses a build that bakes in `127.0.0.1:5274`, and refuses to create a new Pages project.
- **Public repo**: `node scripts/export-oss.mjs <empty dir>`, then commit and push that folder to `n3n-labs/chartreuse`.
- **npm and MCP registry**: `npm publish` of `chartreuse`, then `publish-mcp.yml` by hand (GitHub OIDC; the runner must be an n3n-labs Owner). Order and steps: `docs/listings.md`.

## Checks

- `npm run check` (tsc), `npm test`, `npm run build`, `npm run grade -- <id>` for chart work.
- CI (`.github/workflows/ci.yml`, every PR and push to main, Node 22): install, type check, tests, build, the dev-address guard, then the public export installs, builds its catalogue and passes its own tests.
- `automerge.yml` merges a PR labelled `automerge` (or Dependabot minor/patch) once CI is green; never drafts, forks or PRs touching `.github/`.
- `claude.yml` runs Claude Code only when a maintainer writes `@claude` or adds the `claude` label. `.coderabbit.yaml` configures optional CodeRabbit review.
- PR template: `.github/pull_request_template.md`. Release notes: `CHANGELOG.md` (Keep a Changelog, semver).
