# Run strips

> Use run strips to compare many sequences of steps side by side: one thin row per run, one cell per step coloured by its type, rows grouped by outcome and sorted by length, so loops, dead ends and long tails show at a glance. Takes any { runs: [{ id, outcome?, steps: [type] }] }: AI agent trajectories (think, search, edit, test), user sessions, support tickets, patient pathways or build logs.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add run-strips`, or registry item `/r/run-strips.json` (until the npm package is out, only the registry item works)
- Example: **Runs that never passed their tests took 25 steps on average, against 16 for runs that passed** (57 published ChatDev runs: every model reply, by stage, 2023 to 2024)
- How to read it: Each row is one run of ChatDev's AI agents building an app, each cell one model reply coloured by its stage, and the dashed line marks each group's average length.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- you have many runs, sessions or cases, each an ordered list of typed steps
- the story is how sequences differ: loops, retries, dead ends, which runs go long
- comparing groups of runs by outcome (passed and failed, converted and dropped)
- between 5 and about 200 runs of up to a few hundred steps

## Avoid it when
- steps have real durations and overlap (use a Gantt chart or a trace waterfall)
- only the counts per step type matter (use stacked bars)
- you want the most common paths, not each run (use a Sankey or a process map)

## Data it needs
One object (not a list of rows) with keys `stages`, `outcomes`, `runs`; its fields: `runs[].id`, `runs[].steps` required; `runs[].outcome`, `stages`, `outcomes` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `runs[].id` (text): the run's name
- `runs[].outcome` (category): how the run ended: rows group by it (optional)
- `runs[].steps` (category): the run's steps in order, each a step type (a list, or text split by commas); past six types the rarest share one ink
- `stages` (category): the step types in ink order (optional)
- `outcomes` (category): the outcomes in group order (optional)

## Interactions, motion, sound
- hover or tap a row for its length, outcome and steps by type
- the button replays the runs
- Motion: Every row grows one step at a time from the left, led by a small glowing orb in the colour of the step it is on, so short runs stop early and long ones keep going; the average lines appear when the last run ends. Reduced motion shows the finished strips.
- Sound: Soft taps as the steps fill in and a chime when the last run ends; a pop on hover. Quiet between replays; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "run-strips",
  "title": "Runs that never passed their tests took 25 steps on average, against 16 for runs that passed",
  "subtitle": "57 published ChatDev runs: every model reply, by stage, 2023 to 2024",
  "data": "/charts/run-strips.data.json"
}
```

## Source
ChatDev WareHouse run logs (every published run), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse

Note: Every run in ChatDev 1.0's WareHouse folder whose log records its agents' replies (57 of 61; two early logs use another format). A step is one model reply; ChatDev logs a closing reply under both agents' names, so repeats in the same second are counted once. Stages fold ChatDev's phases: Plan (demand analysis, language), Code, Review, Test and Wrap up (environment doc, reflection, manual). Passed means the log records ChatDev's own 'Test Pass!'.

Live: /charts/run-strips · Manifest: /charts/run-strips.json · Tags: sequences, sequence index plot, trajectories, agent trajectories, agent runs, agent trace, event sequences, sessions, AI agents, multi-agent, multi-agent system, LLM, evals, retries, loops, process mining, user journeys, clickstream, patient pathways, categorical sequences, animated
