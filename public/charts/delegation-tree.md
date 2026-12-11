# Delegation tree

> Use a delegation tree to show who hands work to whom and what came back: the top node largest, the nodes it delegates to beneath it on thin threads with a status each, and a result node gathering the branches that finished; role, tools and a number per node show on hover. Takes { nodes: [{ id, name, parent?, role?, tools?, status?, value? }], result?: { name, role? } } or a nested { name, children } tree. Fits an orchestrator and its subagents, an agent swarm, a manager and a team, or a job and its workers.

- Data type: Groups within groups (`hierarchy`)
- Free (MIT): install with `npx chartreuse add delegation-tree`, or registry item `/r/delegation-tree.json` (until the npm package is out, only the registry item works)
- Example: **Two of five research subagents never reported back to the lead** (A real run: one Claude Code lead agent fanning out five parallel research subagents on the chartreuse repo, 10 December 2026, with the shell commands each ran)
- How to read it: The lead sits on top and hands work to the subagents beneath it; a thread that reaches the build plan carried a report, and a crossed node whose thread stops short never did, and hovering a node shows its question and the commands it ran.
- Phone: Adapts to mobile (Draws an indented list below 520px) · Video formats: 16:9, 9:16 (best 16:9)

## Use it when
- a parent hands work to children and you want the fan-out and the fan-in in one picture
- each node has a role, tools or skills, a status and maybe one number
- an orchestrator and its subagents, an agent swarm, a multi-agent architecture, a team and its owners
- 2 to about 30 nodes over 1 to 4 levels (phones and wide teams get an indented list)

## Avoid it when
- the boxes' sizes are the story (use a treemap)
- hundreds of nodes (use a collapsible tree or an icicle)
- the timing matters more than the structure (use activity lanes or a trace waterfall)
- nodes report to more than one parent (use a task graph)

## Data it needs
One object (not a list of rows) with keys `nodes`, `result`; its fields: `nodes[].id`, `nodes[].name` required; `nodes[].parent`, `nodes[].role`, `nodes[].tools`, `nodes[].status`, `nodes[].value`, `result.name` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `nodes[].id` (id): the node's key, which children name as their parent
- `nodes[].name` (category): the name by the node
- `nodes[].parent` (id): the id of the node that hands it work; leave it out for the top node
- `nodes[].role` (text): what it does or was asked, in a few words, under the name
- `nodes[].tools` (text): the tools, skills or permissions it has, as a list (or comma-separated), shown as chips on hover
- `nodes[].status` (category): ok / done / reported, running, or error / failed / no report: lights the status dot; a failed leaf's thread stops short of the result
- `nodes[].value` (number, unit "commands", format count): one number per node, shown on hover, such as shell commands run, tokens or minutes
- `result.name` (text): the node every leaf reports into (the final output); leave out the result for no fan-in

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a node: its role, tools, status and number fill the panel under the tree, and its chain up and down stays lit
- the button replays the hand-off
- Motion: Nodes come in level by level, then a glowing orb runs from the lead down each thread (the hand-off) and from each finished subagent into the result (the report); a failed branch's orb fades out at its cross. Reduced motion shows the finished tree, still.
- Sound: A pop as each level arrives and a soft landing when the reports reach the result; a pop on hover. Quiet between replays; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "delegation-tree",
  "title": "Two of five research subagents never reported back to the lead",
  "subtitle": "A real run: one Claude Code lead agent fanning out five parallel research subagents on the chartreuse repo, 10 December 2026, with the shell commands each ran",
  "data": "/charts/delegation-tree.data.json"
}
```

## Source
A recorded Claude Code subagent run on the Chartreuse repo (the chart's fetch.mjs holds the 27 logged commands), Chartreuse (MIT), retrieved 2026-12-10: https://chartreuse.dev/charts/delegation-tree

Note: Recorded by the agent that built this chart: it spawned five research subagents at once, each with one question, and logged every shell command they ran. Three handed a report back; two ended without one. The same run is the example for activity lanes.

Live: /charts/delegation-tree · Manifest: /charts/delegation-tree.json · Tags: delegation tree, org chart, orchestrator, orchestrator workers, subagents, agent swarm, swarm, parallel agents, AI agents, multi-agent, multi-agent system, multi-agent architecture, agent architecture diagram, fan-out fan-in, hierarchy, tree, team
