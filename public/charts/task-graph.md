# Task graph

> Use a task graph to show which tasks wait for which, and the critical path: the one chain of tasks that decides when everything is done. Takes any dependency graph (a DAG): { tasks: [{ id, label?, group?, duration?, after?: [ids] }] }, or nodes plus edges. Fits an orchestrator agent's plan and its subagents, a build or CI pipeline, a project plan, or a recipe.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add task-graph`, or registry item `/r/task-graph.json` (until the npm package is out, only the registry item works)
- Example: **Nine of the 15 tasks set the finish: the critical path took 57 of 100 minutes** (Sample data: an orchestrator agent's plan for a research report, minutes per task)
- How to read it: Each dot is a task and each thread joins it to the tasks waiting for it; the coloured path is the critical path, where any delay delays the end, and hovering a task shows its time and role.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- you have tasks and the tasks each one waits for (a dependency graph or DAG), with or without durations
- the story is what decides the finish time: the critical path and the slack everywhere else
- an orchestrator plan, parallel subagents that fan out and merge, a CI pipeline, a build graph or a project plan
- between 3 and about 40 tasks

## Avoid it when
- tasks have real start and end times and overlap matters more than order (use a Gantt chart or a trace waterfall)
- the graph has loops (draw it as a network or a state diagram)
- a strict tree with no merges (use a tree)
- hundreds of tasks (use an adjacency matrix)

## Data it needs
One object (not a list of rows) with keys `sample`, `tasks`; its fields: `tasks[].id` required; `tasks[].label`, `tasks[].group`, `tasks[].duration`, `tasks[].after` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `tasks[].id` (id): the task's key, used in other tasks' after lists
- `tasks[].label` (text): the task's name (optional: else its id)
- `tasks[].group` (category): who or what runs it: an agent, a team, a machine (optional, shown under the name)
- `tasks[].duration` (number, unit "minutes", format count): how long the task takes (optional: without durations the longest chain of steps is the critical path)
- `tasks[].after` (id): the ids of the tasks this one waits for, as a list or comma-separated (optional: none for a starting task)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a task for when it starts and ends, how much it can slip, and what it waits for; everything upstream and downstream stays lit
- the button replays the schedule
- Motion: The schedule replays in time: each task's dot fills while it runs, and when a task finishes a glowing orb runs down every thread leaving it, like an impulse along a nerve. Afterwards a quiet impulse keeps travelling the lit critical path every few seconds. Reduced motion shows the finished graph, still.
- Sound: At most three soft taps as tasks finish and a chime when the last one does; the critical-path pulse after that is silent. A pop on hover; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "task-graph",
  "title": "Nine of the 15 tasks set the finish: the critical path took 57 of 100 minutes",
  "subtitle": "Sample data: an orchestrator agent's plan for a research report, minutes per task",
  "data": "/charts/task-graph.data.json"
}
```

## Source
Sample data: an orchestrator's research-report plan (pattern from 'How we built our multi-agent research system'), Chartreuse (sample written for this example), after Anthropic Engineering (CC0 1.0 (the sample); the article is linked, not copied), retrieved 2026-12-10: https://www.anthropic.com/engineering/multi-agent-research-system

Note: Sample data, not a real run: no public dataset yet publishes agent plans with task durations. The shape (a lead agent plans, four search subagents run in parallel, results merge, a critic reviews) follows the pattern Anthropic describes. Swap in your own plan, pipeline or project.

Live: /charts/task-graph · Manifest: /charts/task-graph.json · Tags: dependency graph, DAG, directed acyclic graph, critical path, task graph, workflow, pipeline, plan, project plan, orchestrator, orchestration, AI agents, multi-agent, multi-agent system, subagents, agent workflow, fan-out fan-in, CI pipeline, build graph, PERT, graph, nodes, edges, network, animated, glow
