# Message network

> Use a message network to replay who sent what to whom, in order, and to see which node everything runs through or who directs whom. Takes any { messages: [{ from, to, at?, stage?, tokens? }], agents?: [{ name, parent? }] }: a log of directed messages or calls between senders and receivers, such as AI agents and their orchestrator, subagents, microservices calling each other, or a team's email. The busiest node, or the top of the control tree when nodes have a parent, sits in the middle; each message flies from sender to receiver.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add message-network`, or registry item `/r/message-network.json` (until the npm package is out, only the registry item works)
- Example: **The programmer was in 45 of the 53 messages that built an app; the four managers were in 12** (Messages between ChatDev's AI agents while they built a music player app, 24 August 2023)
- How to read it: Each circle is a node (here an agent), sized by the messages it sent or received and ringed by the stages it worked in; a curve's width is the messages sent that way, dashed arrows show who directs whom when there is a control tree, and the strip below puts every message in time.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 1:1

## Use it when
- you have a log of directed messages, calls or hand-offs between senders and receivers (AI agents, subagents, services, people)
- one hub, orchestrator or manager and the nodes it drives is the story
- a control hierarchy (orchestrator, sub-orchestrators, workers) and the traffic over it: give each node a parent and it draws as a radial tree, up to about 60 nodes
- the order of the conversation matters (stages, review loops, hand-offs)

## Avoid it when
- there are hundreds of nodes (use a force network or edge bundling)
- only the totals matter, not the order (use a chord or an adjacency matrix)
- the flow has no senders and receivers, only stages (use a Sankey or a funnel)
- you need each call's duration (use a trace waterfall)

## Data it needs
One object (not a list of rows) with keys `run`, `stages`, `agents`, `messages`; its fields: `messages[].from`, `messages[].to` required; `stages`, `agents[].name`, `agents[].parent`, `messages[].at`, `messages[].stage`, `messages[].step`, `messages[].tokens` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `stages` (category): the stages of the run, in ink order (optional: else stages come in order of first use; past six share one ink)
- `agents[].name` (category): a node (an agent, a service, a person), in ring order (optional: else nodes come in order of first message)
- `agents[].parent` (category): the node that directs this one (an orchestrator, a manager, a calling service); with parents the chart draws the control tree (optional)
- `messages[].from` (category): the node that sent the message or made the call
- `messages[].to` (category): the node it was sent to
- `messages[].at` (date): when it was sent (optional: else the rows' order)
- `messages[].stage` (category): the stage it belongs to: its colour (optional)
- `messages[].step` (text): the finer phase inside the stage, shown on hover (optional)
- `messages[].tokens` (number, unit "tokens", format count): length of the model's reply, null for a templated instruction: the dot's size (optional)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a node to light its conversations and see who directs it
- hover or tap a curve for the messages each way and the stages they came in
- hover a tick on the strip for one message
- the button replays the run
- Motion: The run replays once: each message flies from sender to receiver as a glowing orb with a fading trail, in its stage's colour, along thin threads that thicken as messages arrive, the receiver pulses and the strip fills in behind a playhead. Play steps through the stages. Reduced motion shows the finished network.
- Sound: Silent while it replays on its own; a pop only when you hover or tap a node or a message; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "message-network",
  "title": "The programmer was in 45 of the 53 messages that built an app; the four managers were in 12",
  "subtitle": "Messages between ChatDev's AI agents while they built a music player app, 24 August 2023",
  "data": "/charts/message-network.data.json"
}
```

## Source
ChatDev run log: a music player app (WareHouse), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse/musicplayer_THUNLP_20230824113404

Note: One run of ChatDev 1.0 with GPT-3.5, as its authors published it. A message is one instruction or one model reply; ChatDev logs a closing reply under both agents' names, so each is counted once. Stages fold ChatDev's phases: Plan (demand analysis, language), Code, Review, Test and Wrap up (environment doc, reflection, manual).

Live: /charts/message-network · Manifest: /charts/message-network.json · Tags: network, graph, nodes, edges, directed graph, messages, message log, event log, who talks to whom, hub and spoke, control hierarchy, orchestrator, orchestration, AI agents, multi-agent, multi-agent system, subagents, agent trace, LLM, microservices, service calls, org chart, animated, replay, neural
