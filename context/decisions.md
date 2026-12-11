# Decision log

Newest first. Quotes are Neha's words. Fuller logs: `content/decisions.md` (product and design, with rejected alternatives) and `~/Neha/Devpod/chartreuse-hq/decisions.md` (team, launch, channels). This table keeps the ones that shape the code.

| Date | Decision | Why |
|---|---|---|
| 2026-12-10 | Production deploy, npm publish and making `n3n-labs/chartreuse` public are pre-approved for launch day, only after Neha approves the home page. Public posts under her name still need her OK each time. | She wants launch day hands-off; the home page stays her one gate. |
| 2026-12-09 | Public repos live in the GitHub org `n3n-labs`; Chartreuse's public copy is `n3n-labs/chartreuse`. | "Public repo should be in N3N labs going forward." |
| 2026-12-08 | Launch stays Show HN on Tue 2026-12-15; 12-22 only if the home page or the production redeploy isn't done by Sun 12-13. | "Aim for 15." |
| 2026-12-08 | The public repo and first npm publish wait until the website is set up. | She wants the site right first. |
| 2026-12-08 | Agents may act for her on reversible, free, private work, merging PRs included; they ask first for anything public or under her name, spending, deleting, production deploys, making a repo public, npm publish, and the home page. Hence `automerge.yml` and the by-hand `deploy.yml`. | "u can take actions on my behalf going fwd. add it to rule." |
| 2026-12-07 | All open source: all 202 charts free and MIT; no Pro tier, price, Buy, checkout, sponsor or payment wording anywhere. `get_code` serves every id. | She can't make money from it for now. Replaces the 2026-12-01 open-core plan. |
| 2026-12-07 | The CMO and CTO+CPO routines don't run on a schedule until launch. | "dont let cmos / ctos run automatically until we launch." |
| 2026-12-07 | 3-month goal to 2027-03-07: 500 charts made a week (half by agents), 10,000 GitHub stars, named in 7 of 10 AI answers. Registry installs count toward the north star, hence `functions/r/_middleware.js`. | "Chartreuse is the chart library AI agents reach for by default." |
| 2026-12-06 | Growth team of cloud routines (CEO, CTO+CPO, GTM, CMO) in `chartreuse-hq`; Neha directs and tests. | Grow stars and agent adoption weekly. |
| 2026-12-05 | Every new chart follows the add-chart skill and passes its grader. | "write a skill/instruction and a grader for addinf a new chart in the repo. This shoyld include all fixes all learnings etc." |
| 2026-12-05 | Callouts: 2–3 styles chosen per chart (label default, ring for crowded charts, arrow on request); only where a note names the proving mark. 80 callouts became 26. | "Do we need callout tips everywhere? I think we overindexed." |
| 2026-12-05 | Geometry owns placement checks; Jev judges only meaning, on crops. | Measured answers are exact and free; Jev flipped on whole frames. |
| 2026-12-05 | Charts take any data in their shape, key names free; users' data never gets the example's hints. | 100 charts only worked with their example; wrong words are worse than neutral ones. |
| 2026-12-05 | Studio previews in iPhone and MacBook frames; `/themes` retired into the Studio. | "Make phone screen in studio as well. Make it look like an iphone and macbook." |
| 2026-12-03 | Sound: no step sounds, at most ~3 sounds/s, quiet while drawing, mute per chart. | "Step sounds: no, we don't need them." |
| 2026-12-11 | Sound plays while charts draw again (entry swish, pops); still no step sounds, ~3/s cap, mute per chart. | "All the charts used to have a sound when they were rendering." |
| 2026-12-11 | Two sound sets only: Bold and Quiet (default: Bold an octave lower, gentler); paper roll in both. Soft removed; no wood, knock or low thump anywhere. | "Just remove the soft sound, keep it bold and quiet." |
| 2026-12-03 | Annotations are data (`meta.annotations`), not code; themes style the chart frame, not the app UI. | Agents and the Studio can set them; a theme shouldn't restyle the product. |
| 2026-12-03 | Find charts by pasting your data, in everyday words. | Labels should use "more day to day use words". |
| 2026-12-02 | Every chart labelled for mobile (`works` / `adapts` / `desktop`) under a strict rule; every chart follows the data's units. | Most viewing happens on phones; users chart their own numbers. |
| 2026-12-02 | Video rendered on the user's machine (Chromium + ffmpeg), no AI, no server; sound is synthesised in code and ambient (about -30 LUFS). | No cost, no tokens; sound supports a voice-over and never startles. |
| 2026-12-02 | PostHog cookieless with IP discarded; CLI telemetry on by default with an off switch. | Startup-grade tracking with no consent banner or personal data. |
| 2026-12-02 | Default look: Iroshizuku Soft on warm paper; Soft and Bold tones; papers as their own setting; fonts Geist (Bold), Inter Display, Hanken and Shantell Sans (Soft). | Her taste, kept readable (lines ≥3:1). |
| 2026-12-02 | Domain chartreuse.dev. | Plain name, cheap renewal. |
| 2026-12-02 | Founder mode: Claude decides build, design and tooling; stops at money, sign-ins, public or irreversible steps. | "You are the founder here, you do what's needed, I support you blindly." |
| 2026-12-01 | Real public data only, never Neha's own dataset; made-up data always labelled. | "Leave my dataset. use publicly available datasets." |
| 2026-12-01 | Group and filter by data type only; no style families or "niche" tag. | People choose by the data they have. |
| 2026-12-01 | Low admin wins: no servers, no support desk, set-once choices. | Her admin aversion beats her other wishes. |
| 2026-11-30 | Build a library like a UI kit, agent-first (llms.txt, catalogue, MCP, skill), named Chartreuse, coloured from Iroshizuku inks. | Charts for her posts and videos; "Make sure chartereuse is highly catered for agentic use." |
