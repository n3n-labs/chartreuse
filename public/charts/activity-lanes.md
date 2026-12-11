# Activity lanes

> Use activity lanes to show how parallel some work really was: one lane per worker (an agent, a thread, a machine, a person) over time, with what it was doing on its lane, and a curve on top of how many were busy at once. Takes a span list { spans: [{ agent, kind, start, end, name?, status? }] }, the shape a trace waterfall reads, with an optional agents tree for the lane order.

- Data type: Values over time (`time`)
- Free (MIT): install with `npx chartreuse add activity-lanes`, or registry item `/r/activity-lanes.json` (until the npm package is out, only the registry item works)
- Example: **Five subagents ran side by side for 40 seconds, and their shell commands took a third of a second of it** (A real run: one Claude Code lead agent and five parallel research subagents on the chartreuse repo, 10 December 2026, seconds from the spawn)
- How to read it: Each lane is one agent: bars are its own model time, dots are the shell commands it ran and the dashed thread is the lead waiting; the curve on top counts how many were busy at each moment.
- Phone: Adapts to mobile (Draws its own phone layout below 520px, with each lane's name above it) · Video formats: 16:9, 9:16 (best 16:9)

## Use it when
- you have spans with a start, an end and who ran them (a trace, a job log, a CI run, a timesheet)
- the question is how parallel the work was: how many ran at once, who waited, who straggled
- parallel subagents, an agent swarm, worker threads or build machines
- 2 to about 25 lanes (past that the last lanes fold into one, and the curve still counts them all)

## Avoid it when
- spans nest and the call tree matters (use a trace waterfall)
- one worker only (use a trace waterfall or a Gantt chart)
- only the totals per worker matter (use bars)
- hundreds of workers (use a heatmap of states)

## Data it needs
One object (not a list of rows) with keys `spans`; its fields: `spans[].agent`, `spans[].start` required; `spans[].kind`, `spans[].end`, `spans[].name`, `spans[].status` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `spans[].agent` (category): the lane: the agent, worker, thread or person that ran the span
- `spans[].kind` (category): what it was doing (thinking, tool, waiting or any word); waiting and idle draw as a dashed thread and do not count as busy
- `spans[].start` (number, unit "seconds", format decimal): when it started, in seconds from the start of the run (ISO date-times also work)
- `spans[].end` (number, unit "seconds", format decimal): when it ended, in the same form; leave it out for an instant
- `spans[].name` (text): what exactly it did (a tool name, a task), shown on hover
- `spans[].status` (category): ok, or error / failed / timeout to mark it with a cross

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a bar or a dot for what ran, for how long and when
- hover a lane's name for its busy time
- hover the curve for how many were busy then
- the button replays the run
- Motion: A glowing playhead sweeps the run once from left to right, riding the busy curve and drawing the lanes as it passes, with a soft tap for each short span; at rest everything is flat. Reduced motion shows the finished run, still.
- Sound: A soft tap as the playhead passes each short span and a chime at the end; a pop on hover. Quiet between replays; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "activity-lanes",
  "title": "Five subagents ran side by side for 40 seconds, and their shell commands took a third of a second of it",
  "subtitle": "A real run: one Claude Code lead agent and five parallel research subagents on the chartreuse repo, 10 December 2026, seconds from the spawn",
  "data": "/charts/activity-lanes.data.json"
}
```

## Source
A recorded Claude Code subagent run on the Chartreuse repo (the chart's fetch.mjs holds the 27 logged commands), Chartreuse (MIT), retrieved 2026-12-10: https://chartreuse.dev/charts/activity-lanes

Note: Recorded by the agent that built this chart: it spawned five research subagents at once and logged the start and end of every shell command they ran. Model time between commands counts as thinking; what each subagent did after its last command (writing its report) was not logged, so its lane ends there. The 27 commands took 0.33 seconds in all, 0.2% of the 167 agent-seconds.

Live: /charts/activity-lanes · Manifest: /charts/activity-lanes.json · Tags: activity lanes, swimlane, swimlanes, concurrency, parallelism, parallel agents, agent swarm, swarm, subagents, AI agents, multi-agent, multi-agent system, orchestrator, agent trace, trace, timeline, Gantt, workers, threads, utilisation
