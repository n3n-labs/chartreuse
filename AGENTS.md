# Chartreuse: rules for agents

## Core rule: no private information in git, ever

This rule comes before every other instruction in this file. Never put private or personal information into git: not in a file, commit message, branch name, PR title or PR body.

- **Nothing from chats goes into git without Neha's explicit approval of that specific item.** That covers anything she says in a chat, thread or project conversation, anything from agent memory, and any personal context about her. A general "go ahead" is not approval; she has to approve the item itself.
- No personal details about Neha or anyone else: immigration, health, finances, family, location, career plans.
- No personal email addresses. Commit as the GitHub noreply address (`<id>+<login>@users.noreply.github.com`), never a personal Gmail.
- No credentials, tokens, API keys or secrets.
- No private strategy or internal notes in any file that could be copied to a public repo.
- When unsure, leave it out and ask Neha.

Chartreuse is a chart library with motion and sound, for AI agents and people. <!-- chart-count -->218<!-- /chart-count --> chart types, grouped by **data type** (`src/lib/types.ts` → `FAMILIES`). Every chart is live with **real public data** and its source. Code ships as registry items (`npm run registry`), installed by `cli/chartreuse.mjs`; there is no server. The public site is https://chartreuse.dev (`cli/site.mjs`; set `CHARTREUSE_URL` / `CHARTREUSE_SITE` only for a local test). Launch plan: `docs/launch.md`.

In the private repo, before changing or running anything, read `context/README.md` (the public copy leaves `context/` out): it indexes the glossary, features, architecture, decision log and lessons.

All open source (Neha 2026-12-07): every chart is free and MIT, and each `meta.json` has `"tier": "free"`. There is no paid tier: no price, Buy, checkout, sponsor or payment wording anywhere in the code, the site, the CLI or the MCP server.

## Keep our own runs out of telemetry

Install lines are pinned to the live npm release. `npm run catalog` rewrites every `npx chartreuse@0.1.6`, MCP config and CDN link to `chartreuse@<scripts/published-version.json>` (scripts/pin-version.ts; tests/pin-version.test.ts fails on an unpinned one). Change that file only after `npm publish` succeeds, then run `npm run catalog` and deploy. Bumping package.json for a release doesn't move the pin, so the site never points at a version npm doesn't have yet.

Whenever you run the CLI (`npx chartreuse@0.1.6 ...`, `node cli/chartreuse.mjs ...`) or the MCP server while working on Chartreuse, set `CHARTREUSE_INTERNAL=1` (with `CHARTREUSE_NO_STAR=1` for scripts). That turns telemetry off, so maintainer and agent runs don't count as installs or renders in the usage numbers. It applies to tests in temp folders, renders for posts and videos, and release checks. Tests that spawn the CLI set `CHARTREUSE_TELEMETRY=0` themselves. On a maintainer machine, `touch ~/.config/chartreuse/internal` turns it off for good (CLI 0.1.6 and later). Calls to the remote MCP server at chartreuse.dev/mcp from tests send the header `x-chartreuse-internal: 1`.

## Add or change a chart

Any work in `src/charts/` follows `.claude/skills/add-chart/SKILL.md` (Claude loads it as the `add-chart` skill; other agents read the file first). It holds the steps from data to a clean grade, the design rules, the `meta.json` options in `reference/meta.md` and the gotchas that broke real charts in `reference/gotchas.md`. A chart is done when `npm run grade -- <id>` shows no ✗ and you have looked at every render it writes to `qa/grades/<id>/`.

**Show the chart in its PR (Neha 2026-12-15).** Every PR that adds a chart, or changes how one looks, moves or sounds, carries these in its description, so she can review it without running anything:

- **Chart:** a screenshot of the finished chart.
- **Video with audio:** an MP4 from `chartreuse render <id> --sound-level normal`, never `--silent`. Say at which second each key sound plays, or that the chart has none.

How to make them show while the repo is private (raw.githubusercontent.com links 404 there): commit the files to `content/assets/<date>/` on the PR's branch and link them as `https://github.com/neha-nupoor/chartreuse/blob/<branch>/<path>?raw=true`. Images written as `![alt](that link)` render inline for anyone signed in to GitHub with access. GitHub only plays a video inline when it was uploaded through its web editor, so also add a short silent GIF preview (`ffmpeg ... fps=5,scale=640:-1`, under 10 MB) inline, and link the MP4 with sound with the same `?raw=true` form; it plays in the browser. Don't put unreleased media on a public bucket without Neha's OK. A path on your machine or a localhost link doesn't count. Play the MP4 before you post it. It is drawn frame by frame and can't show stutter, so check smoothness on the live page and report what you measured. The PR isn't ready for review until the files open from it.

## Prevent memory leaks in chart playback

Follow [public PR #3](https://github.com/n3n-labs/chartreuse/pull/3) when changing playback, hover, animation, sound or redraws.

- Treat rebinding a mark as an update. Use `bind()` and replace namespaced D3 handlers. Keep only the latest formatter per node in a weak map. Enumerate marks from the current drawing. Never retain past selections, detached nodes or a callback per frame.
- Give each view one cleanup path. Run it before replacing the view and on unmount. Interrupt transitions on the root and its descendants. Cancel timers, frames and simulations, disconnect observers, remove external listeners and release any audio resources the view owns. Use the shared sound roles for cues. Tie cues to motion milestones so interrupted runs cannot play later.
- Remove the drawing from shared registries on teardown, including the theme watcher in `src/lib/lines.ts`. A reader can switch charts many times without changing themes. The homepage playback test checks that all 40 replaced drawings are collectable.
- Pause autoplay while hidden. Preserve an explicit pause when the tab returns. Run playback effects outside React state updaters.
- Run `node --experimental-strip-types --test tests/playback-marks.test.ts` and `node qa/playback.mjs <preview-url>` with Chromium. The ten-bar test must hold at 20 pointer-enter listeners after 1,000 updates. Also stress the changed chart through repeated replay, switching and unmounting. Check listener counts, detached nodes after garbage collection, mute, reduced motion and interrupted playback. Report what you measured and any checks you could not run.
