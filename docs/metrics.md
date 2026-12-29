# Chartreuse metrics: the tracking plan

Track Chartreuse like a startup, with one store and no personal data (decisions of 2026-12-02).

- **One store:** PostHog Cloud (free tier) holds every event and every dashboard.
- **No cookies:** the site runs PostHog in cookieless mode (`cookieless_mode: "always"`), so there is no consent banner.
- **No PII:** no names, emails, IP addresses kept, file paths, data or tokens in any event. Buyer emails stay in Polar.
- **Anonymous CLI and MCP telemetry**, on by default, off with `CHARTREUSE_TELEMETRY=0`.
- **Internal traffic is never sent:**
  - the site on `localhost`, `127.0.0.1` or `*.localhost`;
  - a browser that once opened any page with `?internal=1` (`?internal=0` undoes it);
  - the CLI with `CHARTREUSE_INTERNAL=1`.
  - Neha's real use in her posts is tagged instead: `CHARTREUSE_VIA=n3n` counts as **own use**, kept apart from the north star.

## North star

**Charts made per week, by people and agents:** `chart.installed` + `render.completed` + successful `mcp.tool_called` where `tool = get_code` + `registry.fetched` (a chart's registry item fetched by anything but a browser, mostly `npx shadcn add <url>` and agents). Own use is excluded, and so are Pro charts asked for without access. **By agents** = every `mcp.tool_called`, CLI events with `invoked_by_agent`, and `registry.fetched` with `client = ai_agent`; registry fetches from shadcn or node can't tell a person from an agent, so the agent share is a floor.

It counts the moment a chart leaves the site and lands in someone's project, video or agent. Visits and stars feed it; revenue follows it.

## Events

Names are `object.action`, snake_case. **Bold** properties are required; the rest are sent when they apply. Strings are cut to 100 characters on the site. In the CLI they must be short slugs (no `/`, spaces or `@`) or they become `"other"`.

### Where each event comes from

| Source | Code | distinct_id |
|---|---|---|
| Site | `src/lib/track.ts` (PostHog JS, cookieless) | PostHog's daily anonymous hash (one visit, one day) |
| CLI | `cli/telemetry.mjs`, hooked once in `cli/chartreuse.mjs` | random machine id in `~/.config/chartreuse/id` |
| MCP server | `instrumentMcp()` in `cli/telemetry.mjs`, called once in `mcp/server.ts` | same machine id |
| Daily sync | `scripts/metrics-sync.mjs` (GitHub Action) | `chartreuse-metrics-sync`, or `order_<hash>` for orders |

Every CLI and MCP event also carries:

- **`cli_version`**, **`os`** (macos, linux, windows, other), **`node_major`**, **`is_first_run`**;
- **`via`** (`direct`, `mcp`, `skill`, `n3n` or any tag from `--via` / `CHARTREUSE_VIA`);
- `ref` (from `CHARTREUSE_REF`, a slug of at most 40 characters: which docs recipe set the server up, e.g. `recipe-vercel-ai-sdk`; absent otherwise);
- `agent` (`claude_code`, `github_copilot`, `opencode`, `codex`, `gemini_cli`, `cursor`, found in the environment);
- **`invoked_by_agent`** and **`own_use`**.

They are sent with `$process_person_profile: false` and `$geoip_disable: true`.

Every site event carries these, registered once per visit:

- `referrer_domain` and `referrer_kind` (`ai_assistant`, `search`, `social`, `github`, `npm`, `watermark`, `campaign`, `direct`, `internal`, `other`);
- `ai_assistant` (`chatgpt`, `claude`, `perplexity`, `gemini`, `copilot`, `deepseek`, …);
- `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`;
- `landing_path`.

### Acquisition

| Event | Where | Properties |
|---|---|---|
| `$pageview` (PostHog) | every route change | `$current_url`, `$referring_domain`, plus the visit properties above |
| `$pageleave` (PostHog) | leaving a page | time on page |
| `snapshot.daily` `source=npm` | daily sync | **`package`**, **`downloads_day`**, `downloads_7d` |
| `snapshot.daily` `source=github` | daily sync | **`repo`**, **`stars`**, **`forks`**, `watchers`, `open_issues`, `views_day`, `view_uniques_day`, `views_14d`, `view_uniques_14d`, `clones_day`, `clone_uniques_day`, `clones_14d` |
| `snapshot.daily` `source=github_referrer` | daily sync, one per referrer | **`referrer`**, **`count_14d`**, **`uniques_14d`** |
| `snapshot.daily` `source=github_path` | daily sync, top 10 | **`path`**, **`count_14d`**, **`uniques_14d`** |

AI-assistant referrers:

- a visit counts as `ai_assistant` when the referrer is chatgpt.com, chat.openai.com, claude.ai, perplexity.ai, gemini.google.com, copilot.microsoft.com, chat.deepseek.com, you.com, phind.com, meta.ai or grok.com;
- it also counts when `utm_source` names one of them (ChatGPT adds `utm_source=chatgpt.com` to the links it cites).

Not built yet:

- **AI crawler hits:** read from Cloudflare (Security › Bots, or AI Audit) once the site is on Cloudflare; robots.txt already allows them.
- **Directory installs** (Smithery, Glama, skills.sh): those directories have no API, so they show up as `via`/`mcp_client` on `mcp.tool_called` and as referrers.

### Activation

| Event | Where | Properties |
|---|---|---|
| `search.performed` | Home search, once typing pauses 1.2 s, final query only | **`query`** (lower case, ≤100 chars: product signal), **`query_length`**, **`result_count`**, **`zero_result`**, `matched_family` (data type of the top result), `top_chart_id`, `top_tier`, `top_why` |
| `chart.viewed` | a chart's own page (`/charts/<id>`) | **`chart_id`**, **`family`**, **`tier`** |
| `chart.not_found` | `/charts/<id>` with an unknown id | **`chart_id`** |
| `chart.interacted` | any chart frame or card, once per kind per chart per page | **`chart_id`**, **`action`** (`select_mark`, `scrub`, `read_aloud`, `replay`, `details_opened`), **`page`** |
| `chart.played` | the Play button (each press) | **`chart_id`**, **`page`** |
| `code.copied` | "npx chartreuse@0.1.6 add …" copied on a chart page or /pricing | **`chart_id`**, **`tier`**, **`surface`** (`chart_page`, `pricing`) |
| `theme.changed` | the site's look changes (theme, tone, paper, pattern, dark/light) | **`theme`**, **`tone`**, **`paper`**, **`pattern`**, **`mode`** |
| `sound.toggled` | the Sound button | **`on`** |
| first install / render | `chart.installed` / `render.completed` with `is_first_run`, or PostHog's "first time for user" maths | see Usage |

Chart interactions are read from the DOM in `track.ts` (by class names: `article.cr-card`, `article.cr-frame`, `.cr-viz`, `.cr-bar`, `details.cr-fold`, `a.cr-pro`), so `ChartFrame.tsx` holds no tracking code. If those classes or the button labels ("▶ Play", "Read aloud", "Replay …") change, update `track.ts`.

### Usage (CLI and MCP)

| Event | Where | Properties |
|---|---|---|
| `cli.command_run` | every CLI command | **`command`** (`list`, `add`, `render`, `theme`, `mcp`, `help`), **`success`**, **`duration_ms`**, **`exit_code`**, `chart_ids`, `chart_count`, `error_class`, `format`, `size`, `tone`, `paper`, `pattern`, `mode`, `theme` (preset name, or `file` for a path), `theme_kind` |
| `chart.installed` | `chartreuse add`, per chart written | **`chart_id`**, **`tier`** |
| `registry.fetched` | the site (`functions/r/_middleware.js`), each GET of `/r/<id>.json` except `index` and `core` | **`item`**, **`client`** (`shadcn`, `ai_agent`, `node`, `script`, `browser`, `internal`, `other`, from the user agent); a random id per fetch, no IP or person |
| `ai.crawled` | the site (`functions/_middleware.js`), each GET of a page or agent file whose user agent names a known AI bot (list in the file); static assets skip it (`public/_routes.json`). Not part of charts made; it is the AEO crawler signal | **`bot`** (e.g. `ClaudeBot`, `ChatGPT-User`), **`operator`**, **`bot_kind`** (`crawler`, `search`, `assistant` = fetched live for a person's question), **`path`**, **`path_kind`** (`llms_txt`, `markdown`, `registry`, `json`, `docs`, `chart_page`, `answer_page`, `home`, `other`), **`status`**; a random id per request, no IP or person |
| `chart.install_blocked` | `chartreuse add` of a chart it couldn't install | **`chart_id`**, **`tier`**, **`reason`** (`no_github_login`, `no_pro_access`, `error`) |
| `render.completed` / `render.failed` | `chartreuse render` | **`chart_id`**, **`duration_ms`**, `format`, `size`, `theme`, `tone`, `paper`, `pattern`, `mode`, `error_class` |
| `theme.built` | `chartreuse theme --preset` / `--from` | **`theme_kind`** (`preset`, `brand`), **`success`**, `theme`, `tone`, `paper`, `pattern`, `error_class` (`checks_or_pro` when checks failed or Pro was missing) |
| `mcp.tool_called` | every MCP tool call | **`tool`**, **`success`**, **`duration_ms`**, `chart_id`, `result_count` and `top_chart_id` (suggest_charts), **`pro_without_access`** (get_code on a Pro chart with no Pro login: **the Pro demand signal**), `error_class`, `mcp_client`, `mcp_client_version`, `via`, **`source`** (`stdio` for `npx chartreuse@0.1.6 mcp`, `remote` for https://chartreuse.dev/mcp, `ai-sdk` for `chartreuse/ai-sdk`, `langchain` for `chartreuse/langchain`). The remote server sends tool, chart_id, success, duration_ms, error_class and `mcp_client` (from the client's initialize call, else the first word of its User-Agent), and sends nothing for our own tests: a request with `x-chartreuse-internal: 1` or to any host but chartreuse.dev. Stdio sends nothing from a source checkout, CI or `CHARTREUSE_INTERNAL=1`. |

Error classes:

- `pro_required`, `unknown_chart`, `missing_file`, `bad_data`, `bad_option`, `ffmpeg`, `browser`, `network`;
- `exit_code` (the command set a failing exit code);
- `unknown`.

Error messages are never sent.

### Conversion funnel

1. **`pricing.viewed`** (site) with `checkout_open`.
2. **`checkout.clicked`** (site) with **`plan`**, **`price_usd`** and **`checkout_ref`**.
   - The click also adds `reference_id=<checkout_ref>`, `utm_source`, `utm_medium`, `utm_campaign` and `utm_content` (the referrer kind) to the Polar checkout link.
   - Polar saves them in the order's metadata.
3. **`order.paid`** (daily sync from Polar), one per order, at its `created_at`:
   - **`order`** (a hash of Polar's order id), `product`, **`currency`** and **`country`** (billing, 2 letters);
   - **`gross_cents`**, **`net_cents`**, `tax_cents`, `fee_cents` and `refunded_cents`;
   - **`utm_source`**, `utm_medium`, `utm_campaign`, `utm_content` and `checkout_ref`.
4. **Repo invite accepted:** `snapshot.daily` with `source=github_pro` gives **`collaborators`** (accepted) and `pending_invites` on the private Pro repo, as counts.
5. **First Pro install:** `chart.installed` with `tier=pro`, first time per machine.

Why orders are matched by source and not by person:

- in cookieless mode the site's distinct id is a server-side hash, not a value the page can pass on;
- so the Buy link carries a random `checkout_ref` and the visit's source instead;
- a sale is joined to its click by `checkout_ref` (and grouped by `utm_source`), never by person.

### Revenue

From Polar, as `order.paid` and `order.refunded` (the same properties, at the refund time). The dashboards break it down:

- gross, net, Polar's fee and refunds;
- by country;
- by source (`utm_source`).

Amounts are in cents of the order currency (USD).

### Retention

- **Weekly active machines:** unique machine ids on `cli.command_run` and `mcp.tool_called`, per week.
- **First runs (the installs goal):** machines whose first event is `cli.command_run`, `mcp.tool_called`, `chart.installed` or `render.completed`, leaving out `own_use` and **every `via = remote` event**: the remote server makes a new random id for each call (it keeps no sessions), so each remote call would look like a new machine. Count remote calls on their own, as calls.
- **Returning machines:** PostHog retention on `cli.command_run`, first time, then each week.
- **Returning visitors** cannot be measured beyond one day in cookieless mode, because the hash resets daily. This is the price of having no banner.
  - Use `referrer_kind = direct` visits and `/m` visits as a proxy.

### Referral and virality

- **Watermark short link:** free renders carry "Made with Chartreuse".
  - `/m` redirects to `/?utm_source=watermark&utm_medium=render&utm_campaign=made_with_chartreuse`, through Cloudflare `public/_redirects`, with a React route as fallback.
  - Visits show as `referrer_kind = watermark`.
  - **To do in render (not this branch):** print the short link in the mark (`<domain>/m`) once the domain is known.
- **Shares from posts:** use UTM tags on every link Neha posts (`utm_source=x`, `utm_source=substack`, `utm_source=hn`).
- **GitHub referrers:** `snapshot.daily` with `source=github_referrer`.

### Health

| Event | Where | Properties |
|---|---|---|
| `render.failed` | CLI | as above; failure rate = failed / (completed + failed) |
| `cli.command_run` with `success=false` | CLI | `error_class` |
| `mcp.tool_called` with `success=false` | MCP | `error_class` |
| `$exception` (PostHog) | site JS errors (`capture_exceptions: true`) | stack, message (from our own code, no user data) |
| `$web_vitals` (PostHog) | site | `$web_vitals_LCP_value`, `$web_vitals_INP_value`, `$web_vitals_CLS_value`, `$web_vitals_FCP_value` |

### Own use

`CHARTREUSE_VIA=n3n` (or `--via n3n`) when Neha makes charts for her posts and videos. It sets `own_use: true`, which every north-star and usage insight excludes, and the "Own use (n3n)" insight counts it. The launch target is 6 or more charts in her posts and videos within 90 days.

### Content gaps

- **Zero-result searches:** `search.performed` with `zero_result = true`, broken down by `query`. These are the charts or words people expect and don't find.
- **Unknown chart ids** asked for by agents: `mcp.tool_called` with `error_class = unknown_chart`.

## Dashboards

`posthog/dashboards.json` holds them as code: 10 dashboards and 67 insights, each a PostHog query.

| Dashboard | Shows |
|---|---|
| **Overview** | north star per week (line, and this week as one number), unique visitors, installs and renders, net revenue by month, GitHub stars, npm downloads |
| **Acquisition** | visitors by referrer kind, AI assistants (by assistant), top referring domains, campaigns, landing pages, watermark visits, GitHub views and referrers, npm downloads, stars and forks |
| **Activation funnel** | visit → search → chart page → code copied (same day); searches and zero-result searches; searches by matched data type; views/plays/interactions; interactions by kind; first CLI runs; first install or render per machine |
| **Conversion funnel** | pricing → checkout click; the weekly steps through order.paid and first Pro install; Pro repo accepted and pending invites; orders by source; checkout clicks by referrer kind; gross/net/fees/refunds; net revenue by country and by source |
| **Usage** | top charts installed and rendered, render sizes, themes in renders, themes built, site look changes, CLI commands, MCP tools, own use |
| **Agents share** | charts made by agents vs people, CLI runs by `via`, by detected agent, MCP clients, machines using MCP per week |
| **Retention** | CLI and MCP machines returning weekly, weekly active machines, returning vs new machines |
| **Health** | render failure rate and classes, CLI errors, MCP tool errors, site JS errors, web vitals (p90), render duration, unknown chart pages |
| **Content gaps** | zero-result queries, zero-result share, top searches, unknown chart ids from agents |
| **Pro demand** | Pro code asked for without access (MCP), Pro installs blocked (CLI), Pro badge clicks, most viewed Pro charts, all four over time |

## Telemetry rules (CLI and MCP)

- **On by default.** Off with:
  - `CHARTREUSE_TELEMETRY=0` (or `false`, `off`, `no`);
  - `DO_NOT_TRACK=1`;
  - `CI=true`;
  - `CHARTREUSE_INTERNAL=1`;
  - a file at `~/.config/chartreuse/internal` (our own machines, for good: `mkdir -p ~/.config/chartreuse && touch ~/.config/chartreuse/internal`; from 0.1.6);
  - or while the key is still the placeholder `phc_REPLACE`.
- **First run:** a two-line notice on stderr, printed once, when `~/.config/chartreuse/id` is made.
- **Sent only:** the allow-list in `cli/telemetry.mjs` (`ALLOWED`). Every string value must match a short slug pattern, so a path, sentence, email or token can't pass.
  - The `--theme` flag becomes `file` when it is a path.
  - Errors become a class.
  - The MCP `need` text and data samples are never sent.
- **Never blocks:**
  - one POST to `<host>/batch/` with a 1.5 s timeout;
  - if that fails (offline, a sandbox without network, a slow first connection), the events wait in `~/.config/chartreuse/pending.json` (at most 100, none older than 7 days) and go with the next send; nothing is kept while telemetry is off;
  - errors are swallowed;
  - the MCP server doesn't wait for it at all.
- **Override:** `CHARTREUSE_POSTHOG_KEY` and `CHARTREUSE_POSTHOG_HOST` (for tests, or EU hosting).
- **Skill:** the agent skill passes `--via skill` (or sets `CHARTREUSE_VIA=skill`). The MCP server tags itself `mcp`.

## Setup checklist for Neha (about 20 minutes, once)

### 1. PostHog project (3 minutes)

1. Sign up at **posthog.com** → choose **US Cloud** (or EU; then use the `eu.` hosts below).
2. Create a project named **Chartreuse**.
3. **Settings › Project › General:** copy the **Project API key** (`phc_…`) and the **Project ID** (a number).
4. **Settings › Project › Web analytics / Product analytics:** turn on **Cookieless server hash mode**. Without it, cookieless events are dropped.
5. **Settings › Project › General › IP data capture:** turn on **Discard client IP data**.
6. **Settings › Project › Autocapture & heatmaps:** leave Autocapture off. Turn on **Web vitals autocapture** and **Exception autocapture**. Session replay stays off.
7. Free tier: 1M events a month. Under **Billing**, set a **billing limit of $0** so it can never charge.

### 2. The keys in the build (2 minutes)

| Where | Name | Value |
|---|---|---|
| Cloudflare Pages/Workers build env (or `.env.production`) | `VITE_POSTHOG_KEY` | the `phc_…` key |
| same | `VITE_POSTHOG_HOST` | `https://us.i.posthog.com` (or `https://eu.i.posthog.com`) |
| same | `VITE_POLAR_CHECKOUT` | the Polar checkout link (already planned) |
| `cli/telemetry.mjs` | the `POSTHOG_KEY` constant | replace `phc_REPLACE` with the same `phc_…` key before `npm publish` (the key is write-only and public by design) |

### 3. GitHub secrets for the daily sync (5 minutes)

On the public **chartreuse** repo: **Settings › Secrets and variables › Actions › New repository secret**:

- **`POSTHOG_KEY`**: the `phc_…` key.
- **`METRICS_GH_TOKEN`**: a fine-grained personal access token.
  - Make it at **GitHub › Settings › Developer settings › Fine-grained tokens**.
  - Repository access: **chartreuse** and **chartreuse-pro**.
  - Permissions: **Administration: Read** (traffic and invitations) and **Metadata: Read**.
  - Expiry: 1 year; put a reminder in the calendar.
- **`POLAR_TOKEN`**: in **Polar › Settings › Developers**, an organization access token with the **orders:read** scope.
- Variable (optional; skip for US Cloud): **Settings › Secrets and variables › Actions › Variables**, `POSTHOG_HOST` = `https://eu.i.posthog.com`.

Then **Actions › metrics › Run workflow** once, and check that the log says `sent N events: 200`.

### 4. Dashboards, once (3 minutes)

1. **PostHog › Settings › User › Personal API keys › Create**.
   - Scopes: **Dashboard: Write**, **Insight: Write**, **Project: Read**.
   - Limit it to the Chartreuse project.
2. In the repo:

   ```bash
   POSTHOG_PERSONAL_API_KEY=phx_… POSTHOG_PROJECT_ID=12345 node scripts/posthog-dashboards.mjs --dry-run   # the list
   POSTHOG_PERSONAL_API_KEY=phx_… POSTHOG_PROJECT_ID=12345 node scripts/posthog-dashboards.mjs             # creates them
   ```

   EU: add `POSTHOG_APP_HOST=https://eu.posthog.com`.
3. Delete the personal API key afterwards.
4. Pin **Overview** in PostHog's sidebar.

### 5. Your own browsers (1 minute)

Open `https://<domain>/?internal=1` once in each browser and on your phone. Those visits are then never counted.

For your own posts, run the CLI with `CHARTREUSE_VIA=n3n`. For CLI testing, use `CHARTREUSE_INTERNAL=1`.

### 6. Polar checkout link (part of the Polar setup)

Nothing extra. The site adds `reference_id` and `utm_*` to the link, and Polar keeps them on the order.

## Sources outside PostHog

| Source | How | Needs |
|---|---|---|
| npm downloads | `api.npmjs.org/downloads/point/<day>/chartreuse` | nothing |
| GitHub stars, forks, watchers | `api.github.com/repos/<repo>` | nothing (token raises the rate limit) |
| GitHub traffic: views, clones, referrers, paths | `/repos/<repo>/traffic/*` (14 days kept by GitHub, so the daily sync is the archive) | `METRICS_GH_TOKEN` |
| Pro repo invites | `/repos/<pro>/collaborators`, `/repos/<pro>/invitations` (counts only) | `METRICS_GH_TOKEN` |
| Polar orders and refunds | `api.polar.sh/v1/orders/` (last 35 days each run, so refunds are caught; uuids make reruns safe) | `POLAR_TOKEN` |
| AI crawler hits | Cloudflare dashboard (later) | the Cloudflare zone |

Try the sync without secrets: `node scripts/metrics-sync.mjs --dry-run`. Add `--package d3 --repo d3/d3` to see real numbers before Chartreuse is published.

## Homepage installation measurement

The primary measure is weekly reported chart installs, excluding tagged own use. Track distinct CLI IDs alongside event counts. The Chartreuse installs dashboard separates those numbers from browser actions. A CLI ID represents an installation of the tool and can change. Never join a browser identifier to a machine.

- The selected chart determines the command. Displayed install commands carry no `--via` tag (removed 14 Dec: an unexplained flag reads as tracking on HN), so site installs count as `via: direct`; use the site's `install.copied` events for which surface was copied. Older `home`, `card`, `chart-page` and `home-agent` tags may still appear in history.
- `chart.installed` counts one chart when add writes at least one of its files. Overwrites count. Older releases including 0.1.1 can count an add that kept every file. Opted-out installs cannot be counted.
- `install.copied`, `agent_prompt.copied` and `code.copied` indicate successful clipboard writes. `clipboard.failed` indicates that the manual fallback was shown. MCP or skill setup copies do not confirm chart installation.
- `showcase.selected`, `showcase.sound_changed`, `showcase.replayed` and `showcase.data_started` describe demo use. `studio.recommendations_shown` reports the chart ID, match count and whether the current chart fits. `studio.recommendation_opened` records the selected chart ID and surface. Keep pasted text, filenames, row values and headers out of events.

The film sends `video.played` and `video.completed`. Track intent with `video.studio_opened` and `video.download_clicked` by format. Studio reports `studio.copied` with the type of item, chart and format only. Neither a download click nor copying a command proves a completed render.
