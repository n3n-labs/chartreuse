# Log

Newest first. Backfilled on 2026-12-02 from the build sessions of 2026-11-30 to 2026-12-02, and on 2026-12-05 for 2–3 December from commits and dated quotes (skill: content-log). 4 December: no Chartreuse work.

## 2026-12-13 · Ten bars, 10,010 hover listeners

Two Chartreuse tabs showed about 5 GB combined in macOS, including compressed memory. They had been open for days. That prompted a smaller question. If ten bars keep changing rank, how many times should the browser respond when the pointer reaches a bar?

The chart drew ten bars but kept adding hover callbacks and saving old marks. In a controlled test with ten reused bars, 1,000 updates left 10,010 pointer-enter listeners. The fix keeps 20, one for the tooltip and one for motion on each bar. The chart also releases old label formatters and stops the playback clock while hidden.

A separate browser check moved the real slider back through 75 years. The ten bars left on screen had 658 listeners on the old site and 20 in the fixed build. Hover, click, touch, play, pause, sound and mute still worked. Counting callbacks showed a problem a screenshot could never show.

Evidence in `tests/playback-marks.test.ts` and `qa/playback.mjs`. The browser count before the fix depends on which bars exit. The listener counts measure the bug directly. The 5 GB observation is context only. We did not measure how much of that memory the bug caused.

## 2026-12-11 · Icon quadrant: every point a small icon with its name hand-written beside it
What happened: a new chart, `quadrant-icons`, from Neha's ask for a quadrant where each point is an icon instead of a dot. Example: 18 foods by land and greenhouse gases per kilogram (Poore and Nemecek 2018 via Our World in Data). Finding: only animal foods, coffee and chocolate are heavy on both; rice and farmed prawns emit a lot from little land; nuts and milk are the reverse. Icons are 17 Lucide shapes copied as plain SVG into the chart (ISC credit), not the Lucide package, since a chart installs as one plain d3 file; a row can also carry its own SVG, cleaned to the seven shape elements with numbers only. Names are hand-written (the theme's `--f-hand`, Shantell Sans), measured in that font, and never hidden up to 30 items: right of the icon, else left, nudged, then shortened.
Bug: the chart registry ships only a chart's index.ts, so a separate icons.ts would have been missing after `npx chartreuse add`; the icons live in index.ts. Icons that covered each other are eased apart a little, with a hair line back to the true point.
Numbers: grade ✗ 0, △ 1 (the SVG allow-list reads as a "fixed list of names") · 320/375/430/1280 light and dark: 0 overlapping labels, smallest label 11.5 CSS px, tap targets 36 px, no sideways scroll · `npm test` 213/213.
Angles: "Charts with icons, without an icon library: 17 shapes copied as plain SVG." / "Every label stays: right, left, nudged, shortened, never hidden."
Media: `content/assets/2026-12-11/quadrant-icons-beside-references.png` (dumbbell, archipelago, then this) · `content/assets/2026-12-11/quadrant-icons-375-light.png`.

