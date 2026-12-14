# Numbers

| Date | What | Value | Note |
|---|---|---|---|
| 2026-12-13 | Pointer-enter listeners on ten reused bars after 1,000 updates | 10,010 → 20 | Controlled test in `tests/playback-marks.test.ts` |
| 2026-12-13 | Listeners on ten live bars after moving the year slider back 75 steps | 658 → 20 | Old production vs fixed preview in Chromium, `qa/playback.mjs`. Bars enter and leave during this test. |
| 2026-12-05 | Callout strokes over chart text | 6–21.7 px → 0 px (13 views); 26/26 charts pass | callouts 28 → 26 |
| 2026-12-05 | Callout check, rebuilt (geometry + Jev on crops) | 12/28 → 20/28; 8 fails all real | calibration 23/23 vs eye; ~$0.007 a run |
| 2026-12-05 | Commits a content reminder would fire on (back-test) | 20 of 90 | Jev triage; about $0.0003 a commit |
| 2026-12-05 | Issues the agent sweep found (unique) | 115 (62 high, 49 medium, 4 low) | 6 Codex agents, all 201 charts |
| 2026-12-05 | Charts tied to their example data | 100 of 201 (15 crashed on other data) | all generalised except 9 single-topic |
| 2026-12-05 | Phone-landscape charts that collapsed | 197 of 201 → 0 | 844x390 now lays out at phone size |
| 2026-12-05 | Time for a fresh agent to add a chart from the skill | 9 minutes, 0 fails | normal-qq, chart 202 |
| 2026-12-05 | Jev callout check, charts passing | 8 → 25 of 81 (then chart-by-chart fixes) | about $0.03 a run |
| 2026-12-05 | Renamed-key datasets the CLI maps back exactly | 199 of 201 | opaque names in a new order: it asks instead of guessing |
| 2026-12-05 | Charts with a callout after the review | 80 → 26 | three styles; removed where the drawing already shows the finding |
| 2026-12-03 | Charts that kept Play steps | 45 of 195 (150 removed) | reasons in docs/steps.md |
| 2026-12-03 | Interactive charts | 39 | slider, guess, drag, zoom, sort, roll… |
| 2026-12-03 | Sound cap | ~3 sounds/s (320 ms) | steps silent; quiet while drawing up to 2.5 s |
| 2026-12-03 | Default title underlines / callouts | 189 / 80 | first version of add-ons |
| 2026-12-03 | Auto video length | 8–15 s | from Play steps; Faster 1–3x |
| 2026-12-05 | Jev callout check after the review and code fixes | 12 of 28 pass; all 16 fails score 0.25–0.49 | same render scored 0.63/0.34/0.42/0.39 across runs |
| 2026-12-01 | Charts built in the first parallel build | 200 | 10 agents, about 68 minutes, about 3.4M subagent tokens |
| 2026-12-01 | Jev QA cost for the first full screenshot check | about $0.08 | Jev, TypeSafe System One, $0.042 per 1M input tokens |
| 2026-12-01 | Search answers the agent test found wrong | 4 of 5 | fixed; now a regression test |
| 2026-12-01 | Charts moved out of style groups into data types | 50 | |
| 2026-12-01 | Free / Pro split | 134 / 66 → 62 / 138 | later 63 / 138 with the free headline card |
| 2026-12-02 | Charts in the library | 201 | |
| 2026-12-02 | Tests passing on main | 60 | up from 11 earlier in the day |
| 2026-12-02 | Video render time | 8–15 s short charts; ~53 s bar race (78 steps) | on a laptop, no AI |
| 2026-12-02 | Iroshizuku light ink contrast | 2.21–2.51:1 → 3.00–3.02:1 | same hues |
| 2026-12-02 | Anthropic Economic Index pastel contrast | 1.16–2.72:1 | measured from their page |
| 2026-12-02 | Charts with signs of hard-coded units | 58 | the units bug |
| 2026-12-02 | Phone check before the fix | 0 charts passed | 520 px min width; labels ~9 px at 390 px |
| 2026-12-02 | Video loudness | waffle −19.3, galton −18.0, physics-drop −18.0, bar race −31.3 LUFS | target about −18 |
| 2026-12-02 | Studio render vs preview | mean pixel difference ≈ 2.7/255 | |
| 2026-12-02 | Price | $49 once | Polar fee ~4% + 40¢ (≈$46 kept) |
| 2026-12-02 | Domain chartreuse.dev | $8.75 first year, $12.87 renewal | Porkbun list price |
| 2026-12-02 | PostHog | 10 dashboards, 67 insights, 21 events | project on US cloud |
| 2026-12-02 | Synthetic data cost per chart | about $0.001–0.002 | Claude Haiku 5.5 |
| 2026-12-02 | Jev cost per typical UI check | $0.001–0.008 | |
