# Message sequence

> Use a message sequence (a sequence diagram) to show who sent what to whom, in order: one lifeline per agent, service or person, one arrow per message, so hand-offs and back-and-forth loops read top to bottom. Takes any { messages: [{ from, to, at?, stage?, tokens? }] }, the same data as the message network.

- Data type: Movement between stages (`flow`)
- Free (MIT): install with `npx chartreuse add message-sequence`, or registry item `/r/message-sequence.json` (until the npm package is out, only the registry item works)
- Example: **41 of the 53 messages that built an app went back and forth in two loops** (Messages between ChatDev's AI agents while they built a music player app, 24 August 2023, in the order they were sent)
- How to read it: Each column is an agent and each arrow one message from sender to receiver, in order down the page; dashed arrows are instructions, thicker arrows longer replies, and brackets mark runs back and forth between the same two agents.
- Phone: Adapts to mobile (Draws its own phone layout below 520px) · Video formats: none passed; closest 9:16

## Use it when
- you have a log of messages, calls or hand-offs with a sender and a receiver
- the order matters: who handed off to whom, where it looped, where it waited
- 2 to 10 agents or services and up to about 150 messages

## Avoid it when
- only the totals between agents matter (use a message network or a chord)
- the spans' lengths matter more than who talks to whom (use a trace waterfall)
- more than ten agents (the quietest share one lane)
- thousands of messages (aggregate them)

## Data it needs
One object (not a list of rows) with keys `run`, `stages`, `agents`, `messages`; its fields: `messages[].from`, `messages[].to` required; `stages`, `agents[].name`, `messages[].at`, `messages[].stage`, `messages[].step`, `messages[].tokens`, `run` optional. Field names are the chart's: rename yours to match, or pass `--field chart=yours` to `chartreuse render`.

## Fields (data.json)
- `stages` (category): the stages of the run, in ink order (optional: else stages come in order of first use; past six share one ink)
- `agents[].name` (category): an agent, in lane order from left to right (optional: else agents come in order of first message)
- `messages[].from` (category): the agent that sent the message
- `messages[].to` (category): the agent it was sent to
- `messages[].at` (date): when it was sent (optional: else the rows' order); an ISO date-time or seconds from the start
- `messages[].stage` (category): the stage it belongs to: its colour and its band (optional)
- `messages[].step` (text): the finer phase inside the stage, shown on hover (optional)
- `messages[].tokens` (number, unit "tokens", format count): length of the model's reply, null for a templated instruction (a dashed arrow): the arrow's weight (optional)
- `run` (text): the run's name

Units are the example's: with your own data, set each number field's `unit` and `format` (percent, count, decimal, currency, compact) in the meta you pass to mount, or `chartreuse render --unit field=text --format field=count`. Scales and labels follow your data.

## Interactions, motion, sound
- hover or tap a message for who sent it, when and how long it was; the other messages between the same two agents stay lit
- Play steps through the stages
- Motion: The run replays once: each message flies from its sender's lifeline to its receiver's in the order it was sent, and each loop's bracket appears when its last message lands. Reduced motion shows the finished diagram.
- Sound: A soft entrance, a quiet tap as each message in a loop lands, placed left to right by its receiver, and a pop on hover. Quiet between steps; mute it from its card. (sound is off until the viewer turns it on)

## Example spec
```json
{
  "chart": "message-sequence",
  "title": "41 of the 53 messages that built an app went back and forth in two loops",
  "subtitle": "Messages between ChatDev's AI agents while they built a music player app, 24 August 2023, in the order they were sent",
  "data": "/charts/message-sequence.data.json"
}
```

## Source
ChatDev run log: a music player app (WareHouse), OpenBMB (Tsinghua University NLP group), ChatDev (Apache License 2.0), retrieved 2026-12-10: https://github.com/OpenBMB/ChatDev/tree/chatdev1.0/WareHouse/musicplayer_THUNLP_20230824113404

Note: One run of ChatDev 1.0 with GPT-3.5, as its authors published it; the same data as the message network, and the same run the trace waterfall draws. A message is one instruction or one model reply; ChatDev logs a closing reply under both agents' names, so each is counted once. A loop is a run of at least six messages in a row between the same two agents.

Live: /charts/message-sequence · Manifest: /charts/message-sequence.json · Tags: sequence diagram, swimlanes, lifelines, messages, hand-offs, multi-agent, AI agents, agent trace, orchestrator, LLM, protocol, conversation, animated, replay