## 2026-12-11 · Motion design for sound: one sound per motion, chosen by how the chart moves
What happened: a long evening of Neha listening chart by chart, which turned into a method. (1) Sound must be the motion's sound: one voice that lasts exactly as long as the chart draws and is loudest where most marks move. Every chart's entry is read straight from its d3 transitions (each mark's delay, duration and ease), so no chart had to be rewritten. (2) The sound depends on which way it moves. Rolling grit was her favourite until she heard it on lines and bars ("not sounding good"); it now plays only on flows and woven textures (Sankey, alluvial, data weave, data quilt, warming stripes). Things that grow upwards (callout, contour lines, streamgraph) climb a five-note scale in soft plucks. Things that pop in (chord, circle packing, scatter) get a few loose plucks from the same scale. Lines and bars drawn left to right walk up the scale (Chord A). Round charts get three soft strums. Several series drawn one after another get one two-note pluck as the last lands, not one whoosh each (the cumulative distribution whooshed three times). Physics charts keep their impacts as things land. 28 charts are silent on purpose: ones that move on their own all the time, ones you drive yourself, text and tables, and maps whose colours only fade in. (3) Four charts became the reference: callout, contour lines, chord and circle packing. Each chart got a row in a table (layout, sound before, sound after, why) and the choice lives in its meta.json (`motionDir`). The Studio now has a Motion sound picker, saved with the look.
Mistakes worth telling: "quiet while drawing" (a gate meant to stop noise) silenced every chart's entry sound, so the site felt dead; she noticed ("all the charts used to have a sound"). A generic closing "done" chime on every chart got old fast ("Done is not good"). The Quiet set dropped soft impacts, which silently removed bubble pit's falling sound. A whoosh started loud and died early; she wanted it "almost inaudible initially, more towards the end". And every filled shape had been outlined in the page colour since day one, a black line in dark mode that nobody saw until she did.
Bug: labels in narrow cards on a laptop shrank to about 6 px (only phones got the 11 px floor); now any card under 560 px keeps text at 11 px or more.
Numbers: 214 charts in the table · 190 given an explicit sound · 28 silent · 105 charts lost their dark outlines · `npm test` 117/117 · 0 of 202 charts blank or erroring after the change.
Angles: "My charts used to whoosh. Now they sound like how they move." / "Rolling is great for a river and terrible for a line chart." / "28 of my charts are silent on purpose."
Media: the full sound table (`content/assets/2026-12-11/sound-for-every-chart.md`), stacked area before/after (`content/assets/2026-12-11/`).

## 2026-12-11 · Sound that moves with the chart
What happened: Neha's sound notes, one evening. The Soft set went (she disliked every version, especially anything wooden), leaving Bold and Quiet, and Quiet became Bold an octave lower and gentler. She then noticed the real problem: "the sound is not correlated with motion". It played once at the start and was over while the chart kept drawing. Four charts now carry a sound that lasts exactly as long as their motion and follows it: Sankey's paper unrolls with the ribbons, loudest mid-sweep; sorted bars rustle while bars are still growing; the highlight line gets a pen scratch whose pitch follows the line; the calendar quilt rustles as the days fill in, brighter on busy days. The finishing swell across the marks, dropped on 2 December with the Toy box, came back with a closing sound. Chart cards stopped flickering: the readout under the source keeps one height.

## 2026-12-10 · Five charts for agent runs, and an impulse along a thread
What happened: Neha liked the agent network chart and asked for more. Five new charts, each defined by its data type so any data of that shape fits, with AI agents as the example: a task graph (a dependency graph whose critical path is lit as a glowing thread, with orbs running down it as tasks finish), run strips (one thin row per run, one cell per step), a context-window budget (what fills the prompt call by call, against the limit), a cluster map (labelled hulls round an embedding) and a signal flow (a process map drawn as thin threads with glowing orbs flowing as often as each hand-off happened, the look Neha asked for). Three use every published ChatDev run (57 runs, Apache-2.0); the task graph and cluster map use labelled sample data, because no public dataset publishes agent plans with durations or request embeddings.
Findings: ChatDev runs whose tests never passed took 25 steps on average, against 16 for runs that passed; two in five of one run's 148,123 tokens were the app's own code, sent again with every GPT-4 call; review and fix passed work back and forth 451 times, 45% of all 1,010 hand-offs.
Numbers: 202 to 210 charts (with the network, waterfall and sequence charts) · grade ✗ 0 △ 0 on all five · `npm test` 122/122.
Angles: "Half the tokens an agent spends can be the same code, sent again." / "Agents loop. Here is the loop, glowing."

## 2026-12-10 · A world map drawn like an atlas, lighting up as solar spreads
What happened: Neha asked for one map of the real world in the style of the fantasy map, with motion carrying the data, and real-world colours. The spread atlas (spread-atlas) draws the world (world-atlas outlines, Equal Earth) as an illustrated atlas: blue sea with small waves and pale shallows along every coast, forest green by latitude, sand for mostly-desert countries, ice at the poles, dashed borders, ocean names in spaced italics, a compass rose and the year in the South Pacific. Only one ink carries data: a country turns orange the year its value crosses a line (hints.mark), deeper at twice and four times it, and each new one sends out a single glowing ring. Under the map, a big count and one bar per year. Example: solar's share of each country's electricity, 2000–2024 (OWID energy data, CC BY 4.0). In 2010 no country got 5% from solar; by 2024, 79 did, Chile, Spain, Hungary and Namibia past 20%.
Bug: the 'no data' fallback mark gave tiers of 100% and 200% on a share; tiers now stop at what the data reaches.
Numbers: 213 countries, 25 years · grade ✗ 0 △ 1 (a fixed list of desert countries for the base map's sand, not data).
Angles: "Watch solar power light up the world, one country a year." / "A fantasy-map look for real data."
Media: light landscape render (`content/assets/2026-12-10/spread-atlas-light.png`).

## 2026-12-10 · Five subagents, recorded: a delegation tree and activity lanes
What happened: two charts for agent swarms, both from one real run of our own. The agent building them spawned five research subagents at once on this repo and logged every shell command they ran (27, with start and end in milliseconds). The delegation tree shows who handed work to whom and what came back: small flat nodes, one accent ink, a name by each, role and tools on hover; two of the five never reported back, so their threads stop at a cross. Activity lanes put each agent on its own lane over time with a curve of how many were busy at once: all five ran in parallel for about 30 seconds, and the 27 commands took a third of a second of the 167 agent-seconds. Neither is tied to AI: a span list or any tree of who delegates to whom fits.
Bug: the first tree was big text-filled cards with a glow on everything; Neha called it a wall of text in colours. Redrawn flat, with glow kept only for what moves (the replay's orbs and playhead). One subagent passed other words than its name to the logger; its commands were matched back to it.
Numbers: 6 agents, 27 commands, 40 s · grade ✗ 0 △ 0 on both.
Angles: "My subagents spent 99.8% of their time thinking." / "Two of my five subagents never reported back."
Media: both landscape renders (`content/assets/2026-12-10/`).

## 2026-12-10 · One agent run, three ways: a trace waterfall and a message sequence
What happened: two charts for agent runs, both drawn from the same public ChatDev log the message network uses (seven AI agents building a music player app, Apache-2.0). The trace waterfall (span-waterfall) puts every span on a time axis under the span that started it: the run, its five stages, 26 two-agent chats, and inside them 54 model calls and 5 test runs; past about 40 rows the deepest level draws inside its parent's row. It shows half the 37-minute run went to testing, and every test run failed with the same Unix-only call (`os.setsid` on Windows). The message sequence (message-sequence) draws the network's own data as lifelines and arrows, and brackets the back-and-forth: 41 of 53 messages were two loops, programmer and reviewer, then programmer and tester.
Bug: ChatDev logs a test report after a chat closes, so the first parse put each test run in the chat before the one that read it; test runs now belong to the next chat. A timed-out model call first counted as a turn of its own and flipped who spoke next; retries now belong to the call they retried.
Numbers: 86 spans, 7 failures (5 test runs, 2 timeouts) · grade ✗ 0 △ 0 on both · `npm test` 117/117.
Angles: "Paste your agent's trace, get a chart." / "My AI agents spent 18 minutes fixing a bug they could never fix: the same error five times."
Media: both portrait renders (`content/assets/2026-12-10/`).

## 2026-12-10 · A chart for agents talking to agents, and a search that knew "graph"
What happened: Neha asked for a beautiful moving chart of AI agents interacting, one orchestrator controlling the rest. The new message network takes any log of messages (from, to, when) and replays it: each message flies from sender to receiver as a comet in its stage's colour, the curves thicken as they fill, the receiver pulses, and a strip below puts every message in time. Give nodes a parent and it draws the control tree instead: the orchestrator in the middle, sub-orchestrators on an inner ring, their workers fanned out behind them, with dashed arrows for who directs whom. It is named by its data, not by AI: services calling services or a team's email fit too. The example is a real published run: ChatDev's agents building a music player app (OpenBMB, Apache 2.0). Its programmer was in 45 of the 53 messages; the four managers were in 12.
Bug: Neha searched the home page for "graph" and "neuron" and got nothing. "graph" was a stop word (it usually means "chart") and nothing mentioned neurons; a network cue now sends graph, network, node, neuron, agent and orchestrator searches to the network charts. ChatDev also logs each closing reply twice under both agents' names; counted once.
Numbers: 7 agents, 53 messages, 37 minutes (example) · 30-agent sample with 101 messages · grade ✗ 0, △ 0 · `npm test` 122/122.
Angles: "The CEO agent was in 8 messages. The programmer was in 45." / "My search didn't know what a graph was."
Media: example and 30-agent stills (`content/assets/2026-12-10/`).

## 2026-12-10 · The home page gets bouncier, and fetches its own chart every day
What happened: Neha's home page notes, built in one go. Ink bubbles now roam the whole window with springy squash and stretch, bounce off each other, shy from the cursor, jump when you scroll and pop with a sound when clicked. "What data do you have?" is gone; the six small example buttons stay under the search, and a search that matches nothing shows common starter charts instead of nothing. "A few to try" is six charts in two columns, then "Real world data for today": the browser fetches one free public source a day (USGS quakes, Open-Meteo city temperatures or Wikipedia's most read), reads its shape and picks the chart that fits, with a saved copy when offline. Then "How to use" in three steps and a proper footer. The kingdom map tried a cartoon and then a sepia treasure-map look; Neha kept the original colours, minus the compass rose.
Bug: the kingdom map drew NaN circles when every share was zero; it now refuses with a reason.
Numbers: kingdom-map grade ✗ 0 △ 0 · `npm test` 117/117 · 3 daily sources, all keyless.
Angles: "My home page fetches today's earthquakes and picks its own chart."
Media: home page screenshot (`content/assets/2026-12-10/`).

## 2026-12-09 · Exported charts lost their colour key
What happened: a grouped-bars PNG or video had three colours and nothing saying which was solar, wind or hydro. Three charts (grouped bars, stacked bars, the exoplanet filter scatter) kept their only colour key in the toggle chips under the drawing, and every export leaves controls out: the PNG button copies just the drawing, and `chartreuse render` hides the controls. The key is now drawn inside the chart too (a new `seriesKey` in kit: wraps on phones, dims a series you switch off, and the Studio's Legend toggle still hides it). A test fails any chart that colours its chips without a key in the drawing.
Numbers: 3 charts fixed of 202 swept (a browser pass over every chart page) · grade ✗ 0 on all three · `npm test` 111/111.
Angles: "Your chart's legend was a button. Buttons don't export."
Media: before/after grouped-bars PNG (`content/assets/2026-12-09/`).

## 2026-12-08 · Docs for people and agents, and a README that finally has its picture
What happened: chartreuse.dev/docs went in: 23 pages (quickstart, your own data, React/Vue/Svelte, video, themes, callouts, the MCP server with all 7 tools, the agent skill, llms.txt, the CLI, a catalogue built from the registry). It wears the main site's design, and every page has Copy Markdown and "Open in Claude/ChatGPT/Cursor" for agents. The README had pointed at a GIF that never existed; now it shows bar race, dumbbell, waffle and archipelago, rendered by the library's own CLI.
Bug: the dumbbell labelled a gap between two percentages "+37.4%", which reads as a relative change. It now says "+37.4 pts".
Numbers: 23 docs pages · `npm test` 105/105 · hero GIF 1.8 MB, 4 charts.
Angles: "My docs have a button that opens them in Claude. Half my readers are agents." / "The README picture was made by the library itself."
Media: README hero GIF (`media/`).

## 2026-12-07 · Everything free, and a security audit before anyone could see it
What happened: Neha dropped the Pro tier: all 202 charts are free and MIT, and every price, "Buy" and Polar line came out of the code and site. The MCP server's `get_code` had crashed on former Pro charts (a branch that never imported `search`); with no Pro branch it now returns code for every chart, with a test that calls the real server. A pre-launch security audit found that a label in someone's data like `<img src=x onerror=…>` ran as HTML in tooltips and in 3 charts, so it could run script in any app using the chart; data is escaped everywhere now. CI now runs install, type check, tests and build on every PR, and the build can no longer bake a dev address into the site.
Numbers: 202 of 202 charts free (was 62 free, 138 Pro on 12-01) · `npm test` 99/99 after the fixes.
Decision: all open source; adoption by people and agents is the goal. (Never post about selling or pricing: Neha 12-07.)
Angles: "All 202 charts are free and MIT, no tiers." / "My chart library would have run your users' data as code. An audit caught it first."

## 2026-12-06 · Using it for real: five rough edges in one video
What happened: making the coffee-cards explainer (the Inkling training loss as a line) outside the repo hit five things no test had: an old default Node gave a bare "fetch is not defined"; with the local site down, `add` said only "fetch failed"; pointing `CHARTREUSE_URL` at another port fetched the index and then failed, because the index bakes absolute addresses; `--unit values=loss` seemed ignored (the unit was applied, but the field's description still said "subscriptions per 100 people"); and faint dots sat beside the steep start of the line. Each now says what is wrong and what to do, the CLI follows `CHARTREUSE_URL` all the way, and the dots are gone.
Bug: the dots were the dashed "bridge" meant for missing years, drawn straight under the whole curved line; on a steep bend the straight segments stray from the curve. It is drawn only across real gaps now.
Angles: "The first real video made with it found five bugs in an afternoon. Dogfooding beats a test suite at finding the edges."

## 2026-12-05 · A ring never crosses the chart's own text
What happened: the rebuilt check failed 8 callouts for real, and they shared one cause: the ring or outline was drawn without looking at the text around it. Now the callout keeps today's ring when it is already clear and otherwise tries tighter variants (a traced outline, a box, a smaller ring, a ring nudged off a label, a ring with a gap where a dot's own label sits); an arrow approaches from a side without text. Two bugs underneath: rotated text was measured by two corners instead of four, and a map region was aimed at the end of its closed border (any corner), which put kingdom-map's note where four regions meet. Two more callouts went because the drawing already said it (kingdom-map's region label, labelled-scatter's "Netherlands"), leaving 26. Chart bugs found by the check, fixed: force-network's phone key ran its names together; us-hex-map's phone numbers didn't fit their hexagons (now state codes; tap for the value).
Numbers: strokes over text 6–21.7 px → 0 px on all 13 failing views · 26/26 pass geometry · 202 portrait renders, 0 failures.
Bug pattern: charts that size labels before the phone text pass enlarges them break in portrait.

## 2026-12-05 · Measure what you can, ask the model only for meaning
What happened: the Jev callout check was rebuilt after its scores flipped run to run (one render: 0.63, 0.34, 0.42, 0.39). Placement is now measured in the page while rendering, exactly and at no cost: the note against every other text, the arrow tip against its mark, a label's distance, a ring's lines against text. Jev sees only full-resolution crops of the note and its mark, and answers three single claims asked as contradictions (does the note name its mark, does a reader take it as about that mark, do its numbers match), with borderline answers asked twice more. Bars were calibrated on 23 cases judged by eye, including notes made deliberately wrong.
Numbers: 12/28 → 20/28 pass, and the 8 fails are confirmed defects (rings crossing neighbours' labels, an arrowhead on "DR Congo", a map note that reads as the wrong region), not noise · calibration 23/23 agree with the eye · about $0.007 a run.
Bug: Jev refuses images under about 230 px on the short side or wider than 3:1; crops are grown to fit.
Angles: "Our AI checker flip-flopped on the same picture. So we stopped asking it things a ruler can answer."

## 2026-12-05 · Jev decides which commits become content
What happened: the commit reminder fired on every commit (and twice: a Claude hook and a Git hook said the same thing), so it became noise. Now one Git hook, for every agent and the terminal, asks Jev about each commit: how much it is worth (0–3), what kind it is (first, bug, decision, number, visual, process, routine), whether the last two weeks' log already tells it, and, with screenshots or renders made with the commit, whether one shows a finished result. It reminds only for an untold entry (≥ 1.8) or a story (≥ 2.4), naming where it goes and the media to copy. Merges, rebases, chores, content-only commits and commits that log themselves cost nothing.
Numbers: back-tested on chartreuse's last 90 commits: 20 reminders (the first commit of each series: phones, units, sound, callouts), about $0.0003 a commit, $0.0065 for all 90.
Bug: content_log init happily built a log inside a site's own content/ folder (n3n-site, llm-prompt-gen hold blog posts there); it now refuses and points to --directory.
Angles: "Most commits aren't content. A cheap model reads each one and decides."

## 2026-12-05 · Callouts 80 → 28, and the code that draws the rest
What happened: six agents went chart by chart through the callouts Jev flagged and asked one question: does this note name the mark that proves the title, where the drawing doesn't already? Most didn't (a direct label, a highlighted mark, a big number already said it), so 52 were removed and a handful re-pinned (ring, arrow, a shorter note). Removing a callout moved some titles' ink to the wrong mark (Japan's pink on a World line), so those were pinned back. The agents' reports found a dozen problems in the shared callout code, fixed together: a ring now outlines the mark's own shape (a donut slice, Texas, a negative bar at its real end) instead of a circle at a guessed point; the caption's line is reserved when the chart mounts so it never prints over the source; a callout that finds no mark says so instead of vanishing; a mark still fading in is retried; a pinned label tries further out before it gives up.
Bug: in portrait videos the caption landed on the source line because add-ons draw a microtask after the frame is measured. Fix: reserve the line synchronously in mount.
Numbers: callouts 80 → 28 · Jev 8/81 (first run) → 12/28, every remaining fail between 0.25 and 0.49 (noise band) · 202 portrait renders, 0 failures · about 1¢ a Jev run.
Learnings: Jev's "clear" score flips run to run on the same render (0.63, 0.34, 0.42, 0.39); the next step is measuring overlap and arrow landing in the page and keeping Jev for meaning, on crops.
Angles: "We put a callout on 80 charts. Six agents took 52 away."

## 2026-12-05 · Jev as the eye on 162 renders, and what it taught us
What happened: a Jev check (qa/callout-jev.py) rendered all 81 charts with callouts in portrait and landscape and asked two yes/no questions per view. First run: 8/81 passed; it found arrows pointing at empty space (scatter), at a value pill (dumbbell), mid-line (slope-chart). After fixes to the shared code: 25/81; then six agents decided chart by chart (keep, restyle, or remove). About $0.03 a run.
Learnings: Jev is a filter, not a verdict (scores near 0.5 flip; it called a label right beside Tonga "not tied"). Compound questions are noisy; the storyboard app's pattern of atomic claims asked as "is this contradicted?" on one still is sharper. Next: send crops around the note, measure "does the arrow land" in the page (exact, free), calibrate thresholds on known good/bad renders.
Assets: assets/2026-12-05/callouts-before-jev-flagged.png → callouts-after-three-styles.png
Angles: "We let a cheap vision model grade 162 chart renders for 3 cents. Here's what it got right and wrong."

## 2026-12-05 · "I think we overindexed": callouts and underlines pared back
What happened: arrows on 82 charts and hand-drawn underlines on 189 had stopped meaning anything. Callouts now come in three styles (label beside the mark, ring + caption for crowded charts, arrow only on request); many were removed where the chart already showed the finding. Title words take the colour of the mark the finding is about, kept pastel, or an underline on one-colour charts.
Assets: assets/2026-12-05/title-ink-vs-underline.png
Angles: "Annotation is a spice. We had put it on everything."

## 2026-12-05 · A fresh agent added chart 202 from the skill in 9 minutes
What happened: the add-chart skill and grader (npm run grade -- <id>) were written from everything the sweep taught; a Codex agent that had never seen the work added a Normal Q–Q plot (USGS quake depths) in 9 minutes with 0 fails, and reported 9 gaps in the instructions, all fixed. It was correct but plain, which became the quality bar step. Before/after: event ids → place names, a callout on the 640 km quake.
Assets: assets/2026-12-05/normal-qq-before-plain.png → normal-qq-after-callout.png
Angles: "We wrote the onboarding doc for AI agents, then hired one to test it."

## 2026-12-05 · Studio previews on an iPhone and a MacBook
What happened: Preview on: Video · iPhone · MacBook. The chart loads as a web page at the device's real screen size inside a drawn iPhone (Dynamic Island, Safari bar, turns sideways) or MacBook Air (notch, menu bar); the Themes page folded into the Studio; tabs nested into Style · Motion · Content · Export.
Assets: assets/2026-12-05/studio-iphone.jpg · studio-macbook.png

## 2026-12-05 · 100 of 201 charts only worked with their own example
What happened: after Codex found Sankey only took its electricity example's shape, four reviewers read every chart: 100 were tied to their example (named groups, fixed series, 12 months, "World" rows), 15 crashed on other data. All 91 non-single-topic ones now take any data in their shape; key names are free (the CLI matches yours to the chart's, and asks when it can't tell); your data never gets the example's words. Sankey now draws a web crawler pipeline from a plain source,target,value CSV.
Assets: assets/2026-12-05/sankey-crawler-pipeline.png
Angles: "Half our chart library only worked for the demo data."

## 2026-12-05 · The sweep: 201 charts, 6 agents, 115 problems
What happened: six Codex agents tested every chart for phone sizes, text size, labels, layout, brittle inputs and CLI behaviour: 115 unique issues (62 high). Worst: phone landscape collapsed on 197 charts; bad input exited 0 on 178; a malformed core stylesheet turned labels black on 134. Fixed: phone landscape lays out like a phone turned sideways, bad data stops with the row and field at fault, broken drawings exit 1.
Assets: assets/2026-12-05/landscape-before-circle-packing.png → landscape-after-101-charts.png · archipelago-broken-portrait.png → archipelago-fixed-portrait.png
Angles: "We asked AI agents to break our chart library. They found 115 ways."

## 2026-12-05 · How agents fare with Chartreuse: two Codex agents made an explainer
What happened: two Codex agents each built a 10-scene, 100-second web-crawler explainer from the agents' file, logging every problem (8 and 6): portrait text 1.8× too big, empty bottom third, black labels, no diagram charts, Sankey tied to its example. Both had to edit chart source to finish. No Gemini agent was set up.
Assets: assets/2026-12-05/agent-test-codex-1-explainer.jpg · agent-test-codex-2-explainer.jpg
Angles: "We gave two AI agents our docs and a deadline. Here's every place they got stuck."

## 2026-12-03 · Play steps cut from 150 charts
What happened: Play steps (the chart walking you through its items) are now kept only where the story unfolds over time or in stages. 150 charts lost them because they only toured items that hover already reads; 45 kept them, each with its reason in docs/steps.md. 39 charts are marked Interactive (slider, guess, drag, zoom, sort, roll…) and show it on their card; dice-odds got a real throw (tap, hop, spin, land, then a callout says how often fair dice give that count).
Why it matters: motion should carry the story, not be a tour of the data.
Numbers: 150 steps removed · 45 kept · 39 interactive · 320 files changed.
Angles: "Most chart animations are a guided tour nobody asked for. We cut them from 150 of 195 charts."

## 2026-12-03 · One sound rule for all 201 charts
What happened: after "Step sounds: no, we don't need them." every chart follows one rule: steps are silent, a page-wide cap of about 3 sounds a second (320 ms), each chart is quiet while it draws itself (up to 2.5 s) and while you drag across a dense chart, and every chart has its own mute, remembered. The replay swish went. New single-moment voices: page-flip, paper-roll, wood-knock. Every chart's sound text was rewritten to match and a test checks it.
Why it matters: sound in charts only works if it is rare; the ASMR idea (2 Dec) needed a budget.
Numbers: 618 files changed · cap 320 ms · quiet-while-drawing max 2.5 s.
Angles: "Charts that make sound, with a budget: at most three sounds a second."

## 2026-12-03 · Callouts and title underlines, declared in data (first version)
What happened: add-ons became data, not code. A chart's meta declares { type: "callout", at, text } and { type: "underline", words }; callouts find their mark through what the chart records for hover, and the Studio lets you click a mark and write the note. Defaults went on 189 titles and 80 callouts.
Before/after: two days later Neha said "I think we overindexed": callouts became three styles (label, ring, arrow on request) and a per-chart review removed most of them, leaving about 30 (see 2026-12-05). The underline stayed on 190 titles but turned into the finding's ink colour on multicoloured charts.
Angles: "We put a callout on 80 charts. Then we took most of them away." (annotation is a spice)

## 2026-12-03 · Paste your data, see the charts that fit
What happened: the Charts page takes pasted CSV, TSV, JSON or a list of numbers, profiles it in the browser and shows the charts that fit, with a "Looks like" line. The same profiler serves agents through the MCP (suggest()). Chart types got everyday words alongside the technical ones, and Aspect ratio became a filter. Neha's direction: "user should get something simpler for undertsanding the chart types, more day to day use words."
Angles: "Don't make people learn what a 'marimekko' is: paste your data and we'll show what fits."

## 2026-12-03 · Studio rebuilt, and the title that kept growing
What happened: the Studio got a keyboard-friendly Select replacing every native dropdown, the chart pinned left with settings in tabs, and automatic video speed so exports land around 8–15 s (with a Faster 1–3x).
Bug: titles and eyebrows grew every time you touched a setting. Text fitting and the look both stored a font size in the same data-cr-fs attribute, each read the other's size as the original, and sizes compounded. Fix: separate attributes; a qa:studio script now replays the regression.
Numbers: video length target 8–15 s.

## 2026-12-03 · App tokens vs themes, a nebula theme, and a greener Buy button
What happened: the app's own UI uses one radius and font set in every theme; themes now style only the chart frame (a UI vs theme audit and consistency check enforce it). New theme "nebula": an indigo HUD with optional glow, gradient, shadow and panel effects, off under reduced motion and above 400 marks. Iroshizuku light's brand green deepened to #4f7311 so the Buy button and links pass 4.5:1, with no lenient checks left. Charts fade in once when they come into view, and card borders run through the theme's inks on hover.
Numbers: brand green contrast ≥ 4.5:1.

## 2026-12-02 · More bounce, not a toy box
What happened (evening): Neha asked for "more reactivity & springiness in the charts when i say physics engine." A Toy box direction (colours, trails, squash, spin) was tried and rejected: "The toybox is not nice let it go. I liked the original just wanted more bounce in the balls. This is too much." Physics settings became configurable, Calm stays the default, springy hover is off ("If we want springy on it should ve very subtle."). Sound: cleaned of background noise, quieter and configurable ("it should not overshadow voice or startle user"); a bug where the falling-balls sound kept going after the balls stopped was fixed.
Why it matters: visual ASMR is restraint: satisfying settling, not toys.
Angles: "We built a toy box mode for our charts and threw it away the same evening."

## 2026-12-02 · The content log itself: building in public from day one
What happened: Neha asked for a cross-harness skill that keeps launch content in every repo's content/ folder, plus virality_potential.md, and a project-kickoff skill so new projects start on Vite + shadcn. This folder is its first use.
Why it matters: the story of a build disappears in days; now it's kept as we go.
Angles: "I made my AI keep a diary of everything we built, so launch posts write themselves."

## 2026-12-02 · Studio: tweak a chart before you record it
What happened: a Studio page for every chart (text sizes, weights, fonts, frame size, padding, theme, tone, paper, pattern, motion speed, sound, your data). One small look.json renders the same thing on the command line; the PNG matched the preview with a mean pixel difference of about 2.7/255.
Assets: assets/2026-12-02/studio-look-render.png · assets/2026-12-02/studio-look-bold-frost-4x5.png
Angles: "Every chart has a Studio. Make it yours, then hit record."

## 2026-12-02 · "Not doing ASMR in charts is a missed opportunity"
What happened: sound themes shipped (Soft = paper and wood, Bold = glass and click, ink = quiet), physics charts make real impact sounds, and MP4 exports carry sound levelled to about −18 LUFS. Neha's feedback on the galton-board sample: it should be more ASMR. Next pass: tactile bead clicks, rolling textures, stereo placement. Bold bar race measured −31 LUFS (too quiet: click-only) and is getting a fuller step.
Assets: assets/2026-12-02/sound-waffle-soft.mp4 · sound-galton-board-soft-physics.mp4 · sound-bar-race-bold-too-quiet.mp4 · sound-physics-drop-soft.mp4
Angles: "We made charts ASMR." · "Your chart should sound like something."

## 2026-12-02 · Every chart failed on phones
What happened: the phone audit (390 px wide, plus 9:16 video) found that the shared layout gave every SVG chart a 520 px minimum width: phones scrolled sideways 41% and 11 px labels rendered at about 9 px; 9:16 exports drew text at 16–19 px on a 1080-wide frame against a 28 px target. Fix in progress: portrait exports render at phone width, a core pass keeps text ≥11 px, narrow layouts for the most-used charts; every chart gets a "Works on mobile" or "Not recommended for mobile" label.
Why it matters: most charts will be watched on phones.
Angles: "We tested 201 charts on a phone. Every single one failed."

## 2026-12-02 · The units bug: coffee orders shown as percentages
What happened: testing agent-made example data, sorted-bars drew weekly coffee orders (18–142) as "97%" and the top bars ran off the edge, because the chart hard-coded its example's unit and 0–100 range. A search found 58 charts with signs of baked-in units. Fix in progress: every number field declares unit and format, domains come from the data, and an automated test feeds all 201 charts ×37 "orders" and tiny decimals.
Assets: assets/2026-12-02/units-bug-coffee-orders-shown-as-percent.png
Angles: "Our chart library thought your coffee orders were percentages."

## 2026-12-02 · Example data through agents (synthetic data, labelled)
What happened: a data_spec agent tool gives an agent any chart's exact data shape so it can make up example rows; renders label them "Illustrative data, generated by AI, not real" (--illustrative), and --title/--how replace the example's title. Free website tries (3 a day, $20/month cap) come at launch. Cost per generated chart on Claude Haiku 5.5 is about $0.001–0.002.
Angles: "Type a sentence, get a moving chart, honestly labelled as made-up."

## 2026-12-02 · PostHog, 10 dashboards and a live launch HQ
What happened: metrics designed startup-style (21 events, north star = charts made per week by people and agents); cookieless site tracking, anonymous CLI/MCP counts with an off switch; PostHog project on US cloud signed in with Google in Neha's Chrome; cookieless mode and IP discard turned on; 10 dashboards and 67 insights created from the spec file through her signed-in page. A test event arrived. Launch HQ (a claude.ai dashboard) holds the roadmap; its metric cards wait for the PostHog connector.
Why it matters: launch learning needs numbers from the first visitor.

## 2026-12-02 · Fonts by tone, and the reference that wasn't handwriting
What happened: Bold = Geist + Geist Mono; Soft = Inter Display titles, Hanken body, Shantell Sans for hand annotations. The reference Neha saved in Jot (an X Article cover by Jay Yang, "So Fast It Feels Illegal" — kept as a reference only) turned out to be a clean sans with one hand-drawn underline, a black stat badge and a line chart on graph paper. That became the annotation kit: underline, highlighter in lightened theme inks, stat badge with arrow, curved arrow, hand note, eyebrow — and a new free "headline card" chart.
Assets: assets/2026-12-02/fonts-bold-geist-vs-soft.png
Angles: "The cover that's working right now is not fancy. Here's its anatomy."

## 2026-12-02 · Midori paper, matched from photos (and the one she rejected)
What happened: backgrounds became their own setting. Midori MD cream was measured from product photos (#faf8e9), Neha found it too yellow and chose the earlier #f7f2e6. Dots are light grey-green; the graph grid is a faint grey-blue with a tiny gap at every crossing, as in her own Midori notebook photos. Platinum Carbon–style warm black for text. Dark pairs: Graphite and Amber dusk; cold set: Frost/Slate and Steel/Shin-kai.
Assets: assets/2026-12-02/midori-matched-yellow-rejected.png · midori-cream-final.png · midori-gapped-grid.png · midori-gapped-grid-zoom.png · midori-cream-dots-carbon-black.png · paper-tones-warm-vs-cream.png · patterns-warm-soft-dots-graph.png · patterns-cold-bold-dots-graph.png · bold-cold-backgrounds-frost-steel.png · light-backgrounds-compare.png
Angles: "I matched my chart library to my favourite notebook. Even the gaps in the grid lines."

## 2026-12-02 · Iroshizuku inks, deepened to pass 3:1 (Soft and Bold)
What happened: the pastel light inks measured 2.21–2.51:1 on the card. Deepened versions reach 3.00–3.02:1 with the same hues. Neha chose both: Soft keeps the pastels for fills and uses the deep shade for lines and dots automatically (as Anthropic's charts do), Bold uses the deep inks everywhere. Anthropic's own Economic Index pastels measured 1.16–2.72:1.
Assets: assets/2026-12-02/iroshizuku-light-inks-before-after-3to1.png
Angles: "Anthropic's chart colours fail contrast. Here's how they get away with it."

## 2026-12-02 · A black-and-white theme with the right greys
What happened: "ink" theme: pure greys, off-black text, later series get hatching, dots or dashes so six series stay apart without colour. Neighbour contrast ΔE 16.4–17.3.
Assets: assets/2026-12-02/ink-theme-light.jpg · ink-theme-dark.jpg

## 2026-12-02 · Themes, tones, papers, patterns and a brand builder
What happened: 6 ready-made themes (iroshizuku, newsprint, mono, neon, sorbet, blueprint, then ink), each in Soft and Bold, dark and light, on any paper, with dots or graph patterns. A Pro brand-theme builder turns 1–3 brand colours into a theme that passes every check, even "#ff0000,#00ff00".
Assets: assets/2026-12-02/themes-page-light.jpg · themes-page-dark.jpg

## 2026-12-02 · First video export, no AI involved
What happened: `npx chartreuse render waffle` recorded a 9:16 MP4 on a laptop in 15 s: a headless browser steps the chart on a virtual clock, ffmpeg joins the frames. Free renders carry a small "Made with Chartreuse" mark; Pro renders are clean. Bar race (78 steps) takes about a minute.
Assets: assets/2026-12-02/first-video-export-waffle.mp4

## 2026-12-02 · Pricing settled: $49 once
What happened: $129/$399 → $39 ("don't make them think") → $49 as pricing lead (under-fifty feel, a stronger signal than $29, 4–6× under dev kits). Polar as merchant of record; Pro delivered as access to a private GitHub repo; Pro code MIT once bought; no licence server, no tiers, no discounts. Domain: chartreuse.dev.
Angles: "How I priced my first product in one afternoon with an AI acting as my pricing lead."

## 2026-12-01 · Free vs Pro: 62 free, 138 Pro
What happened: the first split was 134 free / 66 Pro; Neha wanted people to have a reason to buy, so free became only the forms every chart library has (62), and everything distinctive is Pro (138). Later the free headline card made it 63/138.

## 2026-12-01 · Grouped by the data you have, not by style
What happened: removed the "niche" tag and style groups (imagined places, physics and play, story mechanics, generative); 50 charts moved into the data type they actually show. Labels now read like the data: "Values per item", "Shares of a total", "Values over time".

## 2026-12-01 · Agents found 4 of 5 search answers wrong
What happened: a cheap agent test (storyboard writer on a Kurzweil post) found search misranking ("call" matched inside "Callout"). Fixed with strong patterns and whole-word matching, now a regression test.

## 2026-12-01 · 200 charts built in parallel, checked by Jev
What happened: 10 agents built 200 charts in about 68 minutes, all with real public data and sources. Headless screenshots checked by Jev for about $0.08 found real faults (an invisible icicle, negative widths, phone labels too small). That QA loop became the ui-test-jev skill.

## 2026-11-30 · The idea: a chart library with motion and sound, for people and agents
What happened: from Neha's own need (charts for n3n posts and explainer videos, inspired by Anthropic's Economic Index and The Economist), the plan grew into a library like a UI kit: 200 chart types, interactive, animated, with sound, agent-first (llms.txt, MCP, skill). Colours from Iroshizuku inks (the lighter rows 3 and 4); dark theme "Graphite"; name Chartreuse.
Assets: assets/2026-11-30/palette-options-iroshizuku-vs-anthropic.png · assets/2026-11-30/dark-paper-options-graphite-chosen.png
Angles: "I wanted charts like Anthropic's for my posts. So I built 200 of them."

## Reference (not ours, never to publish)
- 2026-12-01: Jay Yang's X Article cover "So Fast It Feels Illegal" (saved by Neha in Jot): clean tight sans headline, one hand-drawn underline, black "↑ 100,000+ FOLLOWERS" badge, line chart on cream graph paper. Stored privately in R2 (jot/assets/7839e852…/original.png). Influence only.
- Anthropic Economic Index (anthropic.com/economic-index): warm paper, pastel series, dark line shades. Influence for Soft.
