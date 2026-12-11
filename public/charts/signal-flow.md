# Signal flow

> Use a signal flow to show how work moves between steps and where it loops: a process map drawn as thin threads with glowing orbs that keep flowing along each hand-off, as often as it happened. Takes runs of ordered steps { runs: [{ id, steps: [step] }] } (it counts which step follows which) or { links: [{ source, target, value }] }. Fits AI agent and orchestrator traces, review and retry loops, support tickets, user journeys and any event log.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add signal-flow`, or registry item `/r/signal-flow.json` (until the npm package is out, only the registry item works)
- Example: **Review and fix passed work back and forth 451 times: 45% of all hand-offs in 57 agent runs** (Every step ChatDev's AI agents took to build 57 apps, and which step came next, 2023 to 2024)
- How to read it: Each dot is a step in the order runs reach it, coloured by its stage; a thread joins a step to the step that came next, swinging out when it goes back, with orbs flowing as often as that hand-off happened.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- you have event logs or runs of steps and want the paths between steps (a directly-follows graph, a process map)
- the story is a loop: review and fix, test and retry, a ticket bouncing between teams
- you want the flow to feel alive: a looping animation for a page, a talk or a video
- between 3 and about 25 steps

## Avoid it when
- you need each run on its own (use run strips)
- the flow only goes forward, with amounts that split and merge (use a Sankey)
- who talks to whom matters more than the order of steps (use a message network)

## Data it needs
One object (not a list of rows) with keys `runs`, `stages`; its fields: `runs[].steps` required; `runs[].id`, `stages[].step`, `stages[].group` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `runs[].id` (text): the run's name (optional)
- `runs[].steps` (category): the run's steps in order (a list, or text split by commas or >); a start and an end are added
- `stages[].step` (category): a step's name, to give it a stage (optional)
- `stages[].group` (category): the stage it belongs to: steps are coloured by stage, up to six (optional)

## Interactions, motion, sound
- hover or tap a thread for how often that hand-off happened and its share
- hover or tap a step for its visits and its usual neighbours; the other threads fade
- Motion: The threads draw in along the spine, then glowing orbs keep running along every thread, each sent as often as its hand-off happened, so the busy loop pulses and rare paths flicker now and then. A quiet ambient loop; reduced motion shows still orbs on the threads.
- Sound: A soft entrance and a chime once the threads are drawn; the looping orbs stay silent. A pop on hover; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "signal-flow",
  "title": "Review and fix passed work back and forth 451 times: 45% of all hand-offs in 57 agent runs",
  "subtitle": "Every step ChatDev's AI agents took to build 57 apps, and which step came next, 2023 to 2024",
  "data": "/charts/signal-flow.data.json"
}
```

## Source
ChatDev WareHouse run logs (every published run), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse

Note: The same 57 runs as the run strips, at the level of ChatDev's phases, renamed in plain words (Review is ChatDev's CodeReviewComment, Fix after review its CodeReviewModification). Several replies in a row in one phase count as one visit, so a hand-off is a move from one phase to the next.

Live: /charts/signal-flow · Manifest: /charts/signal-flow.json · Tags: process map, process mining, directly-follows graph, event log, flow, loops, retries, workflow, state machine, AI agents, multi-agent, multi-agent system, orchestrator, agent trace, agent trajectories, signal, impulse, thread, glow, neural, network, graph, nodes, edges, user journeys, animated, ambient
