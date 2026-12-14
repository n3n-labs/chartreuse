# Memory

Lessons and gotchas worth keeping. Chart-drawing gotchas live in `.claude/skills/add-chart/reference/gotchas.md`; this file holds the rest. Add to it; remove what stops being true.

## Long-running chart playback · 2026-12-13

The bar race calls `bind()` on every year, including on existing SVG bars. Treat a rebind as an update. The element owns one namespaced hover reaction alongside its tooltip. Use weak references for mark membership and the latest label formatter. Read the current drawing when enumerating marks. Keeping old selections or callbacks retains past years and detached bars.

- Run `node --experimental-strip-types --test tests/playback-marks.test.ts` to check 1,000 updates and callout freshness. Ten fixed bars previously accumulated 10,010 pointer-enter listeners. The expected total is 20.
- Run `node qa/playback.mjs <preview-url>` with Playwright Chromium. Check the actual bar race, sound output, mute, hover, touch, year changes and the home page's visibility pause. Simulated hidden time must not advance autoplay. An explicit pause must survive a tab switch.
- On the original site and the fixed preview, replay and hover produced sound. The 2006 crossover and the final year were quiet. `soundgate.ts` suppresses generic completion sounds, including the legacy chime. The chart description still mentions both cues. Check intent before changing the audio design.

## Stale docs and leftovers

- **`docs/launch.md` still describes the Pro plan** ($49, Polar, 62 free / 138 Pro, a sale switch). Since 2026-12-07 everything is free and MIT: read its pricing, Polar and sale parts as history. `docs/metrics.md` still lists revenue and checkout events for the same reason.
- **Pro leftovers are not a plan**: the Polar product, the private Pro repo in n3n-labs and the old sale switch. Never propose selling, sponsors or donations, and never post about pricing.
- **`wrangler.toml` says "Not deployed yet"**, yet the site runs on the Pages project `chartreuse`. Deploy only through `deploy.yml`.
- **`board/charts-49`** holds charts from the 2026-12-08 agent-board run (BioFabric, Flowstrates, PAOH hypergraph, Layered DAG and more). Neha said "dont merge in main"; they aren't in the 202.

## Working in the repo

- **The main checkout `~/Neha/Devpod/chartreuse` has carried about 212 uncommitted files since 2026-12-06.** Leave them alone; work in a worktree branched from a freshly fetched `origin/main` (local `main` has lagged by many PRs).
- **Dev needs Node 22** (`.nvmrc`; scripts use its TypeScript stripping). The published CLI must still run on Node 18.17+; an old default Node once gave a bare "fetch is not defined".
- **Set `CHARTREUSE_TELEMETRY=0`** for local runs so they stay out of the stats.
- **The registry index bakes absolute addresses.** A build made with a dev address breaks every install; CI and `deploy.yml` grep `dist` for `127.0.0.1:5274`. Use `CHARTREUSE_URL` / `CHARTREUSE_SITE` only for a local test.
- **`public/r/` is generated.** The first deploy shipped 72 stale items from charts that had changed tier; rebuild it rather than editing it.
- **`docs/`, `content/` and `context/` never go public.** `export-oss.mjs` skips them; keep private strategy there, not in code comments.

## What real use showed

- **Dogfooding beats the test suite.** The first real video (2026-12-06) found five bugs in an afternoon: old Node, a down site giving "fetch failed", `CHARTREUSE_URL` not followed, `--unit` looking ignored, stray bridge dots on steep lines.
- **Exports drop controls.** A colour key kept only in toggle chips vanished from PNG and video; keys are drawn inside the chart (`seriesKey`) and a test enforces it.
- **Data is hostile.** A label like `<img onerror=…>` ran as HTML in tooltips and tables until 2026-12-07; escape every data string.
- **Charts built against one example break on any other.** 100 charts crashed or drew nonsense on other data; `qa/other-data/` fixtures and the grader now catch it.
- **Search needs whole words.** "call" matched inside "Callout" and misranked 4 of 5 agent answers.
- **A fresh agent finds the doc gaps.** A Codex agent adding `normal-qq` from the add-chart skill hit nine gaps, all fixed in the skill. Test docs on an agent that has never seen the repo.

## QA

- **Headless Playwright plus Jev** is the default visual check; spend no full-model tokens on routine browser QA. Jev needs no OK; report its cost.
- **Measure geometry in the page; ask Jev only about meaning, on crops.** Jev's answers flipped on whole frames.
- **Look at every render** in `qa/grades/<id>/`; a clean grade alone isn't done.

## Accounts and places

- Team, goals, scoreboard and inbox: `~/Neha/Devpod/chartreuse-hq` (private). The team skill is `chartreuse-team`.
- PostHog project 783802 (US Cloud); dashboards from `posthog/dashboards.json`.
- Never rename the `nehan-signup.workers.dev` subdomain: other Workers use it.
- npm account `neha-nupoor`; the name `chartreuse` was still unclaimed in the week of 2026-12-07.
