# Agent network

> Use an agent network to replay who messaged whom in a multi-agent run, so readers see which agent the work flows through. Takes any { messages: [{ from, to, at?, stage?, tokens? }] }: the busiest agent sits in the middle, the rest on a ring, and each message flies from sender to receiver in the order it was sent.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add agent-network`, or registry item `/r/agent-network.json` (until the npm package is out, only the registry item works)
- Example: **The programmer was in 45 of the 53 messages that built an app; the four managers were in 12** (Messages between ChatDev's AI agents while they built a music player app, 24 August 2023)
- How to read it: Each circle is an agent, sized by the messages it sent or received and ringed by the stages it worked in; a curve's width is the messages sent that way, and the strip below puts every message in time.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 1:1

## Use it when
- you have a log of messages or calls between agents, services or people, with a sender and a receiver
- one orchestrator or hub and its helpers is the story
- there are 3 to 12 agents (past twelve only the busiest are named) and up to a few hundred messages
- the order of the conversation matters (stages, loops, hand-offs)

## Avoid it when
- there are dozens of agents (use a force network)
- only the totals matter, not the order (use a chord or an adjacency matrix)
- the flow has no senders and receivers, only stages (use a Sankey or a funnel)

## Data it needs
One object (not a list of rows) with keys `run`, `stages`, `agents`, `messages`; its fields: `messages[].from`, `messages[].to` required; `stages`, `agents[].name`, `messages[].at`, `messages[].stage`, `messages[].step`, `messages[].tokens` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `stages` (category): the stages of the run, in ink order (optional: else stages come in order of first use; past six share one ink)
- `agents[].name` (category): an agent, in ring order (optional: else agents come in order of first message)
- `messages[].from` (category): the agent that sent the message
- `messages[].to` (category): the agent it was sent to
- `messages[].at` (date): when it was sent (optional: else the rows' order)
- `messages[].stage` (category): the stage it belongs to: its colour (optional)
- `messages[].step` (text): the finer phase inside the stage, shown on hover (optional)
- `messages[].tokens` (number, unit "tokens", format count): length of the model's reply, null for a templated instruction: the dot's size (optional)

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap an agent to light its conversations
- hover or tap a curve for the messages each way and the stages they came in
- hover a tick on the strip for one message
- the button replays the run
- Motion: The run replays once: each message flies from sender to receiver as a comet coloured by its stage, the curves thicken as messages arrive, the receiver pulses and the strip fills in behind a playhead. Play steps through the stages. Reduced motion shows the finished network.
- Sound: A soft tap as each message lands and a pop on hover. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "agent-network",
  "title": "The programmer was in 45 of the 53 messages that built an app; the four managers were in 12",
  "subtitle": "Messages between ChatDev's AI agents while they built a music player app, 24 August 2023",
  "data": "/charts/agent-network.data.json"
}
```

## Source
ChatDev run log: a music player app (WareHouse), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse/musicplayer_THUNLP_20230824113404

Note: One run of ChatDev 1.0 with GPT-3.5, as its authors published it. A message is one instruction or one model reply; ChatDev logs a closing reply under both agents' names, so each is counted once. Stages fold ChatDev's phases: Plan (demand analysis, language), Code, Review, Test and Wrap up (environment doc, reflection, manual).

Live: /charts/agent-network · Manifest: /charts/agent-network.json · Tags: agents, multi-agent, AI, LLM, orchestrator, orchestration, network, graph, nodes, messages, hub and spoke, animated, replay, neural
